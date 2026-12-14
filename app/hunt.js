'use client';

import { useEffect, useRef, useState } from 'react';
import { circuitInputs, evaluateCircuit, gateOptions, networkNodes, slide, wiring } from '../lib/puzzles.mjs';
import { ColorBar, Poster, Scene, sceneFor } from './design/geometry';
import { setLabel } from '../lib/roster.mjs';

const stages = ['Office Vault', 'Case File 02', 'Case File 03', 'Case File 04', 'Case File 05', 'Case File 06',
  'Network Checkpoint', 'Case File 08', 'Case File 09', 'Case File 10', 'Case File 11',
  'Case File 12', 'Final Circuit'];
const num = n => String(n).padStart(2, '0');
const time = ms => `${Math.floor(ms / 60000)}m ${Math.floor(ms / 1000) % 60}s`;
const rules = [
  'Your clock started when you clocked in and stops when all 13 words are collected.',
  '3 hearts for the whole round. A heart buys a clue (max 2 per challenge) or skips a bottle flip.',
  'Wrong quiz answers lock you out for 30 s, rising to 120 s. No skipping.',
  'Clues point the way; they never reveal the word.',
  'After challenge 12 the coordinator enters their password to open the final circuit.'
];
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
    const clock = setInterval(() => setNow(Date.now() + offset.current), 250);
    return () => { clearInterval(poll); clearInterval(clock); ++request.current; };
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
  return <>
    <header className="top"><div className="wrap masthead">
      <a className="brand" href="/"><ColorBar /><span>The Sentence Hunt</span><span className="submark">Round {data?.round ?? 1}, Scranton office</span></a>
      <nav aria-label="Main navigation">
        {team?.startedAt != null && <span className={`rec ${team.cluesDoneAt ? 'stopped' : ''}`} role="timer" aria-label="Team clock">
          <i aria-hidden="true" />{team.cluesDoneAt ? 'STOP' : 'REC'} {timecode((team.cluesDoneAt ?? now) - team.startedAt)}</span>}
        <a aria-current={mode === 'team' ? 'page' : undefined} href="/">Team portal</a>
        {admin && <a aria-current={mode === 'leaderboard' ? 'page' : undefined} href="/leaderboard">Leaderboard</a>}
        <a aria-current={mode === 'admin' ? 'page' : undefined} href="/admin">Coordinator</a>
        {(team || admin) && <button className="quiet" type="button" disabled={busy} onClick={() => send('logout')}>Sign out</button>}
      </nav>
    </div></header>
    <main className="wrap">
      {networkError && <p className="notice error" role="alert">{networkError}</p>}
      {message && <p className={`notice ${message.error ? 'error' : ''}`} role="status">{message.text}</p>}
      {!data && !networkError && <p className="notice" role="status">Connecting to the office intranet…</p>}
      {data && (admin && mode === 'leaderboard' ? <>
        <div className="section-title"><ColorBar /><p className="eyebrow">Coordinator only. Refreshes every 3 seconds.</p><h1>Round {data.round} leaderboard</h1>
          <Scene variant="boardroom" className="banner" /></div>
        <Standings data={data} now={now} expanded />
      </> : admin && mode === 'admin' ? <Admin data={data} now={now} busy={busy} send={send} />
        : mode === 'team' && team ? <Team data={data} now={now} busy={busy} send={send} />
        : mode === 'team' && admin ? <p className="notice">You’re signed in as the coordinator. Open the <a href="/admin">console</a> or the <a href="/leaderboard">leaderboard</a>, or sign out to clock in at a desk.</p>
        : mode !== 'team' && team ? <p className="notice">The leaderboard and console are for the coordinator. Sign out of your desk first.</p>
        : <Login mode={mode} desks={data.desks} round={data.round} busy={busy} send={send} />)}
    </main>
    <footer className="footer"><div className="wrap">
      <dl className="credits">
        <div><dt>Created by</dt><dd>Golden Ticket Division</dd><dd>Scranton Office Intranet</dd></div>
        <div><dt>Starring</dt><dd>16 desks</dd><dd>One coordinator</dd></div>
        <div><dt>Round {data?.round ?? 1}</dt><dd>13 case files</dd><dd>3 hearts · 1 sentence</dd></div>
      </dl>
      <span className="timecode" aria-hidden="true">/{num(data?.round ?? 1)}</span>
    </div></footer>
  </>;
}

function Login({ mode, desks = [], round = 1, busy, send }) {
  const [desk, setDesk] = useState('');
  const chosen = desks.find(item => item.id === desk);
  const free = desks.filter(item => !item.claimed).length;
  return <div className="cold-open">
    <span className="streaks" aria-hidden="true"><i /><i /><i /></span>
    <div className="wrap entry">
      <section className="hero">
        <p className="kicker">The Sentence Hunt, Scranton edition</p>
        <h1>Round {round}.</h1>
        <p className="lede">Thirteen case files. One hidden sentence. A clock that starts the second you clock in, and doesn’t care how your weekend was.</p>
        <dl className="facts">
          <div><dt>Case files</dt><dd>13</dd></div>
          <div><dt>Hearts</dt><dd>3</dd></div>
          <div><dt>Desks open</dt><dd>{free}/{desks.length || 16}</dd></div>
        </dl>
        <Poster variant="floor" number={num(round)} caption="Previously on The Sentence Hunt: nothing. This is the first episode." />
      </section>
      {mode === 'team' ? <section className="panel signin">
        <h2>Clock in</h2>
        <p>Pick your character’s desk and name your team. No password. One laptop per desk.</p>
        <form onSubmit={event => {
          event.preventDefault();
          send('login', { account: desk, teamName: new FormData(event.currentTarget).get('teamName') ?? '' });
        }}>
          <label>Character<select name="account" value={desk} onChange={event => setDesk(event.target.value)} required>
            <option value="" disabled>Choose a desk</option>
            {desks.map(item => <option key={item.id} value={item.id} disabled={item.claimed}>
              {item.name}{item.claimed ? ' (taken)' : item.registered ? ' (rejoin)' : ''}</option>)}
          </select></label>
          {chosen?.registered ? <p className="muted">This desk already has a team. Clocking in rejoins it; your clock keeps its original start.</p>
            : <label>Your team name<input name="teamName" autoComplete="off" required minLength={2} maxLength={40} placeholder="Paper Tigers" /></label>}
          <button disabled={busy || !desk} className="primary">{busy ? 'Checking…' : 'Clock in'}</button>
        </form>
        <p className="muted small">Running the event? <a href="/admin">Coordinator sign-in</a></p>
      </section> : <section className="panel signin">
        <h2>Coordinator sign-in</h2>
        <p>Use the coordinator username and password.</p>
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
    <p className="eyebrow"><span className="live" /> Live, coordinator only</p>
    <h2>{expanded ? 'Every desk, ranked' : 'Standings'}</h2>
    {winner && <p className="notice"><strong>Fastest solved sentence so far:</strong> {winner.name}</p>}
    {!data.leaderboard.length && <p className="muted">No desks have clocked in yet.</p>}
    {!!data.leaderboard.length && <div className="scroll"><table><thead><tr><th>#</th><th>Team</th><th>Files</th><th>Clock</th><th>Hearts</th><th>Wrong</th>{expanded && <th>Status</th>}</tr></thead>
      <tbody>{data.leaderboard.map((row, i) => <tr key={row.id}><td className="clock">{num(i + 1)}</td><td><strong>{row.teamName}</strong><br /><small>{row.name}</small></td><td>{row.completed}/13</td>
        <td className="clock">{clock(row)}</td><td>{row.hearts}</td><td>{row.totalWrong}</td>
        {expanded && <td>{row.finishedAt ? 'Sentence solved' : row.running ? 'Clock running' : 'Clock stopped · on sentence'}</td>}</tr>)}</tbody>
    </table></div>}
  </section>;
}

function Rules({ stage }) {
  return <aside className="rules" aria-label="Round rules">
    <h2>House rules</h2>
    <ol>{rules.map(rule => <li key={rule}>{rule}</li>)}</ol>
  </aside>;
}

function Team({ data, now, busy, send }) {
  const { team } = data;
  const completed = team.approval ? 12 : team.stage - 1;
  const title = team.stage === 14 ? 'Reconstruct the sentence' : stages[team.stage - 1];
  const clockTime = team.cluesDoneAt ? timecode(team.cluesDoneAt - team.startedAt) : null;
  return <>
    <div className="lower-third" role="group" aria-label="Your desk">
      <div className="chyron"><strong>{team.teamName ?? team.name}</strong><span>{team.name}’s desk, {setLabel(team.set)}, Round {data.round}</span></div>
      <div className="team-meta">{tag(`${completed}/13 files`, 'gold')}<span className="hearts" aria-label={`${team.hearts} of 3 hearts`}>{'♥'.repeat(team.hearts)}{'♡'.repeat(3 - team.hearts)}</span></div>
    </div>
    <ol className="stage-map" aria-label="Challenge progress">{stages.map((label, index) =>
      <li key={label} title={label} className={index < completed ? 'done' : index === completed ? 'current' : ''}>
        <span className="sr-only">{label}: {index < completed ? 'completed' : index === completed ? 'current' : 'locked'}</span>{num(index + 1)}
      </li>)}</ol>
    <div className="game-grid">
      <section className="panel file">
        <div className="file-head">
          <div><p className="case-no">{team.stage === 14 ? 'Endgame' : `/${num(team.stage)}`}</p>
            <h2>{title}</h2></div>
          <Scene variant={sceneFor(team.finishedAt ? 14 : team.stage)} className="stage-scene" />
        </div>
        {team.finishedAt ? <div className="finish"><strong>Sentence verified. Round {data.round} is closed for your desk.</strong>
          <p className="final-time">{clockTime}</p>
          <p>Your clock time, from clocking in to collecting all 13 words. The coordinator has the full leaderboard.</p></div>
          : <>
            {clockTime && <p className="notice"><strong>Clock stopped at {clockTime}.</strong> All 13 words collected; rebuild the sentence to finish the round.</p>}
            <Challenge key={`${team.stage}-${team.approval}`} data={data} now={now} busy={busy} send={send} />
          </>}
      </section>
      <aside className="rail">
        <section className="panel"><h2>Word locker</h2>
          <div className="word-bank">{team.words.map(word => <span key={word} className="word">{word}</span>)}</div>
          {!team.words.length && <p className="muted">No words recovered yet.</p>}
        </section>
        <Rules stage={team.stage} />
      </aside>
    </div>
  </>;
}

function Entry({ label, type, secret = false, disabled, submit, children }) {
  const [value, setValue] = useState('');
  return <form className="answer" onSubmit={async e => {
    e.preventDefault();
    if (await submit(value)) setValue('');
  }}>
    <label>{label}<input required maxLength={secret ? 256 : 60} inputMode={type} type={secret ? 'password' : 'text'} disabled={disabled}
      value={value} onChange={event => setValue(event.target.value)} autoComplete={secret ? 'current-password' : 'off'} /></label>
    <button className="primary" disabled={disabled}>{children}</button>
  </form>;
}

function HeartClues({ clues, hearts, busy, send }) {
  return <>
    {clues.map((clue, i) => <p className="notice" key={clue}><strong>Clue {i + 1}:</strong> {clue}</p>)}
    <button disabled={busy || hearts < 1 || clues.length >= 2} onClick={() => send('heart')}>Spend 1 heart for a clue</button>
  </>;
}

function Challenge({ data, now, busy, send }) {
  const { team, question } = data;
  const clues = question?.clues ?? data.puzzleClues;
  const heartClues = clues && <HeartClues clues={clues} hearts={team.hearts} busy={busy} send={send} />;
  if (team.approval) {
    const seconds = Math.max(0, Math.ceil((team.gateAfter - now) / 1000));
    return <>
      <h3>Coordinator check</h3>
      <p>All 12 case files are cleared. Call the coordinator over: they type their password here to open the final circuit. Your clock keeps running.</p>
      {seconds > 0 && <p className="notice error">Try again in {seconds}s</p>}
      <Entry label="Coordinator password" secret disabled={busy || seconds > 0} submit={value => send('coordinator', value)}>Unlock final circuit</Entry>
    </>;
  }
  if (team.stage === 1) return <>
    <p>Slide the tiles into numerical order, leaving the bottom-right slot empty. Only tiles next to the empty slot can move.</p>
    <div className="vault" aria-label="Sliding vault puzzle">{team.board.map((tile, i) => <button
      className={tile ? 'tile' : 'tile blank'} key={i} aria-label={tile ? `Tile ${tile}` : 'Empty slot'}
      disabled={busy || !slide(team.board, tile)} onClick={() => send('slide', tile)}>{tile || ' '}</button>)}</div>
    <div className="controls"><span>{team.moves} {team.moves === 1 ? 'move' : 'moves'}</span><button disabled={busy || !team.moves} onClick={() => send('reset-board')}>Reset board</button></div>
    {heartClues}
  </>;
  if (question) {
    const seconds = Math.max(0, Math.ceil((team.until - now) / 1000));
    return <>
      {tag(question.category, 'gold')}
      <p className="prompt">{question.prompt}</p>
      <details><summary>Reference passage</summary>
        <p>Submit the numerical answer only. The system repeatedly adds its digits until one digit remains and looks up that 1-based position. Space-separated tokens are single words; attached punctuation and internal apostrophes or hyphens do not split words.</p>
        <ol className="passage">{question.passage.map(word => <li key={word}>{word}</li>)}</ol>
      </details>
      {heartClues}
      {seconds > 0 && <p className="notice error">Lockout: {seconds}s remaining</p>}
      <Entry label="Numerical answer" type="numeric" disabled={busy || seconds > 0} submit={value => send('quiz', value)}>Submit answer</Entry>
    </>;
  }
  if (team.stage === 7) {
    const index = team.fragments.length;
    return <>
      <p>Recover a fragment from each office terminal. Combine the fragments in order, without spaces, at the central terminal.</p>
      <ol className="network-map">{networkNodes.map(({ room }, i) => <li key={room} className={i === index ? 'current' : ''}>
        <span>{room}</span><strong>{team.fragments[i] || (i === index ? 'ONLINE' : 'LOCKED')}</strong></li>)}</ol>
      <p className="prompt">{networkNodes[index]?.clue || 'All fragments recovered. Enter the combined key.'}</p>
      {heartClues}
      <Entry key={index} label={index < networkNodes.length ? 'Terminal code' : 'Combined access key'} disabled={busy}
        submit={value => send(index < networkNodes.length ? 'node' : 'network', value)}>Verify key</Entry>
    </>;
  }
  if (team.stage === 13) return <>
    {heartClues}
    <Circuit rows={data.circuit} busy={busy} send={send} />
  </>;
  return <Sentence team={team} anchorSlots={data.anchors} busy={busy} send={send} />;
}

function Circuit({ rows, busy, send }) {
  const [gates, setGates] = useState(Array(8).fill(''));
  const diagnostics = evaluateCircuit(gates, circuitInputs);
  function place(i, value) {
    if (!busy && gateOptions[i].includes(value)) setGates(previous => previous.map((gate, index) => i === index ? value : gate));
  }
  return <>
    <p>Use the supplied gates to energize all three final outputs. Every diagnostic row must match. Drag a gate from the tray, or use the keyboard-friendly selectors.</p>
    <div className="word-bank">{['AND', 'XOR', 'NAND', 'OR', 'NOR'].map(gate =>
      <span className="word" key={gate} draggable={!busy} onDragStart={event => event.dataTransfer.setData('text/plain', gate)}>{gate}</span>)}</div>
    <div className="circuit">{[[0, 1, 2], [3, 4], [5, 6, 7]].map((group, stage) =>
      <fieldset key={stage}><legend>Stage {stage + 1}</legend>{group.map(i => <label key={i} className="gate"
        onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); place(i, event.dataTransfer.getData('text/plain')); }}>
        {`G${i + 1} · ${wiring[i].join(', ')} → ${diagnostics[i] ?? '–'}`}
        <select disabled={busy} value={gates[i]} onChange={event => place(i, event.target.value)}>
          <option value="" disabled>Choose gate</option>{gateOptions[i].map(gate => <option key={gate}>{gate}</option>)}
        </select></label>)}</fieldset>)}</div>
    <details open><summary>Diagnostic targets</summary><div className="scroll">
      <table><thead><tr><th>A B C D</th>{wiring.map((_, i) => <th key={i}>G{i + 1}</th>)}</tr></thead>
      <tbody>{rows.map(({ input, output }) => {
        const live = evaluateCircuit(gates, input);
        return <tr key={input.join('')}><th>{input.join(' ')}</th>{output.map((bit, i) =>
          <td key={i} className={live[i] == null ? '' : live[i] === bit ? 'match' : 'miss'}
            aria-label={`Target ${bit}, current ${live[i] ?? 'not set'}`}>{bit}</td>)}</tr>;
      })}</tbody></table>
    </div></details>
    <button className="primary" disabled={busy || gates.some(gate => !gate)} onClick={() => send('circuit', gates)}>Test circuit</button>
  </>;
}

function Sentence({ team, anchorSlots, busy, send }) {
  const [slots, setSlots] = useState(() => Array.from({ length: 13 }, (_, i) => anchorSlots[i] || ''));
  const [selected, setSelected] = useState('');
  const pool = team.words.filter(word => !slots.includes(word));
  function place(index, word) {
    if (busy || team.flip || anchorSlots[index] || !team.words.includes(word) || Object.values(anchorSlots).includes(word)) return;
    setSlots(previous => previous.map((slot, i) => i === index ? word :
      slot === word ? previous[index] : slot));
    setSelected('');
  }
  return <>
    <p>Drag the words into their slots, or select a word and then select a slot. The three anchor words are fixed.</p>
    {team.flip && <p className="notice error">Coordinator verification required before retrying. <button disabled={busy || !team.hearts}
      onClick={() => send('heart')}>Spend 1 heart to skip the bottle flip</button></p>}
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
    <div className="section-title"><ColorBar /><p className="eyebrow">Coordinator only</p><h1>Round {data.round} console</h1>
      <div className="team-meta">{tag(`${data.leaderboard.length} of ${data.teams.length} desks clocked in`, 'gold')}<a href="/leaderboard">Open the leaderboard</a></div>
    </div>
    <Standings data={data} now={now} expanded />
    <section className="panel"><h2>Desk monitor</h2><div className="scroll">
      <table><thead><tr><th>Desk / set</th><th>Progress / clock</th><th>Hearts / wrong</th><th>Tab switches</th><th>Coordinator action</th></tr></thead>
        <tbody>{data.teams.map(t => {
          const completed = t.approval ? 12 : t.stage - 1;
          return <tr key={t.id}>
            <th>{t.teamName ?? '—'}<br /><small>{t.name}, {setLabel(t.set)}, {t.claimed ? 'laptop connected' : 'desk free'}</small></th>
            <td>{completed}/13 · <span className="clock">{t.startedAt === null ? 'not started' : timecode((t.cluesDoneAt ?? now) - t.startedAt)}</span>
              <br /><small>{t.approval ? 'Waiting for your password at their desk' : t.finishedAt ? 'Sentence solved' : t.cluesDoneAt ? 'Clock stopped · on sentence' : t.startedAt ? 'Clock running' : ''}</small></td>
            <td>{t.hearts} / {t.totalWrong}
              {t.until > now && <small className="block">Locked {Math.ceil((t.until - now) / 1000)}s</small>}
              {!!t.attempts.length && <details><summary>Attempts</summary><ul>{[...t.attempts].reverse().map((attempt, i) =>
                <li key={i}>#{attempt.stage} {attempt.kind}: {attempt.correct ? 'correct' : 'wrong'} · {new Date(attempt.at).toLocaleTimeString()}</li>)}</ul></details>}
            </td>
            <td>{t.hidden} {!!t.tabs.length && <details><summary>History</summary><ul>{[...t.tabs].reverse().map((at, i) =>
              <li key={i}>{new Date(at).toLocaleTimeString()}</li>)}</ul></details>}</td>
            <td className="actions">{t.flip && <button disabled={busy} onClick={() => send('clear-flip', null, t.id)}>Verify bottle flip</button>}
              {t.claimed && <button className="quiet" disabled={busy} onClick={() => send('release', null, t.id)}>Release desk</button>}
              {!t.flip && !t.claimed && '—'}</td>
          </tr>;
        })}</tbody>
      </table>
    </div></section>
  </>;
}
