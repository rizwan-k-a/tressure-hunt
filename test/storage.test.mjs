import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { authenticate, isGatePassword, commitGame, findEvent, loadGame, readSession, rpc, sessionFor } from '../lib/storage.mjs';

test('cloud storage prefers the integration key and preserves legacy JWT authorization', async t => {
  const originalEnv = process.env;
  t.after(() => { process.env = originalEnv; });
  process.env = {
    SUPABASE_URL: 'https://test.invalid',
    SUPABASE_SECRET_KEY: 'sb_secret_test-only',
    SUPABASE_SERVICE_ROLE_KEY: 'legacy-test-key'
  };
  const snapshot = { version: 1, state: {} };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(snapshot));

  assert.deepEqual(await loadGame(), snapshot);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url.href, 'https://test.invalid/rest/v1/rpc/hunt_load');
  assert.equal(options.headers.apikey, 'sb_secret_test-only');
  assert.equal(options.headers.Authorization, undefined);

  delete process.env.SUPABASE_SECRET_KEY;
  assert.deepEqual(await loadGame(), snapshot);
  const legacyHeaders = fetch.mock.calls[1].arguments[1].headers;
  assert.equal(legacyHeaders.apikey, 'legacy-test-key');
  assert.equal(legacyHeaders.Authorization, 'Bearer legacy-test-key');
});

test('a missing cloud schema is reported without logging the upstream response', async t => {
  const originalEnv = process.env;
  t.after(() => { process.env = originalEnv; });
  process.env = { SUPABASE_URL: 'https://test.invalid', SUPABASE_SECRET_KEY: 'sb_secret_test-only' };
  t.mock.method(globalThis, 'fetch', async () => new Response('upstream details', { status: 404 }));

  await assert.rejects(rpc('hunt_load', { p_event: 'test', p_initial: null }), {
    message: 'Storage request hunt_load failed (404). Check SUPABASE_URL and apply supabase/schema.sql in that project.'
  });
});

test('SQLite commits state and journal together and rejects duplicate or stale writes', async () => {
  process.env.HUNT_EVENT = 'test-local';
  process.env.HUNT_SQLITE_PATH = ':memory:';
  process.env.HUNT_ADMIN_PASSWORD = 'test-coordinator-password';
  process.env.HUNT_SESSION_SECRET = 'test-session-signing-key-not-for-production';
  process.env.HUNT_GATE7_PASSWORD = 'test-gate-seven';
  process.env.HUNT_GATE12_PASSWORD = 'test-gate-twelve';
  assert.equal(authenticate('MICHAEL'), 'MICHAEL', 'desks need no password');
  assert.equal(authenticate('TEAM01'), null, 'only roster desks exist');
  assert.equal(authenticate('admin', 'wrong-password'), null);
  assert.equal(authenticate('admin', 'test-coordinator-password'), 'admin');
  assert.ok(isGatePassword('TEST-GATE- SEVEN', 'seven'), 'checkpoint codes ignore case and spaces');
  assert.ok(isGatePassword('test-gate-twelve', 'twelve'));
  assert.equal(isGatePassword('test-gate-twelve', 'seven'), false);
  assert.equal(isGatePassword('test-coordinator-password', 'twelve'), false);
  const signed = sessionFor('MICHAEL', 'claim-123');
  assert.deepEqual(readSession(signed), { actor: 'MICHAEL', claim: 'claim-123' });
  assert.equal(readSession(signed.replace('MICHAEL', 'admin')), null);

  const initial = await loadGame();
  const next = structuredClone(initial.state);
  next.teams.MICHAEL.startedAt = 123;
  const entry = { id: randomUUID(), at: 123, actor: 'admin', action: 'start' };
  assert.equal(await commitGame(initial.version, next, entry), 'saved');
  const staleEntry = { ...entry, id: randomUUID() };
  assert.equal(await commitGame(initial.version, initial.state, staleEntry), 'conflict');
  assert.equal(await commitGame(initial.version, initial.state, entry), 'duplicate');
  assert.equal(await findEvent(staleEntry.id), null);
  assert.deepEqual(await findEvent(entry.id), entry);
  assert.deepEqual(await loadGame(), { version: initial.version + 1, state: next });
});
