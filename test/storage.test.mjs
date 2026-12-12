import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { authenticate, commitGame, findEvent, loadGame, readSession, sessionFor } from '../lib/storage.mjs';

test('SQLite commits state and journal together and rejects duplicate or stale writes', async () => {
  process.env.HUNT_EVENT = 'test-local';
  process.env.HUNT_SQLITE_PATH = ':memory:';
  process.env.HUNT_ADMIN_PASSWORD = 'test-coordinator-password';
  process.env.HUNT_SESSION_SECRET = 'test-session-signing-key-not-for-production';
  process.env.HUNT_TEAMS = JSON.stringify([{ id: 'TEAM01', number: 1, name: 'Test', password: 'test-team-password' }]);
  assert.equal(authenticate('TEAM01', 'test-team-password'), 'TEAM01');
  assert.equal(authenticate('admin', 'test-team-password'), null);
  const signed = sessionFor('TEAM01');
  assert.equal(readSession(signed), 'TEAM01');
  assert.equal(readSession(signed.replace('TEAM01', 'admin')), null);

  const initial = await loadGame();
  const next = structuredClone(initial.state);
  next.startedAt = 123;
  const entry = { id: randomUUID(), at: 123, actor: 'admin', action: 'start' };
  assert.equal(await commitGame(initial.version, next, entry), 'saved');
  const staleEntry = { ...entry, id: randomUUID() };
  assert.equal(await commitGame(initial.version, initial.state, staleEntry), 'conflict');
  assert.equal(await commitGame(initial.version, initial.state, entry), 'duplicate');
  assert.equal(await findEvent(staleEntry.id), null);
  assert.deepEqual(await findEvent(entry.id), entry);
  assert.deepEqual(await loadGame(), { version: initial.version + 1, state: next });
});
