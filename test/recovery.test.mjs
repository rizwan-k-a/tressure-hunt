import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { commitGame, loadGame } from '../lib/storage.mjs';

test('PostgreSQL journal and SQLite failover preserve a finish and reject divergent history', async t => {
  const postgres = new PGlite();
  t.after(() => postgres.close());
  await postgres.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  await postgres.exec(await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  await postgres.exec('SET ROLE anon;');
  await assert.rejects(postgres.query(`SELECT public.hunt_load('test', null)`), /permission denied/);
  await postgres.exec('SET ROLE service_role;');

  const remote = async (call, params) => (await postgres.query(`SELECT ${call} AS result`, params)).rows[0].result;
  const initial = { startedAt: 10, teams: { TEAM01: { finishedAt: null, stage: 14 } } };
  const finished = { startedAt: 10, teams: { TEAM01: { finishedAt: 50, stage: 14 } } };
  const event = 'rehearsal';
  const initialSnapshot = await remote('hunt_load($1,$2)', [event, initial]);
  assert.deepEqual(initialSnapshot, { version: 0, state: initial });

  const callbacks = {
    hunt_load: body => remote('hunt_load($1,$2)', [body.p_event, body.p_initial]),
    hunt_restore: body => remote('hunt_restore($1,$2,$3,$4)', [body.p_event, body.p_base, body.p_state, JSON.stringify(body.p_entries)])
  };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const handler = callbacks[url.pathname.split('/').at(-1)];
    assert.ok(handler, `Unexpected storage request: ${url.pathname}`);
    return Response.json(await handler(JSON.parse(options.body)));
  });
  const originalArg = process.argv[2];
  t.after(() => { process.argv[2] = originalArg; });
  process.env.HUNT_EVENT = event;
  process.env.HUNT_SQLITE_PATH = ':memory:';
  process.env.SUPABASE_URL = 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
  process.argv[2] = 'checkpoint';
  await import('../scripts/recovery.mjs?checkpoint');

  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.deepEqual(await loadGame(), initialSnapshot);
  const finish = { id: randomUUID(), at: 50, actor: 'TEAM01', action: 'sentence' };
  assert.equal(await commitGame(0, finished, finish), 'saved');

  process.env.SUPABASE_URL = 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
  process.argv[2] = 'restore';
  await import('../scripts/recovery.mjs?restore');
  assert.deepEqual(await remote('hunt_load($1,null)', [event]), { version: 1, state: finished });
  assert.deepEqual(await remote('hunt_event($1,$2)', [event, finish.id]), finish);
  assert.equal(await remote('hunt_restore($1,$2,$3,$4)', [event, 0, finished, JSON.stringify([finish])]), true);
  const duplicate = await remote('hunt_commit($1,$2,$3,$4)', [event, 1, initial, finish]);
  assert.equal(duplicate, 'duplicate');

  const divergent = { id: randomUUID(), at: 70, actor: 'admin', action: 'approve' };
  const oldRestore = await remote('hunt_restore($1,$2,$3,$4)', [event, 0, initial, JSON.stringify([divergent])]);
  assert.equal(oldRestore, false);
  assert.equal(await remote('hunt_event($1,$2)', [event, divergent.id]), null);
  assert.deepEqual(await remote('hunt_load($1,null)', [event]), { version: 1, state: finished });
});
