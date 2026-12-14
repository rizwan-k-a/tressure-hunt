import { NextResponse } from 'next/server';
import { play, publicGame, upgradeGame } from '../../../lib/game.mjs';
import { coordinatorUsername } from '../../../lib/roster.mjs';
import { randomUUID } from 'node:crypto';
import { authenticate, commitGame, findEvent, isGatePassword, loadGame, readSession, sessionFor } from '../../../lib/storage.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const cookie = 'hunt_session';
const reply = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const getSession = req => readSession(req.cookies.get(cookie)?.value);
// A team cookie only counts while its claim still holds the desk (the coordinator may have released it).
const actorIn = (state, session) => !session ? null : session.actor === 'admin' ? 'admin'
  : state.teams[session.actor]?.claimedBy === session.claim ? session.actor : null;
const failure = error => {
  console.error('Sentence Hunt request failed:', error);
  return reply({ message: 'Game storage is unavailable. Try again shortly.' }, 503);
};

export async function GET(req) {
  try {
    const { state } = await loadGame();
    upgradeGame(state);
    return reply(publicGame(state, actorIn(state, getSession(req)), Date.now()));
  } catch (error) {
    return failure(error);
  }
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(req) {
  const expectedOrigin = process.env.HUNT_ORIGIN || (process.env.VERCEL
    ? `https://${req.headers.get('host')}` : new URL(req.url).protocol + '//' + req.headers.get('host'));
  if (req.headers.get('origin') !== expectedOrigin || !req.headers.get('content-type')?.startsWith('application/json')) {
    return reply({ message: 'Only same-origin JSON requests are accepted.' }, 403);
  }
  let body;
  try {
    body = await req.json();
  } catch {
    return reply({ message: 'Invalid JSON request.' }, 400);
  }
  if (!body || typeof body !== 'object' || typeof body.action !== 'string' || body.action.length > 32) {
    return reply({ message: 'Invalid game command.' }, 400);
  }
  if (typeof body.id !== 'string' || !uuid.test(body.id)) return reply({ message: 'Invalid command ID.' }, 400);
  const setCookie = (res, value) => res.cookies.set(cookie, value, {
    httpOnly: true, secure: expectedOrigin.startsWith('https:'), sameSite: 'strict', path: '/', maxAge: value ? 43200 : 0
  });
  try {
    const session = getSession(req);
    if (body.action === 'login') {
      const name = typeof body.account === 'string' ? body.account.trim() : '';
      const id = name.toUpperCase();
      if (name.toLowerCase() === coordinatorUsername) {
        if (typeof body.password !== 'string' || !body.password) {
          return reply({ message: 'Enter the coordinator password.', needsPassword: true }, 401);
        }
        const actor = body.password.length <= 256 ? authenticate('admin', body.password) : null;
        if (!actor) return reply({ message: 'That coordinator password is incorrect.', needsPassword: true }, 401);
        const res = reply({ actor });
        setCookie(res, sessionFor('admin'));
        return res;
      }
      if (!authenticate(id)) return reply({ message: 'That username isn’t on the Round 1 list.' }, 401);
      const claim = session?.actor === id ? session.claim : randomUUID();
      const teamName = typeof body.teamName === 'string' ? body.teamName.slice(0, 60) : '';
      const set = body.set === 'A' || body.set === 'B' ? body.set : null;
      const res = await run(id, { action: 'clock-in', value: claim, teamName, set }, body.id, () => true);
      if (res.status === 200) setCookie(res, sessionFor(id, claim));
      return res;
    }
    if (body.action === 'logout') {
      let res = reply({ actor: null });
      if (session && session.actor !== 'admin') {
        res = await run(session.actor, { action: 'release' }, body.id, state => actorIn(state, session) !== null);
      }
      setCookie(res, '');
      return res;
    }
    if (!session) return reply({ message: 'Clock in to continue.' }, 401);
    return await run(session.actor, body, body.id, state => actorIn(state, session) !== null);
  } catch (error) {
    return failure(error);
  }
}

const verifyCoordinator = (password, gate) => isGatePassword(password, gate);

async function run(actor, command, id, allowed) {
  try {
    const replay = async () => {
      const entry = await findEvent(id);
      return entry?.actor === actor ? entry : null;
    };
    for (let retry = 0; retry < 10; retry++) {
      const { state, version } = await loadGame();
      upgradeGame(state);
      if (!allowed(state)) return reply({ message: 'Your desk was released. Clock in again.', data: publicGame(state, null, Date.now()) }, 401);
      const now = Date.now();
      const result = play(state, actor, command, now, { verifyCoordinator });
      if (!result.changed) {
        const entry = await replay();
        return reply({ message: entry?.message ?? result.message, data: publicGame(state, actor, now) },
          entry?.status ?? result.status);
      }
      const entry = { id, actor, action: command.action, target: actor === 'admin' ? command.teamId : actor,
        stage: command.stage, at: now, status: result.status, message: result.message };
      const written = await commitGame(version, state, entry);
      if (written === 'saved') return reply({ message: result.message, data: publicGame(state, actor, now) }, result.status);
      if (written === 'duplicate') {
        const previous = await replay();
        if (!previous) return reply({ message: 'Command ID is already in use.' }, 409);
        const latest = await loadGame();
        upgradeGame(latest.state);
        return reply({ message: previous.message, data: publicGame(latest.state, actor, Date.now()) }, previous.status);
      }
    }
    return reply({ message: 'The game is busy. Please retry.' }, 503);
  } catch (error) {
    return failure(error);
  }
}
