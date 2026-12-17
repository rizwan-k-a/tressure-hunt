import { randomInt } from 'node:crypto';
import { questions, quizStages, isCorrect } from './questions.mjs';
import { slide, drop, arrange, helpPairs, solved, shuffledBoard, evaluateCircuit, circuitInputs, gateOptions } from './puzzles.mjs';
import { roster } from './roster.mjs';

const finalSentence = "Sometimes I'll start a sentence and I don't even know where it's going.";
const anchorSlots = { 0: 'Sometimes', 6: 'I', 12: 'going.' };
const placement = ['XOR', 'AND', 'NAND', 'AND', 'AND', 'AND', 'OR', 'AND'];
// Test rows for the final circuit. Only the three bulbs (G6, G7, G8) are checked, so intermediate gates stay hidden.
const calibration = [circuitInputs, [1, 1, 1, 1], [1, 0, 1, 1], [1, 0, 0, 0], [1, 1, 1, 0]];
export const bulbGates = [5, 6, 7];
export const roundMinutes = 90;
// Challenge 7: both sets go to the entrance quadrangle, where the WiFi password has the numbers 39 or 84. Either way
// the digits add up to 12, the position of the key word in each set's passage. The key itself is checked against HUNT_GATE7_PASSWORD.
export const keyPlaces = { A: 'the entrance quadrangle', B: 'the entrance quadrangle' };
// The numbers in the WiFi password there (digit sum = the key word's position). Shown only in the coordinator's demo play.
export const keyWifi = [39, 84];
export const keyPosition = 12;
export const keyPassages = {
  A: 'Before the meeting starts, Michael says the same thing every week: I am the boss, so nobody leaves early. ' +
    'Dwight nods, Jim smiles at the camera, and Pam quietly checks the clock on the wall.',
  B: 'In the entrance quadrangle the fountain splashes and Andy sings, so I cover my ears and wait for Erin ' +
    'to bring the visitor log. Toby hides behind a pillar, and Kevin counts the snacks one by one.'
};
const roundMs = roundMinutes * 60000;
// After the 3 free hearts, the next 3 clues each wait 1 min, then every clue after that waits 2 min.
export const heartWait = used => used < 3 ? 60000 : 120000;
const puzzleClues = {
  1: [
    // Picture puzzle hearts don't give text: each one slides two pieces home (see helpPairs).
    ...helpPairs.map(([a, b]) => `Pieces ${a} and ${b} are now in place.`)
  ],
  7: [
    'The WiFi password gives a number, not the key itself. The key is one word of the passage on screen.',
    'The key is a one-letter word. It is also the 7th word of the final sentence.',
    'Add the numbers in the WiFi password, digit by digit. The total is the key’s position in the passage: count from the first word as 1.'
  ],
  // Each circuit clue gives one gate: the right gate and the ones that are not right, starting with the hardest.
  13: placementClues()
};
function placementClues() {
  return [2, 6, 7, 0, 1, 3, 4, 5].map(i => `G${i + 1} is ${placement[i]}, not ${gateOptions[i].filter(gate => gate !== placement[i]).join(' or ')}.`);
}
export const circuitTargets = calibration.map(input => ({ input, bulbs: bulbGates.map(i => evaluateCircuit(placement, input)[i]) }));

// Unlock order: 1 first. Then 2–6, in any order. When all of 2–6 are done, 7 opens. Solving 7 opens 8–12, in any
// order. When all of 8–12 are done, 13 (the circuit) opens; the sentence (14) follows 13.
export const tiers = [[1], [2, 3, 4, 5, 6], [7], [8, 9, 10, 11, 12], [13]];
export const unlocked = team => {
  const done = new Set(team.done);
  if (done.has(13)) return [14];
  for (const tier of tiers) {
    const open = tier.filter(n => !done.has(n));
    if (open.length) return open;
  }
  return [];
};
// Why a challenge is still shut, in the words a team sees.
export const lockedReason = n => n >= 2 && n <= 6 ? 'Finish the picture puzzle (01) first.' : n === 7 ? 'Finish case files 02 to 06 first.'
  : n >= 8 && n <= 12 ? 'Solve the key (07) first.' : n === 13 ? 'Finish case files 08 to 12 first.' : 'That challenge is not open.';

const freshTeam = ({ id, name, number }, board) => ({
  id, name, number, set: null, stage: 1, done: [], saved: {}, cluesTaken: {}, board, initialBoard: board,
  moves: 0, hearts: 3, waits: 0, clueAt: 0, wrong: 0, totalWrong: 0, until: 0, words: [], clues: 0,
  hidden: 0, tabs: [], attempts: [], approval: null, gateAfter: 0, flip: false, finishedAt: null,
  claimedBy: null, teamName: null, startedAt: null, cluesDoneAt: null, withdrawnAt: null, cancelledBy: null
});

// Games saved before the Dec 14 revision lack the newer team fields. Fill them in place.
export function upgradeGame(game) {
  // Desks added to the roster after the game was saved join it empty, each with its own puzzle shuffle.
  if (game.teams) {
    const boards = new Set(Object.values(game.teams).map(team => team.initialBoard?.join(',')));
    for (const account of roster) {
      if (game.teams[account.id]) { game.teams[account.id].number ??= account.number; continue; }
      let board;
      do { board = shuffledBoard(randomInt); } while (boards.has(board.join(',')));
      boards.add(board.join(','));
      game.teams[account.id] = freshTeam(account, board);
    }
  }
  for (const team of Object.values(game.teams ?? {})) {
    for (const [key, value] of Object.entries({ waits: 0, clueAt: 0, withdrawnAt: null, cancelledBy: null, cluesDoneAt: null,
      teamName: null, claimedBy: null, startedAt: null, gateAfter: 0, saved: {}, cluesTaken: {} })) if (team[key] === undefined) team[key] = value;
    // Before free order, play was linear: everything below the current stage was done.
    if (!Array.isArray(team.done)) team.done = Array.from({ length: Math.max(0, (team.approval ? 13 : team.stage) - 1) }, (_, i) => i + 1);
    if (team.approval) { team.approval = null; if (team.stage === 12) team.stage = 13; }
  }
  return game;
}

export function createGame(accounts = roster, now, newBoard = () => shuffledBoard(randomInt)) {
  const teams = {};
  const boards = new Set();
  for (const account of accounts) {
    let board;
    do { board = newBoard(); } while (boards.has(board.join(',')));
    boards.add(board.join(','));
    teams[account.id] = freshTeam(account, board);
  }
  return { createdAt: now, round: 1, teams };
}

export const deadline = team => team.startedAt === null ? null : team.startedAt + roundMs;
const timedOut = (team, now) => team.startedAt !== null && team.cluesDoneAt === null && team.withdrawnAt === null && now >= deadline(team);
// The clock runs from first clock-in until all 13 words are collected, the team withdraws, or 90 minutes pass.
export const stoppedAt = (team, now) => team.cluesDoneAt ?? team.withdrawnAt ?? (timedOut(team, now) ? deadline(team) : null);
export const elapsed = (team, now) => team.startedAt === null ? null : Math.min(stoppedAt(team, now) ?? now, deadline(team)) - team.startedAt;
const progress = team => team.finishedAt !== null ? 14 : team.done.length;
export const status = (team, now) => team.finishedAt !== null ? 'finished' : team.withdrawnAt !== null ? 'withdrawn'
  : team.cluesDoneAt !== null ? 'sentence' : timedOut(team, now) ? 'timeout' : 'running';

const cluesFor = team => team.stage === 1 || team.stage === 7 || team.stage === 13 ? puzzleClues[team.stage]
  : team.set ? questions[team.set][team.stage]?.clues ?? null : null;
// A timed clue (or bottle-flip skip) opens once its wait is over.
function settle(team, now) {
  if (!team.clueAt || now < team.clueAt) return team;
  team.clueAt = 0;
  if (team.stage === 14 && team.flip) team.flip = false;
  else if (cluesFor(team) && team.clues < cluesFor(team).length) {
    team.clues++;
    if (team.stage === 1) team.board = arrange(team.board, team.clues);
  }
  return team;
}

export function rankings(game, now) {
  return Object.values(game.teams).filter(team => team.startedAt !== null).map(team => ({
    id: team.id, name: team.name, teamName: team.teamName, progress: progress(team), completed: Math.min(13, progress(team)),
    elapsed: elapsed(team, now), running: stoppedAt(team, now) === null, finishedAt: team.finishedAt,
    status: status(team, now), hearts: team.hearts, totalWrong: team.totalWrong
  })).sort((a, b) => b.progress - a.progress || a.elapsed - b.elapsed ||
    a.totalWrong - b.totalWrong || a.id.localeCompare(b.id));
}

// Coordinator-only demo play: every challenge of a set with all its clues and the answer, for reference.
export function demoPlay(set) {
  return [
    { stage: 1, title: 'Picture puzzle', task: 'Drag pieces into the empty square to rebuild the Office cast picture. Each heart slides two pieces home: 1 and 2, then 3 and 4, then 5 and 6.', clues: puzzleClues[1],
      answer: 'Solved picture', word: anchorSlots[0] },
    ...[2, 3, 4, 5, 6].map(stage => sheet(set, stage)),
    { stage: 7, title: 'The key', task: `Go to ${keyPlaces[set]} and find the WiFi password. Its numbers lead to the key, one word of the passage.`,
      passage: keyPassages[set], clues: puzzleClues[7], answer: `WiFi password ${keyWifi.map(n => `${n} (${String(n).split('').join(' + ')})`).join(' or ')} = ${keyPosition} → word ${keyPosition} “${anchorSlots[6]}”`, word: anchorSlots[6] },
    ...[8, 9, 10, 11, 12].map(stage => sheet(set, stage)),
    { stage: 13, title: 'Final circuit', task: 'Choose G1 to G8 so the three bulbs match every test row.', clues: puzzleClues[13],
      answer: placement.map((gate, i) => `G${i + 1} ${gate}`).join(', '), word: anchorSlots[12], rows: circuitTargets },
    { stage: 14, title: 'Final sentence', task: 'Put the 13 words in order. Words 1, 7 and 13 are fixed.', clues: [],
      answer: finalSentence, word: null }
  ];
}
function sheet(set, stage) {
  const question = questions[set][stage];
  return { stage, title: `Case File ${String(stage).padStart(2, '0')}`, category: question.category, level: question.level,
    task: question.prompt, options: question.options ?? null, chart: question.chart ?? null, passage: question.passage,
    clues: question.clues, answer: question.clues.at(-1), word: question.reward };
}

// Clues opened per challenge: closed challenges from cluesTaken, open ones from their saved state,
// and the current one live.
export function cluesUsed(team) {
  const byStage = { ...team.cluesTaken };
  for (const [n, saved] of Object.entries(team.saved ?? {})) if (Number(n) !== team.stage && saved?.clues) byStage[n] = saved.clues;
  if (team.clues && !team.done.includes(team.stage)) byStage[team.stage] = team.clues;
  return byStage;
}

export function publicGame(game, actor, now) {
  const leaderboard = actor === 'admin' ? rankings(game, now) : [];
  const desks = Object.values(game.teams).map(({ id, name, number, claimedBy, teamName, set }) =>
    ({ id, name, number, claimed: claimedBy !== null, registered: teamName !== null, hasSet: teamName !== null && set !== null }))
    .sort((a, b) => (a.number ?? 99) - (b.number ?? 99));
  // The leaderboard is coordinator-only. Teams see only their own desk and clock.
  const common = { round: game.round ?? 1, now, desks, roundMinutes };
  if (!actor) return common;
  if (actor === 'admin') return { ...common, leaderboard, demo: { A: demoPlay('A'), B: demoPlay('B') },
    winner: leaderboard.find(row => row.finishedAt !== null)?.id ?? null, teams: Object.values(game.teams).map(team => {
    const { board, initialBoard, words, claimedBy, ...staffView } = settle(structuredClone(team), now);
    const clueLog = cluesUsed(team);
    return { ...staffView, clueLog, cluesUsed: Object.values(clueLog).reduce((sum, n) => sum + n, 0), claimed: claimedBy !== null, elapsed: elapsed(team, now), status: status(team, now), deadline: deadline(team) };
  }) };
  if (!game.teams[actor]) return common;
  const team = settle(structuredClone(game.teams[actor]), now);
  const { attempts, tabs, initialBoard, words, claimedBy, ...visible } = team;
  const active = team.startedAt !== null && status(team, now) === 'running';
  const question = active && team.set ? questions[team.set][team.stage] : null;
  return {
    ...common, team: { ...visible, answered: team.done.length,
      positions: Object.fromEntries([1, 7, 13].map(n => [n, team.done.includes(n) ? anchorSlots[n - 1] : null])),
      // Only the anchor words (positions 1, 7, 13) are shown during play; all 13 appear for the final sentence.
      words: team.cluesDoneAt !== null ? [...words].sort() : words.filter(word => Object.values(anchorSlots).includes(word)), unlocked: unlocked(team), elapsed: elapsed(team, now), stoppedAt: stoppedAt(team, now),
      deadline: deadline(team), status: status(team, now), nextWait: heartWait(team.waits) },
    question: question ? { category: question.category, level: question.level, prompt: question.prompt,
      type: question.type ?? (question.options ? 'choice' : 'text'), options: question.options ?? null, chart: question.chart ?? null, passage: question.passage ?? null, clues: question.clues.slice(0, team.clues) } : null,
    puzzleClues: active && puzzleClues[team.stage] ? puzzleClues[team.stage].slice(0, team.clues) : null,
    clueTotal: active ? cluesFor(team)?.length ?? 0 : 0,
    key: active && team.stage === 7 && team.set ? { place: keyPlaces[team.set], passage: keyPassages[team.set] } : null,
    circuit: team.stage === 13 ? circuitTargets : null,
    anchors: team.stage === 14 ? anchorSlots : null
  };
}

export function play(game, actor, command, now, { verifyCoordinator = () => false, newBoard = () => shuffledBoard(randomInt) } = {}) {
  const { action, value, stage } = command;
  const reject = (message, status = 400) => ({ status, message, changed: false });
  const accept = (message, status = 200) => ({ status, message, changed: true });
  const team = game.teams[actor === 'admin' ? command.teamId : actor];
  if (!team) return reject('Team not found.', 404);
  settle(team, now);
  if (actor === 'admin') {
    if (action === 'release') {
      if (team.claimedBy === null) return reject('That desk is already free.', 409);
      team.claimedBy = null;
      return accept(`${team.name}'s desk is free. The team can clock in again.`);
    }
    if (action === 'cancel') {
      if (team.startedAt === null || status(team, now) !== 'running') return reject('That desk has nothing running.', 409);
      team.withdrawnAt = now;
      team.cancelledBy = 'coordinator';
      team.claimedBy = null;
      return accept(`${team.teamName ?? team.name} is cancelled. Their clock stopped and the desk is free.`);
    }
    if (action === 'reset') {
      if (team.startedAt !== null && status(team, now) === 'running') return reject('Cancel the running team first.', 409);
      game.teams[team.id] = freshTeam(team, newBoard());
      return accept(`${team.name}'s desk is reset and ready for a new team.`);
    }
    // Delete erases one team's data (name, clock, answers, attempts) and frees the desk, even mid-game.
    if (action === 'delete') {
      if (team.startedAt === null && team.teamName === null) return reject('That desk has no team data.', 409);
      const removed = team.teamName ?? team.name;
      game.teams[team.id] = freshTeam(team, newBoard());
      return accept(`Deleted ${removed}. ${team.name}'s desk is empty and off the leaderboard.`);
    }
    // Teams pick their set at clock-in; the coordinator can still fix a wrong pick before any sheet answer.
    if (action === 'set-sheet') {
      if (value !== 'A' && value !== 'B') return reject('Choose Question Set 1 or Question Set 2.');
      if (team.done.some(n => n >= 2 && n <= 12 && n !== 7)) return reject('This team has already answered from its sheet.', 409);
      team.set = value;
      return accept(`${team.teamName ?? team.name} plays ${value === 'A' ? 'Question Set 1' : 'Question Set 2'}.`);
    }
    if (action === 'clear-flip' && team.flip) {
      team.flip = false;
      return accept('Resubmission authorized.');
    }
    return reject('No matching approval is pending.', 409);
  }
  if (action === 'clock-in') {
    if (typeof value !== 'string' || !value) return reject('Missing desk claim.');
    if (team.claimedBy !== null && team.claimedBy !== value) return reject('This desk is taken. Ask the coordinator.', 409);
    if (team.claimedBy === value) return reject(`Welcome back, ${team.teamName ?? team.name}.`, 200);
    if (team.cancelledBy) return reject('The coordinator closed this desk. Ask them to reset it.', 409);
    const teamName = typeof command.teamName === 'string' ? command.teamName.trim().replace(/\s+/g, ' ') : '';
    if (team.teamName === null && (teamName.length < 2 || teamName.length > 40)) return reject('Enter your team name (2 to 40 characters).');
    // A new team always picks its question set at clock-in (the venue tells them which); nothing is preset.
    // A team that rejoins its desk keeps the set it chose and is not asked again.
    const fresh = team.teamName === null;
    if (fresh && command.set !== 'A' && command.set !== 'B') return reject('Choose Question Set 1 or Question Set 2.');
    team.teamName ??= teamName;
    if (fresh) team.set = command.set;
    team.claimedBy = value;
    team.startedAt ??= now;
    return accept(`Clocked in: ${team.teamName} at ${team.name}'s desk.`);
  }
  if (action === 'release') {
    if (team.claimedBy === null) return reject('That desk is already free.', 409);
    team.claimedBy = null;
    return accept('Signed out. Your clock keeps running.');
  }
  if (team.startedAt === null) return reject('Clock in first.', 409);
  if (team.finishedAt !== null) return reject('This team has already finished.', 409);
  if (team.withdrawnAt !== null) return reject(team.cancelledBy ? 'The coordinator stopped this desk.' : 'Your team has withdrawn.', 409);
  if (action === 'withdraw') {
    if (team.cluesDoneAt === null && timedOut(team, now)) return reject('Time is up already.', 409);
    team.withdrawnAt = now;
    return accept('You have withdrawn. Your clock is stopped.');
  }
  if (team.cluesDoneAt === null && timedOut(team, now)) return reject(`Time is up. The ${roundMinutes} minutes are over.`, 409);
  // Each challenge keeps its own clues and lockout while the team switches between challenges.
  const keep = () => { team.saved[team.stage] = { clues: team.clues, wrong: team.wrong, until: team.until, clueAt: team.clueAt }; };
  const open = n => {
    team.stage = n;
    ({ clues: team.clues, wrong: team.wrong, until: team.until, clueAt: team.clueAt } = team.saved[n] ?? { clues: 0, wrong: 0, until: 0, clueAt: 0 });
    delete team.saved[n];
  };
  const advance = word => {
    team.words.push(word);
    team.done.push(team.stage);
    if (team.clues) team.cluesTaken[team.stage] = team.clues;
    delete team.saved[team.stage];
    const next = unlocked(team);
    open(next.find(n => n > team.stage) ?? next[0]);
  };
  // A timed help can finish the picture on its own; close the challenge on the next action.
  if (team.stage === 1 && !team.done.includes(1) && team.board.every((tile, i) => tile === solved[i])) advance(anchorSlots[0]);
  if (action === 'open') {
    const n = Number(value);
    if (!unlocked(team).includes(n)) return reject(team.done.includes(n) ? 'That challenge is done.' : lockedReason(n), 409);
    if (n === team.stage) return reject('', 200);
    keep();
    open(n);
    return accept('');
  }
  if (stage !== team.stage) return reject('Your challenge has changed. Refresh and try again.', 409);
  const attempt = (correct, kind) => {
    team.attempts.push({ stage, at: now, correct, kind });
    if (!correct) team.totalWrong++;
  };
  if (action === 'hidden') {
    team.hidden++;
    team.tabs.push(now);
    return accept('Visibility change recorded.');
  }
  // Challenge 7: the team types the key found through the WiFi password at the entrance quadrangle.
  if (stage === 7 && action === 'wifi') {
    if (now < team.until) return reject('The lockout is still active.', 429);
    if (typeof value !== 'string' || !value.trim() || value.length > 256) return reject('Enter the key.');
    const correct = verifyCoordinator(value, 'seven');
    attempt(correct, 'wifi');
    if (!correct) {
      const seconds = Math.min(++team.wrong, 4) * 30;
      team.until = now + seconds * 1000;
      return accept(`That isn’t the key. Try again in ${seconds} seconds.`, 400);
    }
    advance(anchorSlots[6]);
    return accept('Key accepted. Word 7 is yours, and case files 08 to 12 are open.');
  }
  if (action === 'heart') {
    if (team.clueAt) return reject('A clue is already on its way.', 409);
    const skipFlip = stage === 14 && team.flip;
    const clues = cluesFor(team);
    if (!skipFlip && (!clues || team.clues >= clues.length)) return reject('No more clues for this challenge.', 409);
    if (team.hearts > 0) {
      team.hearts--;
      if (skipFlip) team.flip = false; else team.clues++;
      if (stage === 1) {
        team.board = arrange(team.board, team.clues);
        if (team.board.every((tile, i) => tile === solved[i])) { advance(anchorSlots[0]); return accept('Picture complete. Word 1 is yours.'); }
        return accept(`Heart spent. Pieces ${helpPairs[team.clues - 1].join(' and ')} slid into place.`);
      }
      return accept(skipFlip ? 'Heart spent. You can try the sentence again.' : 'Clue unlocked.');
    }
    const wait = heartWait(team.waits);
    team.waits++;
    team.clueAt = now + wait;
    return accept(`Out of hearts. Your ${skipFlip ? 'retry' : 'clue'} opens in ${wait / 1000} seconds.`);
  }
  if (stage === 1 && action === 'reset-board' && team.moves > 0) {
    // Pieces already placed by hearts stay placed.
    team.board = arrange(team.initialBoard, team.clues);
    team.moves = 0;
    return accept('Board reset.');
  }
  if (stage === 1 && (action === 'slide' || action === 'swap')) {
    // A piece moves only into the empty square: dropped there from anywhere ('swap'), or slid from next to it.
    const next = action === 'swap' ? (Array.isArray(value) ? drop(team.board, value[0], value[1]) : null) : slide(team.board, value);
    if (!next) return reject(action === 'swap' ? 'Drop the piece on the empty square.' : 'Only a tile next to the empty space can move.');
    team.board = next;
    team.moves++;
    if (next.every((tile, i) => tile === solved[i])) advance(anchorSlots[0]);
    return accept(team.done.includes(1) ? 'Picture complete. Word 1 is yours.' : '');
  }
  if (quizStages.includes(stage) && action === 'quiz' && !team.set) {
    return reject('Your question set isn’t chosen yet. Ask the coordinator.', 409);
  }
  const question = team.set ? questions[team.set][stage] : null;
  if (question && action === 'quiz') {
    if (now < team.until) return reject('The lockout is still active.', 429);
    if (typeof value !== 'string' || !value.trim() || value.length > 60) return reject('Enter your answer.');
    const correct = isCorrect(question, value);
    attempt(correct, 'quiz');
    if (correct) {
      advance(question.reward);
      return accept('Correct. Answered.');
    }
    const seconds = Math.min(++team.wrong, 4) * 30;
    team.until = now + seconds * 1000;
    // From the third miss on, each wrong answer also opens the next clue.
    team.clues = Math.min(question.clues.length, Math.max(team.clues, team.wrong - 2));
    return accept(`Not quite. Try again in ${seconds} seconds.`, 400);
  }
  if (stage === 13 && action === 'circuit') {
    if (!Array.isArray(value) || value.length !== 8 || value.some(gate => typeof gate !== 'string')) {
      return reject('Place all eight gate tiles.');
    }
    if (now < team.until) return reject('The lockout is still active.', 429);
    const correct = circuitTargets.every(({ input, bulbs }) =>
      bulbGates.every((gate, i) => evaluateCircuit(value, input)[gate] === bulbs[i]));
    attempt(correct, 'circuit');
    if (!correct) {
      // A failed test locks the board like a wrong answer: 30 s, rising to 2 min.
      const seconds = Math.min(++team.wrong, 4) * 30;
      team.until = now + seconds * 1000;
      return accept(`Not every bulb row matched. Test again in ${seconds} seconds.`, 400);
    }
    advance(anchorSlots[12]);
    team.cluesDoneAt = now;
    return accept('All bulbs lit. Your clock has stopped. Put the sentence in order.');
  }
  if (stage === 14 && action === 'sentence' && !team.flip) {
    if (!Array.isArray(value) || value.length !== 13 || value.some(word => typeof word !== 'string') ||
      Object.entries(anchorSlots).some(([position, word]) => value[position] !== word) ||
      [...value].sort().join('\n') !== [...team.words].sort().join('\n')) {
      return reject('Keep the anchors fixed and place each collected word exactly once.');
    }
    const correct = value.join(' ') === finalSentence;
    attempt(correct, 'sentence');
    if (!correct) {
      team.flip = true;
      return accept('Wrong order. Do a bottle flip for the coordinator, or spend a heart to try again.', 400);
    }
    team.finishedAt = now;
    return accept('Sentence verified. Your time is recorded.');
  }
  return reject('That action is not available now.', 409);
}
