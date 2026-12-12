import { createHash, timingSafeEqual, createHmac, randomUUID } from 'node:crypto';
import { createGame } from './game.mjs';

export const eventKey = () => process.env.HUNT_EVENT || 'sentence-hunt';
const digest = value => createHash('sha256').update(value).digest();
const equal = (left, right) => typeof left === 'string' && typeof right === 'string' &&
  timingSafeEqual(digest(left), digest(right));
let config;
const validPassword = value => typeof value === 'string' && value.length >= 12 &&
  value.length <= 256 && !/^<.*>$/.test(value);

function configuration() {
  if (config) return config;
  let teams;
  try {
    teams = JSON.parse(process.env.HUNT_TEAMS || '[]');
  } catch {
    throw new Error('Set HUNT_TEAMS to a valid JSON array without surrounding shell quotes in Vercel.');
  }
  const admin = process.env.HUNT_ADMIN_PASSWORD;
  const secret = process.env.HUNT_SESSION_SECRET;
  if (!validPassword(admin) || !secret || secret.length < 32 || /^<.*>$/.test(secret) || !Array.isArray(teams) || !teams.length ||
    teams.length > 100 || teams.some(t => !t || typeof t.id !== 'string' || !/^TEAM\d{2,5}$/.test(t.id) ||
      typeof t.name !== 'string' || !t.name.trim() || t.name.length > 80 ||
      !Number.isSafeInteger(t.number) || t.number < 1 || !validPassword(t.password)) ||
    new Set(teams.map(t => t.id)).size !== teams.length || new Set(teams.map(t => t.number)).size !== teams.length ||
    new Set([admin, ...teams.map(t => t.password)]).size !== teams.length + 1) {
    throw new Error('Configure HUNT_TEAMS and HUNT_ADMIN_PASSWORD with unique passwords, and set HUNT_SESSION_SECRET.');
  }
  config = { teams, admin, secret };
  return config;
}

export function authenticate(id, password) {
  const { teams, admin } = configuration();
  const expected = id === 'admin' ? admin : teams.find(team => team.id === id)?.password;
  return equal(password, expected) ? id : null;
}

const sign = data => createHmac('sha256', configuration().secret).update(data).digest('base64url');
export function sessionFor(actor) {
  const expiry = Date.now() + 12 * 60 * 60 * 1000;
  const data = `${actor}.${expiry}.${randomUUID()}`;
  return `${data}.${sign(`${eventKey()}.${data}`)}`;
}

export function readSession(token) {
  if (!token || token.length > 180) return null;
  const [actor, expiry, nonce, signature, ...rest] = token.split('.');
  if (rest.length || !nonce || !(Number(expiry) > Date.now()) ||
    !equal(signature, sign(`${eventKey()}.${actor}.${expiry}.${nonce}`))) return null;
  return actor === 'admin' || configuration().teams.some(team => team.id === actor) ? actor : null;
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
    return remote ?? rpc('hunt_load', { p_event: event, p_initial: createGame(configuration().teams, Date.now()) });
  }
  const db = await localStore();
  const query = db.prepare('SELECT version,state FROM game_state WHERE event=?');
  let row = query.get(event);
  if (!row) {
    db.prepare('INSERT OR IGNORE INTO game_state VALUES (?,0,?)')
      .run(event, JSON.stringify(createGame(configuration().teams, Date.now())));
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
