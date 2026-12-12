import { NextResponse } from 'next/server';
import { play, publicGame } from '../../../lib/game.mjs';
import { authenticate, commitGame, findEvent, loadGame, readSession, sessionFor } from '../../../lib/storage.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const cookie = 'hunt_session';
const reply = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const getActor = req => readSession(req.cookies.get(cookie)?.value);
const failure = error => {
  console.error('Sentence Hunt request failed:', error);
  return reply({ message: 'Game storage is unavailable. Try again shortly.' }, 503);
};

export async function GET(req) {
  try {
    const actor = getActor(req);
    const { state } = await loadGame();
    return reply(publicGame(state, actor, Date.now()));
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
  try {
    if (body.action === 'login' || body.action === 'logout') {
      const id = typeof body.account === 'string' ? body.account.trim() : '';
      const actor = body.action === 'login' && typeof body.password === 'string' && body.password.length <= 256
        ? authenticate(id.toLowerCase() === 'admin' ? 'admin' : id.toUpperCase(), body.password) : null;
      if (body.action === 'login' && !actor) return reply({ message: 'Badge or password is incorrect.' }, 401);
      const res = reply({ actor });
      res.cookies.set(cookie, actor ? sessionFor(actor) : '', {
        httpOnly: true, secure: expectedOrigin.startsWith('https:'), sameSite: 'strict', path: '/', maxAge: actor ? 43200 : 0
      });
      return res;
    }
    const actor = getActor(req);
    if (!actor) return reply({ message: 'Sign in to continue.' }, 401);
    if (typeof body.id !== 'string' || !uuid.test(body.id)) return reply({ message: 'Invalid command ID.' }, 400);
    const replay = async () => {
      const entry = await findEvent(body.id);
      return entry?.actor === actor ? entry : null;
    };
    for (let retry = 0; retry < 10; retry++) {
      const { state, version } = await loadGame();
      const now = Date.now();
      const result = play(state, actor, body, now);
      if (!result.changed) {
        const entry = await replay();
        return reply({ message: entry?.message ?? result.message, data: publicGame(state, actor, now) },
          entry?.status ?? result.status);
      }
      const entry = { id: body.id, actor, action: body.action, target: actor === 'admin' ? body.teamId : actor,
        stage: body.stage, at: now, status: result.status, message: result.message };
      const written = await commitGame(version, state, entry);
      if (written === 'saved') return reply({ message: result.message, data: publicGame(state, actor, now) }, result.status);
      if (written === 'duplicate') {
        const previous = await replay();
        if (!previous) return reply({ message: 'Command ID is already in use.' }, 409);
        const latest = await loadGame();
        return reply({ message: previous.message, data: publicGame(latest.state, actor, Date.now()) }, previous.status);
      }
    }
    return reply({ message: 'The game is busy. Please retry.' }, 503);
  } catch (error) {
    return failure(error);
  }
}
