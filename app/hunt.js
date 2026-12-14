'use client';

import { useEffect, useRef, useState } from 'react';
import { circuitInputs, evaluateCircuit, gateOptions, networkNodes, slide, wiring } from '../lib/puzzles.mjs';
import { ColorBar, Poster, Scene, sceneFor } from './design/geometry';

const stages = ['Office Vault', 'Case File 02', 'Case File 03', 'Case File 04', 'Case File 05', 'Case File 06',
  'Network Checkpoint', 'Case File 08', 'Case File 09', 'Case File 10', 'Case File 11',
  'Case File 12', 'Final Circuit'];
const num = n => String(n).padStart(2, '0');
const time = ms => `${Math.floor(ms / 60000)}m ${Math.floor(ms / 1000) % 60}s`;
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

  visibility.current = mode === 'team' && team && data.startedAt !== null && team.finishedAt === null ? team.stage : null;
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
      return res.ok;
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

  return <>
    <header className="top"><div className="wrap masthead">
      <a className="brand" href="/"><ColorBar /><span>The Sentence Hunt</span><span className="submark">SCRANTON OFFICE INTRANET</span></a>
      <nav aria-label="Main navigation">
        {data?.startedAt != null && <span className="rec" role="timer" aria-label="Event elapsed time"><i aria-hidden="true" />REC {timecode(now - data.startedAt)}</span>}
        <a aria-current={mode === 'team' ? 'page' : undefined} href="/">Team portal</a>
        <a aria-current={mode === 'leaderboard' ? 'page' : undefined} href="/leaderboard">Standings</a>
        <a aria-current={mode === 'admin' ? 'page' : undefined} href="/admin">Coordinator</a>
        {(team || data?.teams) && <button className="quiet" type="button" disabled={busy} onClick={() => send('logout')}>Sign out</button>}
      </nav>
    </div></header>
    <main className="wrap">
      {networkError && <p className="notice error" role="alert">{networkError}</p>}
      {message && <p className={`notice ${message.error ? 'error' : ''}`} role="status">{message.text}</p>}
      {!data && !networkError && <p className="notice" role="status">Connecting to the office intranet…</p>}
      {data && (mode === 'leaderboard' ? <>
        <div className="section-title"><ColorBar /><p className="eyebrow">EVENT OPERATIONS / LIVE FEED</p><h1>Hunt standings</h1>
          <Scene variant="boardroom" className="banner" /></div>
        <Standings data={data} expanded />
      </> : mode === 'admin' && data.teams ? <Admin data={data} now={now} busy={busy} send={send} />
        : mode === 'team' && team ? <Team data={data} now={now} busy={busy} send={send} />
        : mode === 'team' && data.teams ? <p className="notice">You’re signed in as coordinator. Sign out to use a team badge.</p>
        : mode === 'admin' && team ? <p className="notice">Sign out of your team before opening the coordinator console.</p>
        : <Login mode={mode} busy={busy} send={send} />)}
    </main>
    <footer className="footer"><div className="wrap">
      <dl className="credits">
        <div><dt>Created by</dt><dd>Golden Ticket Division</dd><dd>Scranton Office Intranet</dd></div>
        <div><dt>Starring</dt><dd>Every team on the floor</dd><dd>One coordinator</dd></div>
        <div><dt>Format</dt><dd>13 case files</dd><dd>3 hearts · 1 sentence</dd></div>
      </dl>
      <span className="timecode" aria-hidden="true">/13</span>
    </div></footer>
  </>;
}

function Login({ mode, busy, send }) {
  return <div className="entry">
    <section className="hero"><ColorBar /><p className="eyebrow">CONFIDENTIAL / SCRANTON EDITION</p>
      <h1>The Sentence<br /><em>Hunt.</em></h1>
      <p className="lede">The office vault is locked. Follow the case files, recover the missing words, and be first to claim the golden ticket.</p>
      <div className="ticket"><span>★ &nbsp; GOLDEN TICKET</span><span>ADMIT ONE TEAM / 013</span></div>
      <div className="stats"><span><strong>13</strong> challenges</span><span><strong>2</strong> case tracks</span><span><strong>3</strong> hearts</span></div>
      <Poster variant="floor" number="13" caption="Thirteen case files. Three hearts. One golden ticket." />
    </section>
    <section className="panel signin">
      <span className="eyebrow">{mode === 'admin' ? 'AUTHORIZED PERSONNEL' : 'TEAM ACCESS'}</span>
      <h2>{mode === 'admin' ? 'Coordinator sign-in' : 'Clock in'}</h2>
      <p>Use the credentials issued for this event.</p>
      <form onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        send('login', { account: mode === 'admin' ? 'admin' : fields.get('account'), password: fields.get('password') });
      }}>
        {mode !== 'admin' && <label>Team badge<input name="account" autoComplete="username" placeholder="TEAM01" required maxLength={16} /></label>}
        <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
        <button disabled={busy} className="primary">{busy ? 'Signing in…' : 'Enter the intranet →'}</button>
      </form>
    </section>
  </div>;
}

function Standings({ data, expanded = false }) {
  const winner = data.leaderboard.find(row => row.id === data.winner);
  return <section className="panel standings">
    <p className="eyebrow"><span className="live" /> LIVE / EVENT BOARD</p>
    <h2>{expanded ? 'Official leaderboard' : 'Standings'}</h2>
    {winner && <p className="notice"><strong>Golden ticket:</strong> {winner.name}</p>}
    <div className="scroll"><table><thead><tr><th>Team</th><th>Files</th><th>Hearts</th>{expanded && <th>Result</th>}</tr></thead>
      <tbody>{data.leaderboard.map(row => <tr key={row.id}><td>{row.name}</td><td>{row.completed}/13</td><td>{row.hearts}</td>
        {expanded && <td>{row.id === data.winner ? 'Winner' : row.finishedAt ? `Finished · ${time(row.finishedAt - data.startedAt)}` : 'In progress'}</td>}</tr>)}</tbody>
    </table></div>
  </section>;
}

function Team({ data, now, busy, send }) {
  const { team } = data;
  const completed = team.approval === 'final' ? 12 : team.stage - 1;
  const title = team.stage === 14 ? 'Reconstruct the sentence' : stages[team.stage - 1];
  return <>
    <div className="section-title">
      <p className="eyebrow">TEAM DOSSIER / {team.id} / SET {team.set}</p>
      <h1>{team.name}</h1>
      <div className="team-meta">{tag(`${completed} / 13 files cleared`, 'gold')}<span className="hearts" aria-label={`${team.hearts} of 3 hearts`}>{'♥'.repeat(team.hearts)}{'♡'.repeat(3 - team.hearts)}</span></div>
    </div>
    <ol className="stage-map" aria-label="Challenge progress">{stages.map((label, index) =>
      <li key={label} title={label} className={index < completed ? 'done' : index === completed ? 'current' : ''}>
        <span className="sr-only">{label}: {index < completed ? 'completed' : index === completed ? 'current' : 'locked'}</span>{num(index + 1)}
      </li>)}</ol>
    <div className="game-grid">
      <section className="panel file">
        <div className="file-head">
          <div><p className="eyebrow">{team.stage === 14 ? 'ENDGAME / GOLDEN TICKET' : <>CASE <span className="case-no">/{num(team.stage)}</span></>}</p>
            <h2>{title}</h2></div>
          <Scene variant={sceneFor(team.finishedAt ? 14 : team.stage)} className="stage-scene" />
        </div>
        {team.finishedAt ? <div className="finish"><strong>{data.winner === team.id ? 'Golden ticket won!' : 'Case closed!'}</strong>
          <p>Official elapsed time: {time(team.finishedAt - data.startedAt)}</p></div>
          : data.startedAt === null ? <p>The coordinator hasn’t opened the hunt. This page updates automatically.</p>
          : <Challenge key={`${team.stage}-${team.approval}`} data={data} now={now} busy={busy} send={send} />}
      </section>
      <aside className="rail">
        <section className="panel"><p className="eyebrow">RECOVERED EVIDENCE</p><h2>Word locker</h2>
          <div className="word-bank">{team.words.map(word => <span key={word} className="word">{word}</span>)}</div>
          {!team.words.length && <p className="muted">No words recovered yet.</p>}
        </section>
        <Standings data={data} />
      </aside>
    </div>
  </>;
}

function Entry({ label, type, disabled, submit, children }) {
  const [value, setValue] = useState('');
  return <form className="answer" onSubmit={async e => {
    e.preventDefault();
    if (await submit(value)) setValue('');
  }}>
    <label>{label}<input required maxLength={60} inputMode={type} disabled={disabled}
      value={value} onChange={event => setValue(event.target.value)} autoComplete="off" /></label>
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
  if (team.approval) return <>
    <h3>Awaiting coordinator verification</h3>
    <p>{team.approval === 'midpoint' ? 'Your network key passed. The coordinator will approve this checkpoint remotely.' :
      'All 12 files are cleared. The coordinator must approve your team and provide a six-digit PIN.'}</p>
    {team.pinReady && <Entry label="Team PIN" type="numeric" disabled={busy} submit={value => send('pin', value)}>Unlock finale</Entry>}
  </>;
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
    <div className="section-title"><ColorBar /><p className="eyebrow">EVENT OPERATIONS / RESTRICTED</p><h1>Coordinator console</h1>
      {data.startedAt === null ? <button className="primary" disabled={busy} onClick={() => send('start')}>Start the hunt</button> : tag('Event live', 'gold')}
    </div>
    <section className="panel"><h2>Team monitor</h2><div className="scroll">
      <table><thead><tr><th>Team / set</th><th>Progress / elapsed</th><th>Hearts / wrong</th><th>Visibility</th><th>Coordinator action</th></tr></thead>
        <tbody>{data.teams.map(t => {
          const completed = t.approval === 'final' ? 12 : t.stage - 1;
          return <tr key={t.id}>
            <th>{t.name}<br /><small>{t.id} · TEAM {t.number} · SET {t.set}</small></th>
            <td>{completed}/13 · {data.startedAt === null ? '—' : time(Math.max(0, (t.finishedAt ?? now) - data.startedAt))}
              <br /><small>Checkpoint: {t.midpoint ? 'verified' : 'not verified'}</small></td>
            <td>{t.hearts} / {t.totalWrong}
              {t.until > now && <small className="block">Locked {Math.ceil((t.until - now) / 1000)}s</small>}
              {!!t.attempts.length && <details><summary>Attempts</summary><ul>{[...t.attempts].reverse().map((attempt, i) =>
                <li key={i}>#{attempt.stage} {attempt.kind}: {attempt.correct ? 'correct' : 'wrong'} · {new Date(attempt.at).toLocaleTimeString()}</li>)}</ul></details>}
            </td>
            <td>{t.hidden} {!!t.tabs.length && <details><summary>History</summary><ul>{[...t.tabs].reverse().map((at, i) =>
              <li key={i}>{new Date(at).toLocaleTimeString()}</li>)}</ul></details>}</td>
            <td>{t.pin ? <><strong>PIN {t.pin}</strong><small className="block">Share privately with this team.</small></>
              : t.approval ? <button disabled={busy} onClick={() => send('approve', null, t.id)}>
                {t.approval === 'final' ? 'Approve final / generate PIN' : 'Approve network checkpoint'}</button>
              : t.flip ? <button disabled={busy} onClick={() => send('clear-flip', null, t.id)}>Verify bottle flip</button>
              : t.finishedAt ? 'Finished' : '—'}</td>
          </tr>;
        })}</tbody>
      </table>
    </div></section>
    <Standings data={data} expanded />
  </>;
}
