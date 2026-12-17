'use client';

import { useEffect, useRef, useState } from 'react';
import { circuitInputs, evaluateCircuit, gateOptions, wiring } from '../lib/puzzles.mjs';
import { Landscape, Scene, sceneFor } from './design/geometry';
import { setLabel } from '../lib/roster.mjs';
import { SandChart } from './design/sand';
import { PixelField } from './design/pixels';
import { ChromaWaves } from './design/waves';
import { CursorWave } from './design/cursorwave';
import { ParticleText } from './design/particles';

const stages = ['Picture puzzle', 'Case File 02', 'Case File 03', 'Case File 04', 'Case File 05', 'Case File 06',
  'The key', 'Case File 08', 'Case File 09', 'Case File 10', 'Case File 11',
  'Case File 12', 'Final Circuit'];
const num = n => String(n).padStart(2, '0');
const time = ms => `${Math.floor(ms / 60000)}m ${Math.floor(ms / 1000) % 60}s`;
const rules = [
  'You have 90 minutes from the moment you clock in. The clock stops when the circuit lights up.',
  'Order of play: the picture puzzle (01), then case files 02 to 06 in any order, then the key (07), then 08 to 12 in any order, then the circuit (13).',
  'Your 3 hearts buy help instantly. In the picture puzzle each heart slides two pieces home (1 and 2, then 3 and 4, then 5 and 6). Every other challenge has two clues, except the circuit: eight, one for each gate.',
  'No hearts left? Help still comes: the next three after a 1-minute wait each, later ones after 2 minutes.',
  'The counting rule: add the digits of your answer together (for options, use the option’s number; for tick-all, add the ticked numbers). That total is the word’s position in the passage, counting the first word as 1.',
  'A wrong answer or a failed circuit test locks you out for 30 seconds, growing to 2 minutes.',
  'Only words 1, 7 and 13 show during play. The other ten appear together for the final sentence.'
];
// The one-line hint under the challenge map: what opens next.
const allDone = (team, list) => list.every(n => team.done.includes(n));
function nextStep(team) {
  if (!team.done.includes(1)) return 'Solve the picture puzzle to open case files 02 to 06.';
  if (!allDone(team, [2, 3, 4, 5, 6])) return 'Case files 02 to 06, any order. Finish all five to open the key.';
  if (!team.done.includes(7)) return 'Find the key to open case files 08 to 12.';
  if (!allDone(team, [8, 9, 10, 11, 12])) return 'Case files 08 to 12, any order. Finish all five to open the circuit.';
  return 'One to go: the final circuit.';
}
const clockOf = (team, now) => Math.min(team.stoppedAt ?? now, team.deadline) - team.startedAt;
const timecode = ms => [3600000, 60000, 1000].map((unit, i) => String(Math.floor(Math.max(0, ms) / unit) % (i ? 60 : 100)).padStart(2, '0')).join(':');
const tag = (text, tone = '') => <span className={`tag ${tone}`}>{text}</span>;

function commandId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = 0x40 | (bytes[6] & 15);
  bytes[8] = 0x80 | (bytes[8] & 63);
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function post(body, keepalive = false) {
  const res = await fetch('/api/game', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive
  });
  return { ok: res.ok, ...(await res.json()) };
}

export default function Hunt({ mode }) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState(null);
  const [networkError, setNetworkError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const request = useRef(0);
  const refreshing = useRef(null);
  const pending = useRef(false);
  const uncertain = useRef(null);
  const offset = useRef(0);
  const team = data?.team;
  const visibility = useRef(null);
  const ticking = useRef(false);
  ticking.current = Boolean(team || data?.teams);
  const startedAt = useRef(null);
  startedAt.current = team?.startedAt ?? null;

  function apply(next) {
    offset.current = next.now - Date.now();
    setNow(next.now);
    setData(next);
  }

  async function refresh(force = false) {
    if (pending.current || (!force && refreshing.current !== null)) return;
    const sequence = ++request.current;
    refreshing.current = sequence;
    try {
      const res = await fetch('/api/game', { cache: 'no-store' });
      const next = await res.json();
      if (sequence !== request.current) return;
      if (!res.ok) throw new Error(next.message);
      setNetworkError('');
      apply(next);
    } catch (error) {
      if (sequence === request.current) setNetworkError(error.message || 'Unable to reach game server.');
    } finally {
      if (sequence === refreshing.current) refreshing.current = null;
    }
  }

  useEffect(() => {
    refresh(true);
    const poll = setInterval(refresh, 3000);
    // The clock re-renders the page, so it ticks only where a clock is on screen (a team desk or the console).
    // At a team desk it fires just after each whole second of that team's clock, so one render per second
    // keeps the display exact; the console (many teams, many start times) keeps the half-second tick.
    let clock = 0;
    const tick = () => {
      const at = Date.now() + offset.current;
      if (ticking.current) setNow(at);
      const start = startedAt.current;
      clock = setTimeout(tick, start == null ? 500 : 1000 - (((at - start) % 1000) + 1000) % 1000 + 8);
    };
    tick();
    return () => { clearInterval(poll); clearTimeout(clock); ++request.current; };
  }, []);

  visibility.current = mode === 'team' && team && team.startedAt !== null && team.finishedAt === null ? team.stage : null;
  useEffect(() => {
    const hidden = () => {
      if (document.hidden && visibility.current !== null) {
        post({ action: 'hidden', stage: visibility.current, id: commandId() }, true)
          .catch(error => console.warn('Visibility recording failed:', error));
      }
    };
    document.addEventListener('visibilitychange', hidden);
    return () => document.removeEventListener('visibilitychange', hidden);
  }, []);

  async function send(action, value, teamId) {
    if (pending.current) return false;
    pending.current = true;
    ++request.current;
    setBusy(true);
    setMessage(null);
    const fields = action === 'login' ? { action, ...value } : { action, value, teamId, stage: team?.stage };
    const key = JSON.stringify(fields);
    const id = uncertain.current?.key === key ? uncertain.current.id : commandId();
    try {
      const res = await post({ ...fields, id });
      uncertain.current = res.data || action === 'login' || action === 'logout' ? null : { key, id };
      if (res.data) apply(res.data);
      if (res.message) setMessage({ text: res.message, error: !res.ok });
      return action === 'login' ? res : res.ok;
    } catch {
      if (action !== 'login' && action !== 'logout') uncertain.current = { key, id };
      setMessage({ text: 'Connection interrupted. Refreshing progress; retry if needed.', error: true });
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
      refresh(true);
    }
  }

  const admin = Boolean(data?.teams);
  // Themes: light by default; a team on Question Set 2 starts dark (the login set picker previews it).
  // Anyone can switch with the toggle in the header (desk managers decide when); the choice is kept per laptop and page.
  const [preview, setPreview] = useState('');
  const scope = team ? `desk-${team.id}` : mode === 'team' ? 'login' : 'staff';
  const [overrides, setOverrides] = useState({});
  useEffect(() => {
    try { setOverrides(JSON.parse(localStorage.getItem('hunt-theme') || '{}')); } catch { setOverrides({}); }
  }, []);
  const preferred = team ? team.set !== 'B' : mode === 'team' ? preview !== 'B' : true;
  const light = overrides[scope] ? overrides[scope] === 'light' : preferred;
  function toggleTheme() {
    const next = { ...overrides, [scope]: light ? 'dark' : 'light' };
    setOverrides(next);
    // The login page's choice is not saved: picking a set there shows that set's theme again.
    const { login, ...saved } = next;
    localStorage.setItem('hunt-theme', JSON.stringify(saved));
  }
  useEffect(() => { document.documentElement.classList.toggle('theme-light', light); }, [light]);
  // Parallax: scroll depth and pointer position nudge a few layers at different speeds.
  // Writes go straight to those layers' translate, never to a variable on <html>: a variable on the root
  // makes the browser restyle the whole page on every pointer move.
  const shift = useRef(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let mx = 0;
    let my = 0;
    const paint = () => {
      frame = 0;
      const y = scrollY;
      for (const el of document.querySelectorAll('.hero')) el.style.translate = `${(mx * 4).toFixed(1)}px ${(y * -.06).toFixed(1)}px`;
      for (const el of document.querySelectorAll('.stage > *')) el.style.translate = `${(mx * -5).toFixed(1)}px ${(my * -3).toFixed(1)}px`;
      for (const el of document.querySelectorAll('.section-title .banner')) el.style.translate = `0 ${(y * .08).toFixed(1)}px`;
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const onPointer = event => { mx = event.clientX / innerWidth * 2 - 1; my = event.clientY / innerHeight * 2 - 1; queue(); };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('pointermove', onPointer, { passive: true });
    shift.current = queue;
    return () => { removeEventListener('scroll', queue); removeEventListener('pointermove', onPointer); cancelAnimationFrame(frame); shift.current = null; };
  }, []);
  // A new case file mounts new layers: give them the current offset straight away instead of on the next move.
  useEffect(() => { shift.current?.(); }, [team?.stage]);
  // Notifications: a card slides in at the bottom right when a heart is spent, a clue opens or a case file closes.
  const [toasts, setToasts] = useState([]);
  const seen = useRef(null);
  function toast(icon, title, text) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(list => [...list.slice(-2), { id, icon, title, text }]);
    setTimeout(() => setToasts(list => list.map(item => item.id === id ? { ...item, leaving: true } : item)), 4800);
    setTimeout(() => setToasts(list => list.filter(item => item.id !== id)), 5100);
  }
  useEffect(() => {
    if (!team) { seen.current = null; return; }
    const before = seen.current;
    const clues = team.clues ?? 0;
    seen.current = { id: team.id, hearts: team.hearts, clues, stage: team.stage, done: team.done.length };
    if (!before || before.id !== team.id) return;
    if (team.hearts < before.hearts) toast('♥', 'Heart spent', `${clues ? team.stage === 1 ? 'Two more pieces placed. ' : `Clue ${clues} is open. ` : ''}${team.hearts ? `${team.hearts} of 3 hearts left.` : 'No hearts left: the next clues open on a timer.'}`);
    else if (team.stage === before.stage && clues > before.clues) toast('?', team.stage === 1 ? 'Pieces placed' : `Clue ${clues} is open`, team.stage === 1 ? 'Two more pieces slid home.' : 'It’s under the case file.');
    if (team.done.length > before.done) toast('✓', 'Case file closed', `${team.done.length} of 13 done.${team.stage !== before.stage && team.stage <= 13 ? ` Next up: /${num(team.stage)}.` : ''}`);
  }, [team?.id, team?.hearts, team?.clues, team?.stage, team?.done?.length]);
  return <>
    <header className="top"><div className="wrap masthead">
      <a className="brand" href="/"><span>Scranton Scattered</span></a>
      <nav aria-label="Main navigation">
        {team?.startedAt != null && <span className={`rec ${team.stoppedAt || now >= team.deadline ? 'stopped' : ''}`} role="timer" aria-label="Team clock">
          <i aria-hidden="true" />{team.stoppedAt || now >= team.deadline ? 'STOP' : 'REC'} {timecode(clockOf(team, now))}</span>}
        <a aria-current={mode === 'team' ? 'page' : undefined} href="/">Team portal</a>
        {admin && <a aria-current={mode === 'leaderboard' ? 'page' : undefined} href="/leaderboard">Leaderboard</a>}
        <a aria-current={mode === 'admin' ? 'page' : undefined} href="/admin">Coordinator</a>
        <button className="quiet theme-toggle" type="button" aria-label={light ? 'Switch to the dark theme' : 'Switch to the light theme'}
          onClick={toggleTheme}><span aria-hidden="true">{light ? '☾' : '☀'}</span> {light ? 'Dark' : 'Light'}</button>
        {(team || admin) && <button className="quiet" type="button" disabled={busy} onClick={() => send('logout')}>Sign out</button>}
      </nav>
    </div></header>
    <ChromaWaves />
    <CursorWave />
    <PixelField scene={team || admin ? 'game' : 'login'} />
    <main className="wrap">
      {networkError && <p className="notice error" role="alert">{networkError}</p>}
      {message && !(mode === 'team' && team) && <p className={`notice ${message.error ? 'error' : ''}`} role="status">{message.text}</p>}
      {!data && !networkError && <p className="notice" role="status">Connecting to the office intranet…</p>}
      {data && (admin && mode === 'leaderboard' ? <>
        <div className="section-title"><h1>Round {data.round} leaderboard</h1>
          <Scene variant="boardroom" className="banner" /></div>
        <Standings data={data} now={now} expanded />
      </> : admin && mode === 'admin' ? <Admin data={data} now={now} busy={busy} send={send} />
        : mode === 'team' && team ? <Team data={data} now={now} busy={busy} send={send} message={message} />
        : mode === 'team' && admin ? <p className="notice">You’re signed in as the coordinator. Open the <a href="/admin">console</a> or the <a href="/leaderboard">leaderboard</a>, or sign out to clock in at a desk.</p>
        : mode !== 'team' && team ? <p className="notice">The leaderboard and console are for the coordinator. Sign out of your desk first.</p>
        : <Login mode={mode} desks={data.desks} round={data.round} busy={busy} send={send} onSet={setPreview} onPick={() => setOverrides(({ login, ...rest }) => rest)} />)}
    </main>
    <footer className="footer"><div className="wrap">
      <dl className="credits">
        <div><dt>Created by</dt><dd>Golden Ticket Division</dd></div>
        <div><dt>Starring</dt><dd>{data?.desks?.length ?? data?.teams?.length ?? 36} desks and one coordinator</dd></div>
      </dl>
      <span className="timecode" aria-hidden="true">/{num(data?.round ?? 1)}</span>
    </div></footer>
    <div className="toasts" aria-live="polite">{toasts.map(item =>
      <div key={item.id} className={`toast ${item.leaving ? 'leaving' : ''}`}>
        <span className="toast__icon" aria-hidden="true">{item.icon}</span>
        <div><strong>{item.title}</strong><p>{item.text}</p></div>
        <small>now</small>
      </div>)}</div>
  </>;
}

function Login({ mode, desks = [], round = 1, busy, send, onSet, onPick }) {
  const [desk, setDesk] = useState('');
  const [set, setSet] = useState('');
  const chosen = desks.find(item => item.id === desk);
  const needsSet = !chosen?.registered; // new teams always choose; a rejoining team keeps its set
  const pick = value => { setSet(value); onSet(value); onPick?.(); };
  const free = desks.filter(item => !item.claimed).length;
  return <div className="cold-open">
    <div className="wrap entry">
      <section className="hero">
        <h1 className="sr-only">Round {round}.</h1>
        <div className="title-glass"><ParticleText text={`Round ${round}.`} className="hero__title" /></div>
        <p className="lede">Crack each case file, pocket the word it hides, and rebuild one secret sentence before time runs out. The clock doesn’t care how your weekend was.</p>
        <dl className="facts">
          <div><dt>Case files</dt><dd>13</dd></div>
          <div><dt>Minutes</dt><dd>90</dd></div>
          <div><dt>Desks open</dt><dd>{free}/{desks.length || 36}</dd></div>
        </dl>
      </section>
      {mode === 'team' ? <section className="panel signin">
        <h2>Clock in</h2>
        <p>One laptop per desk. No password needed.</p>
        <form onSubmit={event => {
          event.preventDefault();
          send('login', { account: desk, teamName: new FormData(event.currentTarget).get('teamName') ?? '', set: needsSet ? set : undefined });
        }}>
          <label>Character<select name="account" value={desk} onChange={event => setDesk(event.target.value)} required>
            <option value="" disabled>Choose a desk</option>
            {desks.map(item => <option key={item.id} value={item.id} disabled={item.claimed}>
              {item.name}’s team{item.number ? ` (${String(item.number).padStart(2, '0')})` : ''}{item.claimed ? ', taken' : item.registered ? ', rejoin' : ''}</option>)}
          </select></label>
          {needsSet && <fieldset className="set-picker"><legend>Question set</legend>
            {[['A', 'Set 1', 'Light paper'], ['B', 'Set 2', 'Dark paper']].map(([value, label, look]) =>
              <label key={value} className={set === value ? 'picked' : ''}><input type="radio" name="set" value={value} required
                checked={set === value} onChange={() => pick(value)} /><strong>{label}</strong><small>{look}</small></label>)}
            <small className="muted">The coordinator or desk manager tells you which set to pick. It can’t be changed after you clock in.</small>
          </fieldset>}
          {chosen?.registered ? <p className="muted">This desk already has a team. Clocking in rejoins it; your clock keeps its original start.</p>
            : <label>Your team name<input name="teamName" autoComplete="off" required minLength={2} maxLength={40} placeholder="Paper Tigers" /></label>}
          <button disabled={busy || !desk || (needsSet && !set)} className="primary">{busy ? 'Checking…' : 'Clock in'}</button>
        </form>
      </section> : <section className="panel signin">
        <h2>Coordinator sign-in</h2>
        <form onSubmit={event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          send('login', { account: String(fields.get('account')).trim(), password: fields.get('password') });
        }}>
          <label>Username<input name="account" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={32} /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
          <button disabled={busy} className="primary">{busy ? 'Checking…' : 'Open the console'}</button>
        </form>
      </section>}
    </div>
  </div>;
}

function Standings({ data, now, expanded = false }) {
  const winner = data.leaderboard.find(row => row.id === data.winner);
  const clock = row => timecode(row.running ? row.elapsed + (now - data.now) : row.elapsed);
  return <section className="panel standings">
    <p className="eyebrow"><span className="live" /> Live</p>
    <h2>{expanded ? 'Every desk, ranked' : 'Standings'}</h2>
    {winner && <p className="notice"><strong>Fastest solved sentence so far:</strong> {winner.name}</p>}
    {!data.leaderboard.length && <div className="empty">
      <p><strong>No teams on the board yet.</strong> Teams appear here as soon as they clock in at a desk on the team portal, and the ranking updates every few seconds.</p>
      <a className="button-link" href="/">Open the team portal</a></div>}
    {!!data.leaderboard.length && <div className="scroll"><table><thead><tr><th>#</th><th>Team</th><th>Files</th><th>Clock</th><th>Hearts</th><th>Wrong</th>{expanded && <th>Status</th>}</tr></thead>
      <tbody>{data.leaderboard.map((row, i) => <tr key={row.id}><td className="clock">{num(i + 1)}</td><td><strong>{row.teamName}</strong><br /><small>{row.name}</small></td><td>{row.completed}/13</td>
        <td className="clock">{clock(row)}</td><td>{row.hearts}</td><td>{row.totalWrong}</td>
        {expanded && <td>{statusText[row.status]}</td>}</tr>)}</tbody>
    </table></div>}
  </section>;
}

const statusText = { finished: 'Sentence solved', withdrawn: 'Stopped', sentence: 'Clock stopped, on the sentence',
  timeout: 'Out of time', running: 'Clock running' };

function Rules({ stage }) {
  return <section className="panel rules" aria-label="Round rules">
    <h2>House rules</h2>
    <ol>{rules.map(rule => <li key={rule}>{rule}</li>)}</ol>
  </section>;
}

function Team({ data, now, busy, send, message }) {
  const { team } = data;
  const completed = team.done.length;
  const title = team.stage === 14 ? 'Put the sentence in order' : stages[team.stage - 1];
  const clockTime = team.stoppedAt ? timecode(team.stoppedAt - team.startedAt) : null;
  const left = team.deadline - now;
  const ended = team.status === 'withdrawn' || team.status === 'timeout';
  return <>
    <h1 className="sr-only">{team.teamName ?? team.name}</h1>
    <header className="hud panel">
    <div className="hud__id" role="group" aria-label="Your desk">
      <div className="chyron"><strong>{team.teamName ?? team.name}</strong><span>{team.name}’s desk, {team.set ? setLabel(team.set) : 'question set not chosen yet'}, Round {data.round}</span></div>
      <div className="team-meta">{tag(`${completed}/13 files`, 'gold')}
        {!team.stoppedAt && left > 0 && tag(`${timecode(left).slice(3)} left`, left < 600000 ? 'coral' : '')}
        <span className="hearts" role="img" aria-label={`${team.hearts} of 3 hearts`}>{'♥'.repeat(team.hearts)}{'♡'.repeat(3 - team.hearts)}</span></div>
    </div>
      <div className="hud__track">
        <ol className="stage-map" aria-label="Challenges">{stages.map((label, index) => {
          const n = index + 1;
          const state = team.done.includes(n) ? 'done' : n === team.stage ? 'current' : team.unlocked.includes(n) ? 'open' : 'locked';
          const playable = state === 'open' && !team.finishedAt && !ended && !team.cluesDoneAt;
          return <li key={label} title={label} className={state}>
            {playable ? <button type="button" disabled={busy} onClick={() => send('open', n)}>
              <span className="sr-only">Open {label}</span>{num(n)}</button>
              : <><span className="sr-only">{label}: {state === 'done' ? 'completed' : state === 'current' ? 'current' : 'locked'}</span>
                {state === 'done' && <span aria-hidden="true">✓ </span>}{num(n)}</>}
          </li>;
        })}</ol>
        <div className="progress">
          <div className="progress__bar" role="progressbar" aria-label="Challenges done" aria-valuemin={0} aria-valuemax={13} aria-valuenow={completed}>
            <i style={{ width: `${(completed / 13) * 100}%` }} /></div>
          <p>{team.finishedAt || ended || team.cluesDoneAt ? '' : nextStep(team)}</p>
        </div>
      </div>
    </header>
    <div className="game-grid">
      <aside className="rail rail--left">
        <section className="panel"><h2>Word locker</h2>
          {team.cluesDoneAt ? <div className="word-bank">{team.words.map(word => <span key={word} className="word">{word}</span>)}</div>
            : <dl className="anchors">{[1, 7, 13].map(position => <div key={position}>
              <dt>Position {position} word</dt>
              <dd>{team.positions[position] ? <span className="word">{team.positions[position]}</span> : <span className="muted">Not yet</span>}</dd></div>)}</dl>}
          <p className="muted">The other ten words stay hidden until the final sentence.</p>
        </section>
        {!team.finishedAt && !ended && <Withdraw busy={busy} send={send} />}
      </aside>
      <section className="panel file">
        <div className="file-head">
          <div><p className="case-no">{team.stage === 14 ? 'Endgame' : `/${num(team.stage)}`}</p>
            <h2>{title}</h2></div>
          <Scene variant={sceneFor(team.finishedAt ? 14 : team.stage)} className="stage-scene" />
        </div>
        {team.finishedAt ? <div className="finish"><strong>Sentence verified. Round {data.round} is closed for your desk.</strong>
          <img className="finish__cast" src="/posters/puzzle/office-cast-600.webp" alt="" width="600" height="600" loading="lazy" decoding="async" />
          <p className="final-time">{clockTime}</p>
          <p>Your time, from clocking in to collecting all 13 words. The coordinator has the full leaderboard.</p></div>
          : ended ? <div className="finish"><strong>{team.status === 'timeout' ? 'Time is up. The 90 minutes are over.'
            : team.cancelledBy ? 'The coordinator stopped this desk.' : 'Your team withdrew.'}</strong>
            <p className="final-time">{clockTime}</p>
            <p>You answered {team.answered} of 13 challenges. Thanks for playing Round {data.round}.</p></div>
          : <>
            {team.cluesDoneAt && <p className="notice"><strong>Clock stopped at {clockTime}.</strong> All 13 words collected. Put the sentence in order to finish the round.</p>}
            <div className="stage-body" key={team.stage}><Challenge data={data} now={now} busy={busy} send={send} /></div>
            {message && <p className={`feedback ${message.error ? 'error' : 'ok'}`} role="status">{message.text}</p>}
          </>}
      </section>
      <aside className="rail rail--right">
        <Rules stage={team.stage} />
      </aside>
    </div>
  </>;
}

function Withdraw({ busy, send }) {
  const [sure, setSure] = useState(false);
  return <section className="panel withdraw"><h2>Stop playing</h2>
    {!sure ? <><p className="muted">Withdrawing stops your clock for good. You can’t come back into Round 1.</p>
      <button className="quiet" disabled={busy} onClick={() => setSure(true)}>Withdraw from the round</button></>
      : <><p><strong>Are you sure?</strong> This can’t be undone.</p>
        <div className="controls"><button className="danger" disabled={busy} onClick={() => send('withdraw')}>Yes, withdraw</button>
          <button disabled={busy} onClick={() => setSure(false)}>Keep playing</button></div></>}
  </section>;
}

function Entry({ label, type, secret = false, disabled, submit, children }) {
  const [value, setValue] = useState('');
  return <form className="answer" onSubmit={async e => {
    e.preventDefault();
    if (await submit(value)) setValue('');
  }}>
    <label>{label}<input required maxLength={secret ? 256 : 60} inputMode={type} type={secret ? 'password' : 'text'} disabled={disabled}
      value={value} onChange={event => setValue(event.target.value)} autoComplete={secret ? 'off' : 'off'} /></label>
    <button className="primary" disabled={disabled}>{children}</button>
  </form>;
}

function HeartClues({ clues, team, now, busy, send, total }) {
  const waiting = Math.max(0, Math.ceil((team.clueAt - now) / 1000));
  const what = team.stage === 1 ? 'to place 2 pieces' : 'for a clue';
  const label = team.hearts > 0 ? `Spend 1 heart ${what}` : `Ask ${what} (ready in ${team.nextWait / 1000} s)`;
  const name = team.stage === 1 ? 'Help' : 'Clue';
  return <section className="clues" aria-label={`${name}s`}>
    <div className="clues__head">
      <h3>{name}s <span>{clues.length} of {total} open</span></h3>
      {team.clueAt > 0 ? <p className="clues__wait" role="status">Next one in {waiting} s</p>
        : clues.length < total && <button className="ghost" disabled={busy} onClick={() => send('heart')}>{label}</button>}
    </div>
    {clues.length > 0 && <ol className="clues__grid">{clues.map((clue, i) =>
      <li className="clue" key={clue}><i className="poster-bar" aria-hidden="true"><span /><span /><span /></i><b>{name} {i + 1}</b><p>{clue}</p></li>)}</ol>}
  </section>;
}

// Picture puzzle: drag a piece into the empty square, or tap a piece and then the empty square. Filled squares
// never take a drop, so pieces never trade places. Works with mouse, touch and keyboard.
function DragPuzzle({ board, busy, send }) {
  const [held, setHeld] = useState(null);
  const [drag, setDrag] = useState(null);
  const grid = useRef(null);
  const dragged = useRef(false);
  const live = useRef(null);
  const art = tile => tile ? { backgroundPosition: `${((tile - 1) % 3) * 50}% ${Math.floor((tile - 1) / 3) * 50}%` } : undefined;
  const cellAt = (x, y) => {
    const el = document.elementFromPoint(x, y)?.closest('[data-cell]');
    return el && grid.current?.contains(el) ? Number(el.dataset.cell) : null;
  };
  const gap = board.indexOf(0);
  const swapTo = (from, to) => { setHeld(null); if (to === gap && from !== to && board[from]) send('swap', [from, to]); };
  useEffect(() => {
    if (!drag) return;
    const move = event => {
      const d = live.current;
      if (!d) return;
      const moved = d.moved || Math.hypot(event.clientX - d.sx, event.clientY - d.sy) > 6;
      const next = { ...d, x: event.clientX, y: event.clientY, moved, over: cellAt(event.clientX, event.clientY) };
      live.current = next;
      setDrag(next);
    };
    const up = event => {
      const d = live.current;
      live.current = null;
      setDrag(null);
      if (d?.moved) { dragged.current = true; swapTo(d.from, cellAt(event.clientX, event.clientY)); }
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }, [drag !== null]);
  return <div className="puzzle">
    <div className={`vault ${drag?.moved ? 'dragging' : ''}`} ref={grid} role="group" aria-label="Picture puzzle: drag a piece into the empty square, or tap a piece and then the empty square">
      {board.map((tile, i) => <button type="button" key={i} data-cell={i}
        className={['tile', tile ? '' : 'blank', held === i ? 'held' : '', drag?.moved && drag.from === i ? 'lifting' : '',
          drag?.moved && drag.over === i && i === gap ? 'target' : ''].join(' ')}
        style={art(tile)} disabled={busy} aria-pressed={held === i}
        aria-label={`${tile ? `Piece ${tile}` : 'Empty square'}, square ${i + 1}${held === i ? ', picked up' : ''}`}
        onPointerDown={event => { if (!tile || busy || event.button > 0) return; event.preventDefault(); live.current = { from: i, sx: event.clientX, sy: event.clientY, x: event.clientX, y: event.clientY, moved: false, over: i, size: event.currentTarget.offsetWidth }; setDrag(live.current); }}
        onClick={() => {
          if (dragged.current) { dragged.current = false; return; }
          if (tile) setHeld(held === i ? null : i); else if (held !== null) swapTo(held, i);
        }}>{tile ? <small>{tile}</small> : ' '}</button>)}
    </div>
    {drag?.moved && board[drag.from] > 0 && <div className="tile tile--ghost" aria-hidden="true"
      style={{ ...art(board[drag.from]), width: drag.size, height: drag.size, left: drag.x - drag.size / 2, top: drag.y - drag.size / 2 }} />}
  </div>;
}

function Chart({ chart }) {
  return <SandChart bars={chart.bars} caption={chart.caption} unit={chart.unit} />;
}

function Challenge({ data, now, busy, send }) {
  const { team, question } = data;
  const clues = question?.clues ?? data.puzzleClues;
  const heartClues = clues && <HeartClues clues={clues} team={team} now={now} busy={busy} send={send} total={data.clueTotal} />;
  if (team.stage === 1) return <>
    <p>Drag a piece into the empty square, or tap a piece and then the empty square. Rebuild the picture with the gap at the bottom right.</p>
    <div className="play-split play-split--puzzle">
      <DragPuzzle board={team.board} busy={busy} send={send} />
      <div className="play-side">
        <div className="controls"><span>{team.moves} {team.moves === 1 ? 'move' : 'moves'}</span><button disabled={busy || !team.moves} onClick={() => send('reset-board')}>Reset board</button></div>
      </div>
    </div>
    {heartClues}
  </>;
  if (question) {
    const seconds = Math.max(0, Math.ceil((team.until - now) / 1000));
    const locked = busy || seconds > 0;
    return <>
      <p>{tag(question.category, 'gold')} {tag(question.level === 'easy' ? 'Warm-up' : 'Tougher one')}</p>
      <div className="play-split">
        <div className="play-main">
          <p className="prompt">{question.prompt}</p>
          {question.chart && <Chart chart={question.chart} />}
          {question.passage && <blockquote className="passage">{question.passage}</blockquote>}
        </div>
        <div className="play-side">
          {question.options && <ol className="numbered-options" aria-label={question.type === 'checkbox' ? 'Options: more than one may be right' : 'Options: one is right'}>
            {question.options.map(option => <li key={option.key}><strong>{option.key}</strong> <span>{option.text}</span> <b className="option-number">{option.number}</b></li>)}</ol>}
          {seconds > 0 && <p className="notice error">Locked: {seconds} s left</p>}
          <ol className="steps" aria-label="How to find the word">
            <li>Work out the answer</li>
            <li>{question.options ? question.type === 'checkbox' ? 'Add the numbers of every right option' : 'Take the right option’s number' : 'Add its digits together'}</li>
            <li>That total is the word’s position in the passage</li>
          </ol>
          <Entry label="Word from the passage" disabled={locked} submit={value => send('quiz', value)}>Submit word</Entry>
        </div>
      </div>
      {heartClues}
    </>;
  }
  if (team.stage === 7) {
    const seconds = Math.max(0, Math.ceil((team.until - now) / 1000));
    return <>
      <div className="play-split">
        <div className="play-main">
          <h3>Find the key</h3>
          <Landscape className="gate-art" />
          {data.key ? <>
            <p className="prompt">Go to {data.key.place} and find the WiFi password there. Its numbers lead you to the key: one word of the passage below.</p>
            <blockquote className="passage">{data.key.passage}</blockquote>
          </> : <p className="prompt">Your question set isn’t chosen yet, so the key’s location is hidden. Ask the coordinator.</p>}
        </div>
        <div className="play-side">
          {seconds > 0 && <p className="notice error">Locked: {seconds} s left</p>}
          <Entry label="The key" disabled={busy || seconds > 0} submit={value => send('wifi', value)}>Unlock case files 08 to 12</Entry>
        </div>
      </div>
      {heartClues}
    </>;
  }
  if (!question && team.stage >= 2 && team.stage <= 12) {
    const other = [1, 7].find(n => team.unlocked.includes(n));
    return <div className="empty">
      <p><strong>Your question set isn’t chosen yet.</strong> Ask the coordinator to set Set 1 or Set 2 for your desk. This case file opens as soon as they do.</p>
      {other && <button className="primary" disabled={busy} onClick={() => send('open', other)}>Play challenge {num(other)} while you wait</button>}
    </div>;
  }
  if (team.stage === 13) return <>
    <Circuit rows={data.circuit} team={team} now={now} busy={busy} send={send} />
    {heartClues}
  </>;
  return <Sentence team={team} now={now} anchorSlots={data.anchors} busy={busy} send={send} />;
}

// Final circuit layout: where each input, gate and bulb sits in the diagram.
const nodeAt = { A: [40, 50], B: [40, 115], C: [40, 180], D: [40, 245], G1: [170, 80], G2: [170, 150], G3: [170, 220],
  G4: [320, 105], G5: [320, 190], G6: [470, 110], G7: [470, 215], G8: [610, 160] };
const bulbOf = [5, 6, 7];

// Current flows live: every wire carrying a 1 for the chosen test row glows green as soon as its gate is set.
function CircuitDiagram({ gates, input, signals, lit }) {
  const value = source => source.startsWith('G') ? signals[Number(source.slice(1)) - 1] : input['ABCD'.indexOf(source)];
  return <svg className="circuit-diagram" viewBox="0 0 700 290" role="img"
    aria-label={`Circuit diagram for switches ${input.join(' ')}. Bulbs: ${lit.map(on => on === null ? 'unknown' : on ? 'lit' : 'dark').join(', ')}.`}>
    {wiring.map(([left, right], i) => [left, right].map(source => {
      const [x1, y1] = nodeAt[source];
      const [x2, y2] = nodeAt[`G${i + 1}`];
      const sx = source.startsWith('G') ? x1 + 38 : x1 + 22;
      const mid = (sx + x2 - 38) / 2;
      return <polyline key={`${source}-${i}`} className={`wire ${value(source) === 1 ? 'hot' : ''}`} points={`${sx},${y1} ${mid},${y1} ${mid},${y2 + (source === left ? -8 : 8)} ${x2 - 38},${y2 + (source === left ? -8 : 8)}`} />;
    }))}
    {[...'ABCD'].map((wire, i) => <g key={wire} className={`pin ${input[i] ? 'on' : ''}`}><rect x={nodeAt[wire][0] - 22} y={nodeAt[wire][1] - 14} width="44" height="28" />
      <text x={nodeAt[wire][0]} y={nodeAt[wire][1] + 5} textAnchor="middle">{wire}={input[i]}</text></g>)}
    {wiring.map((_, i) => {
      const [x, y] = nodeAt[`G${i + 1}`];
      const bulb = bulbOf.indexOf(i);
      return <g key={i}>
        <rect key={gates[i] || 'empty'} className={`gate-box ${gates[i] ? 'set' : ''}`} x={x - 38} y={y - 22} width="76" height="44" />
        <text x={x} y={y - 4} textAnchor="middle" className="gate-id">G{i + 1}</text>
        <text x={x} y={y + 14} textAnchor="middle" className="gate-name">{gates[i] || '?'}</text>
        {bulb >= 0 && <g className={`bulb ${lit[bulb] ? 'on' : ''}`}>
          <line className={`wire ${lit[bulb] ? 'hot' : ''}`} x1={x + 38} y1={y} x2={x + 52} y2={y} />
          <circle cx={x + 64} cy={y} r="12" /><rect x={x + 58} y={y + 11} width="12" height="7" />
        </g>}
      </g>;
    })}
  </svg>;
}

function Circuit({ rows, team, now, busy, send }) {
  const [gates, setGates] = useState(Array(8).fill(''));
  const [row, setRow] = useState(0);
  const [hint, setHint] = useState('');
  const seconds = Math.max(0, Math.ceil((team.until - now) / 1000));
  const input = rows[row]?.input ?? circuitInputs;
  const signals = evaluateCircuit(gates, input);
  const lit = bulbOf.map(i => signals[i] === null ? null : signals[i] === 1);
  // A row matches once every bulb is known and equals the target for that row.
  const matches = rows.map(({ input: switches, bulbs }) => {
    const out = evaluateCircuit(gates, switches);
    return bulbOf.every((gate, i) => out[gate] !== null && out[gate] === bulbs[i]);
  });
  function place(i, value) {
    if (busy) return;
    if (!gateOptions[i].includes(value)) return setHint(`G${i + 1} only takes ${gateOptions[i].join(', ')}.`);
    setHint('');
    setGates(previous => previous.map((gate, index) => i === index ? value : gate));
  }
  return <>
    <p>Pick a gate for G1 to G8. Green wires carry current. Tap a test row to set the switches; a tick means your gates already light the right bulbs for it. When every row has a tick, test the circuit.</p>
    <div className="play-split">
      <div className="play-main">
        <CircuitDiagram gates={gates} input={input} signals={signals} lit={lit} />
        <div className="scroll"><table className="test-rows"><caption className="sr-only">Test rows: switches and the bulbs they must give</caption>
          <thead><tr><th>Switches A B C D</th><th>G6</th><th>G7</th><th>G8</th><th>Yours</th></tr></thead>
          <tbody>{rows.map(({ input: switches, bulbs }, i) => <tr key={switches.join('')} className={i === row ? 'picked' : ''}>
            <th><button type="button" className="quiet" aria-pressed={i === row} onClick={() => setRow(i)}>{switches.join(' ')}</button></th>
            {bulbs.map((bit, j) => <td key={j}>{bit ? '● lit' : '○ dark'}</td>)}
            <td className={matches[i] ? 'match' : ''}>{matches[i] ? '✓ match' : '–'}</td></tr>)}</tbody></table></div>
      </div>
      <div className="play-side">
        <div className="circuit">{wiring.map((pair, i) => <label key={i} className="gate"
          onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); place(i, event.dataTransfer.getData('text/plain')); }}>
          {`G${i + 1} (${pair.join(' + ')})`}
          <select disabled={busy} value={gates[i]} onChange={event => place(i, event.target.value)}>
            <option value="" disabled>Choose</option>{gateOptions[i].map(gate => <option key={gate}>{gate}</option>)}
          </select></label>)}</div>
        {hint && <p className="notice error" role="status">{hint}</p>}
        {seconds > 0 && <p className="notice error">Board locked: {seconds} s left</p>}
        <p className="muted" role="status">{matches.filter(Boolean).length} of {rows.length} rows match.</p>
        <button className="primary" disabled={busy || seconds > 0 || gates.some(gate => !gate)} onClick={() => send('circuit', gates)}>Test circuit</button>
      </div>
    </div>
  </>;
}

function jumbled(words, anchorSlots) {
  const loose = words.filter(word => !Object.values(anchorSlots).includes(word));
  for (let i = loose.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [loose[i], loose[j]] = [loose[j], loose[i]];
  }
  return Array.from({ length: 13 }, (_, i) => anchorSlots[i] || loose.shift() || '');
}

function Sentence({ team, now, anchorSlots, busy, send }) {
  const [slots, setSlots] = useState(() => jumbled(team.words, anchorSlots));
  const [selected, setSelected] = useState('');
  const pool = team.words.filter(word => !slots.includes(word));
  function place(index, word) {
    if (busy || team.flip || anchorSlots[index] || !team.words.includes(word) || Object.values(anchorSlots).includes(word)) return;
    setSlots(previous => previous.map((slot, i) => i === index ? word :
      slot === word ? previous[index] : slot));
    setSelected('');
  }
  return <>
    <p>Your 13 words are laid out in a jumbled order. Words 1, 7 and 13 are already in the right place. Swap the others by dragging, or tap one word and then another, until the sentence reads right.</p>
    {team.flip && <p className="notice error">Wrong order. Do a bottle flip for your coordinator, or {team.hearts ? 'spend a heart' : 'wait'} to try again.{' '}
      {team.clueAt ? <strong>Retry opens in {Math.max(0, Math.ceil((team.clueAt - now) / 1000))} s.</strong>
        : <button disabled={busy} onClick={() => send('heart')}>{team.hearts ? 'Spend 1 heart to retry' : `Retry in ${team.nextWait / 1000} s`}</button>}</p>}
    <div className="word-bank">{pool.map(word => <button className="word" key={word} draggable={!busy && !team.flip}
      disabled={busy || team.flip} aria-pressed={selected === word} onClick={() => setSelected(word)}
      onDragStart={event => event.dataTransfer.setData('text/plain', word)}>{word}</button>)}</div>
    <ol className="sentence">{slots.map((word, i) => <li key={i}><button disabled={Boolean(anchorSlots[i]) || busy || team.flip}
      aria-label={`Slot ${i + 1}: ${word || 'empty'}`} aria-pressed={!anchorSlots[i] && Boolean(word) && selected === word}
      draggable={Boolean(word && !anchorSlots[i] && !busy && !team.flip)}
      onDragStart={event => event.dataTransfer.setData('text/plain', word)}
      onDragOver={event => { if (!anchorSlots[i]) event.preventDefault(); }}
      onDrop={event => { event.preventDefault(); place(i, event.dataTransfer.getData('text/plain')); }}
      onClick={() => { if (selected && selected !== word) place(i, selected); else setSelected(word); }}>
      <small>{num(i + 1)}</small>{word || '_____'}
    </button></li>)}</ol>
    <div className="controls">
      <button disabled={busy || team.flip || !selected || !slots.includes(selected)} onClick={() => {
        setSlots(previous => previous.map(word => word === selected ? '' : word));
        setSelected('');
      }}>Return selected word</button>
      <button className="primary" disabled={busy || team.flip || slots.some(word => !word)} onClick={() => send('sentence', slots)}>Submit sentence</button>
    </div>
  </>;
}

function Admin({ data, now, busy, send }) {
  return <>
    <div className="section-title"><h1>Round {data.round} console</h1>
      <div className="team-meta">{tag(`${data.leaderboard.length} of ${data.teams.length} desks clocked in`, 'gold')}</div>
    </div>
    <Standings data={data} now={now} expanded />
    {data.demo && <DemoPlay demo={data.demo} />}
    <section className="panel"><h2>Desk monitor</h2><div className="scroll">
      <table><thead><tr><th>Desk / set</th><th>Progress / clock</th><th>Hearts, clues, wrong</th><th>Tab switches</th><th>Coordinator action</th></tr></thead>
        <tbody>{data.teams.map(t => {
          const completed = t.done.length;
          return <tr key={t.id}>
            <th>{t.teamName ?? t.name}<br /><small>{t.teamName ? `${t.name}, ` : ''}{t.claimed ? 'laptop connected' : 'desk free'}</small>
              <SheetPicker team={t} busy={busy} send={send} /></th>
            <td>{completed}/13 · <span className="clock">{t.startedAt === null ? 'not started' : timecode(clockOf(t, now))}</span>
              <br /><small>{t.startedAt === null ? '' : t.status === 'running' && !t.set ? 'Needs a question set'
                : t.status === 'running' ? `On challenge ${t.stage === 14 ? 'sentence' : num(t.stage)}`
                : t.cancelledBy ? 'Cancelled by coordinator' : statusText[t.status]}</small></td>
            <td><span className="hearts" role="img" aria-label={`${t.hearts} of 3 hearts left`}>{'♥'.repeat(t.hearts)}{'♡'.repeat(3 - t.hearts)}</span>
              <br /><small>{t.cluesUsed} {t.cluesUsed === 1 ? 'clue' : 'clues'} used, {t.totalWrong} wrong</small>
              {!!t.cluesUsed && <ul className="clue-log">{Object.entries(t.clueLog).map(([n, count]) =>
                <li key={n}>/{num(Number(n))}: {count} {count === 1 ? 'clue' : 'clues'}</li>)}</ul>}
              {t.until > now && <small className="block">Locked {Math.ceil((t.until - now) / 1000)}s</small>}
              {!!t.attempts.length && <details><summary>Attempts</summary><ul>{[...t.attempts].reverse().map((attempt, i) =>
                <li key={i}>#{attempt.stage} {attempt.kind}: {attempt.correct ? 'correct' : 'wrong'} · {new Date(attempt.at).toLocaleTimeString()}</li>)}</ul></details>}
            </td>
            <td>{t.hidden} {!!t.tabs.length && <details><summary>History</summary><ul>{[...t.tabs].reverse().map((at, i) =>
              <li key={i}>{new Date(at).toLocaleTimeString()}</li>)}</ul></details>}</td>
            <td className="actions">{t.flip && <button disabled={busy} onClick={() => send('clear-flip', null, t.id)}>Verify bottle flip</button>}
              {t.claimed && t.status === 'running' && <button className="quiet" disabled={busy} onClick={() => send('release', null, t.id)}>Release laptop</button>}
              <DeskAction team={t} busy={busy} send={send} /></td>
          </tr>;
        })}</tbody>
      </table>
    </div></section>
  </>;
}

// Teams choose their set at clock-in. The coordinator can correct it until the team answers a sheet question.
// A desk with no team shows "Choose…": the next team picks its own set at clock-in. A team that has
// clocked in shows the set it chose (and keeps it when it rejoins).
function SheetPicker({ team, busy, send }) {
  const locked = team.done.some(n => n >= 2 && n <= 12 && n !== 7);
  const empty = team.teamName === null;
  const shown = empty ? '' : team.set ?? '';
  return <label className="sheet"><span className="sr-only">Question set</span>
    <select value={shown} disabled={busy || locked || empty} onChange={event => event.target.value && send('set-sheet', event.target.value, team.id)}>
      {!shown && <option value="">Set: choose…</option>}
      <option value="A">Set 1</option><option value="B">Set 2</option>
    </select></label>;
}

// Cancel stops a running team (clock stops, desk freed, record kept). Delete erases a team's data and frees the desk.
function DeskAction({ team, busy, send }) {
  const [confirm, setConfirm] = useState(null);
  const running = team.startedAt !== null && team.status === 'running';
  if (team.startedAt === null && team.teamName === null) return null;
  if (confirm) return <span className="confirm">
    <span>{confirm === 'cancel' ? 'Stop their clock?' : `Delete ${team.teamName ?? team.name} for good?`}</span>
    <button className="danger" disabled={busy} onClick={async () => { await send(confirm, null, team.id); setConfirm(null); }}>
      {confirm === 'cancel' ? 'Yes, cancel' : 'Yes, delete'}</button>
    <button className="quiet" disabled={busy} onClick={() => setConfirm(null)}>No</button></span>;
  return <span className="confirm">
    {running && <button className="quiet" disabled={busy} onClick={() => setConfirm('cancel')}>Cancel team</button>}
    <button className="quiet" disabled={busy} onClick={() => setConfirm('delete')}>Delete team data</button></span>;
}

// Coordinator-only reference: step through either set with every clue and answer shown.
function DemoPlay({ demo }) {
  const [set, setSet] = useState('A');
  const [index, setIndex] = useState(0);
  const steps = demo[set];
  const step = steps[index];
  return <section className="panel demo">
    <h2>Demo play, for reference</h2>
    <p className="muted">Every clue and answer is open here. Teams never see this page.</p>
    <div className="demo__bar">
      <div className="demo__sets" role="group" aria-label="Question set">{['A', 'B'].map(value =>
        <button key={value} type="button" aria-pressed={set === value} className={set === value ? 'primary' : 'quiet'}
          onClick={() => setSet(value)}>{value === 'A' ? 'Set 1' : 'Set 2'}</button>)}</div>
      <ol className="stage-map demo__map">{steps.map((item, i) => <li key={item.stage} className={i === index ? 'current' : 'open'}>
        <button type="button" onClick={() => setIndex(i)}><span className="sr-only">{item.title}</span>{item.stage === 14 ? '✓' : num(item.stage)}</button></li>)}</ol>
    </div>
    <article className="demo__step stage-body" key={`${set}-${index}`}>
      <p className="case-no">{step.stage === 14 ? 'Endgame' : `/${num(step.stage)}`} {step.category && tag(step.category, 'gold')} {step.level && tag(step.level === 'easy' ? 'Warm-up' : 'Tougher one')}</p>
      <h3>{step.title}</h3>
      <p className="prompt">{step.task}</p>
      {step.chart && <Chart chart={step.chart} />}
      {step.passage && <blockquote className="passage">{step.passage}</blockquote>}
      {step.options && <ol className="numbered-options">{step.options.map(option => <li key={option.key}><strong>{option.key}</strong> <span>{option.text}</span> <b className="option-number">{option.number}</b></li>)}</ol>}
      {step.rows && <div className="scroll"><table><thead><tr><th>A B C D</th><th>Bulb G6</th><th>Bulb G7</th><th>Bulb G8</th></tr></thead>
        <tbody>{step.rows.map(({ input, bulbs }) => <tr key={input.join('')}><th>{input.join(' ')}</th>
          {bulbs.map((bit, i) => <td key={i}>{bit ? '● lit' : '○ dark'}</td>)}</tr>)}</tbody></table></div>}
      {step.clues.map((clue, i) => <p className="notice" key={clue}><strong>Clue {i + 1}:</strong> {clue}</p>)}
      <p className="demo__answer"><strong>Answer:</strong> {step.answer}{step.word && <> <span className="word">{step.word}</span></>}</p>
    </article>
    <div className="controls">
      <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
      <span>{index + 1} of {steps.length}</span>
      <button type="button" className="primary" disabled={index === steps.length - 1} onClick={() => setIndex(index + 1)}>Next</button>
    </div>
  </section>;
}
