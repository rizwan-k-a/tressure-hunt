import { eventKey, localStore, rpc } from '../lib/storage.mjs';

const command = process.argv[2];
if (!['checkpoint', 'restore'].includes(command) || !process.env.HUNT_SQLITE_PATH) {
  throw new Error('Set HUNT_SQLITE_PATH to a backup database and specify checkpoint or restore.');
}

const event = eventKey();
const db = await localStore();
db.exec('CREATE TABLE IF NOT EXISTS cloud_checkpoints (event TEXT PRIMARY KEY, version INTEGER NOT NULL);');
const getState = db.prepare('SELECT version,state FROM game_state WHERE event=?');
const getBase = db.prepare('SELECT version FROM cloud_checkpoints WHERE event=?');

if (command === 'checkpoint') {
  const remote = await rpc('hunt_load', { p_event: event, p_initial: null });
  if (!remote) throw new Error('Open the cloud event once before taking a checkpoint.');
  db.exec('BEGIN IMMEDIATE');
  try {
    const local = getState.get(event);
    const base = getBase.get(event);
    if ((local && (!base || local.version !== base.version)) || (base && remote.version < base.version)) {
      throw new Error('Checkpoint refused: local history has unmerged changes or is ahead of cloud.');
    }
    db.prepare(`INSERT INTO game_state VALUES (?,?,?) ON CONFLICT(event)
      DO UPDATE SET version=excluded.version,state=excluded.state`).run(event, remote.version, JSON.stringify(remote.state));
    db.prepare(`INSERT INTO cloud_checkpoints VALUES (?,?) ON CONFLICT(event)
      DO UPDATE SET version=excluded.version`).run(event, remote.version);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  console.log(`Saved cloud checkpoint ${event} at version ${remote.version}.`);
} else {
  const base = getBase.get(event);
  const local = getState.get(event);
  if (!base || !local) throw new Error('No matching cloud checkpoint in this SQLite database.');
  const entries = db.prepare('SELECT entry FROM game_events WHERE event=? AND version>? ORDER BY version')
    .all(event, base.version).map(row => JSON.parse(row.entry));
  if (entries.length !== local.version - base.version) throw new Error('The local journal has a gap.');
  const restored = await rpc('hunt_restore', {
    p_event: event, p_base: base.version, p_state: JSON.parse(local.state), p_entries: entries
  });
  if (!restored) throw new Error('Cloud history diverged. Both copies are unchanged; keep the local event authoritative and review both journals.');
  db.prepare('UPDATE cloud_checkpoints SET version=? WHERE event=?').run(local.version, event);
  console.log(`Cloud caught up to ${event} version ${local.version}.`);
}
