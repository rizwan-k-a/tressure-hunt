import { createHash, timingSafeEqual, createHmac, randomUUID } from 'node:crypto';
import { createGame } from './game.mjs';
import { isDesk, roster } from './roster.mjs';

// Each round is its own event. HUNT_ROUND (default 1) picks the round; HUNT_EVENT can override the key.
export const roundNumber = () => Math.max(1, Number.parseInt(process.env.HUNT_ROUND ?? '1', 10) || 1);
export const eventKey = () => process.env.HUNT_EVENT || `scranton-2026-round-${roundNumber()}`;
const newGame = () => ({ ...createGame(roster, Date.now()), round: roundNumber() });
const digest = value => createHash('sha256').update(value).digest();
const equal = (left, right) => typeof left === 'string' && typeof right === 'string' &&
  timingSafeEqual(digest(left), digest(right));
let config;
const placeholder = value => /^<.*>$/.test(value);

// Round 1: team desks come from lib/roster.mjs and have no passwords. Only the coordinator signs in.
function configuration() {
  if (config) return config;
  const admin = process.env.HUNT_ADMIN_PASSWORD;
  const secret = process.env.HUNT_SESSION_SECRET;
  if (typeof admin !== 'string' || admin.length < 6 || admin.length > 256 || placeholder(admin) ||
    typeof secret !== 'string' || secret.length < 32 || placeholder(secret)) {
    throw new Error('Set HUNT_ADMIN_PASSWORD (6+ characters) and HUNT_SESSION_SECRET (32+ characters).');
  }
  // Checkpoint codes typed by each team's coordinator. Case and spaces are ignored.
  const seven = process.env.HUNT_GATE7_PASSWORD || null;
  const twelve = process.env.HUNT_GATE12_PASSWORD || admin;
  config = { admin, secret, gates: { seven, twelve } };
  return config;
}

export const isCoordinatorPassword = password => equal(password, configuration().admin);
const loose = value => typeof value === 'string' ? value.toLowerCase().replace(/\s+/g, '') : value;
export const isGatePassword = (password, gate) => {
  const expected = configuration().gates[gate];
  return typeof expected === 'string' && equal(loose(password), loose(expected));
};

export function authenticate(id, password) {
  if (id === 'admin') return isCoordinatorPassword(password) ? 'admin' : null;
  return isDesk(id) ? id : null;
}

const sign = data => createHmac('sha256', configuration().secret).update(data).digest('base64url');
export function sessionFor(actor, claim = randomUUID()) {
  const expiry = Date.now() + 12 * 60 * 60 * 1000;
  const data = `${actor}.${expiry}.${claim}`;
  return `${data}.${sign(`${eventKey()}.${data}`)}`;
}

// Returns { actor, claim } for a valid cookie. For a team, claim must still match the desk's claimedBy.
export function readSession(token) {
  if (!token || token.length > 180) return null;
  const [actor, expiry, claim, signature, ...rest] = token.split('.');
  if (rest.length || !claim || !(Number(expiry) > Date.now()) ||
    !equal(signature, sign(`${eventKey()}.${actor}.${expiry}.${claim}`))) return null;
  return actor === 'admin' || isDesk(actor) ? { actor, claim } : null;
}

let sqlite;
export async function localStore() {
  if (!sqlite) {
    const { DatabaseSync } = await import('node:sqlite');
    sqlite ??= new DatabaseSync(process.env.HUNT_SQLITE_PATH || 'sentence-hunt.sqlite');
    sqlite.exec(`PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS game_state (event TEXT PRIMARY KEY, version INTEGER NOT NULL, state TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS game_events (event TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL,
        entry TEXT NOT NULL, PRIMARY KEY (event, id), UNIQUE (event, version));`);
  }
  return sqlite;
}

const cloudKey = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const online = () => Boolean(process.env.VERCEL || process.env.SUPABASE_URL || cloudKey());

export async function rpc(name, payload) {
  const url = process.env.SUPABASE_URL;
  const key = cloudKey();
  if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) for cloud operation.');
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;
  const response = await fetch(new URL(`/rest/v1/rpc/${name}`, url), {
    method: 'POST', headers,
    body: JSON.stringify(payload), cache: 'no-store', signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) {
    let hint = '';
    if (response.status === 401 || response.status === 403) {
      hint = ' Check that the server-only key is from the project in SUPABASE_URL and has service_role access.';
    } else if (response.status === 404) {
      hint = ' Check SUPABASE_URL and apply supabase/schema.sql in that project.';
    }
    throw new Error(`Storage request ${name} failed (${response.status}).${hint}`);
  }
  return response.json();
}

export async function loadGame() {
  const event = eventKey();
  if (online()) {
    const remote = await rpc('hunt_load', { p_event: event, p_initial: null });
    return remote ?? rpc('hunt_load', { p_event: event, p_initial: newGame() });
  }
  const db = await localStore();
  const query = db.prepare('SELECT version,state FROM game_state WHERE event=?');
  let row = query.get(event);
  if (!row) {
    db.prepare('INSERT OR IGNORE INTO game_state VALUES (?,0,?)')
      .run(event, JSON.stringify(newGame()));
    row = query.get(event);
  }
  return { version: row.version, state: JSON.parse(row.state) };
}

export async function commitGame(version, state, entry) {
  const event = eventKey();
  if (online()) {
    return rpc('hunt_commit', { p_event: event, p_version: version, p_state: state, p_entry: entry });
  }
  const db = await localStore();
  db.exec('BEGIN IMMEDIATE');
  try {
    const duplicate = db.prepare('SELECT 1 FROM game_events WHERE event=? AND id=?').get(event, entry.id);
    if (duplicate) {
      db.exec('ROLLBACK');
      return 'duplicate';
    }
    const updated = db.prepare('UPDATE game_state SET version=version+1,state=? WHERE event=? AND version=?')
      .run(JSON.stringify(state), event, version);
    if (!updated.changes) {
      db.exec('ROLLBACK');
      return 'conflict';
    }
    db.prepare('INSERT INTO game_events VALUES (?,?,?,?)').run(event, entry.id, version + 1, JSON.stringify(entry));
    db.exec('COMMIT');
    return 'saved';
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export async function findEvent(id) {
  if (online()) return rpc('hunt_event', { p_event: eventKey(), p_id: id });
  const db = await localStore();
  const row = db.prepare('SELECT entry FROM game_events WHERE event=? AND id=?').get(eventKey(), id);
  return row ? JSON.parse(row.entry) : null;
}
