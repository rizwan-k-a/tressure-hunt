import { randomInt } from 'node:crypto';
import { questions, digitalRoot } from './questions.mjs';
import { slide, solved, shuffledBoard, evaluateCircuit, circuitInputs } from './puzzles.mjs';
import { roster } from './roster.mjs';

const finalSentence = "Sometimes I'll start a sentence and I don't even know where it's going.";
const anchorSlots = { 0: 'Sometimes', 6: 'I', 12: 'going.' };
const nodeAnswers = ['GOLD', '42', 'TICKET'];
const placement = ['XOR', 'AND', 'NAND', 'AND', 'AND', 'AND', 'OR', 'AND'];
const calibration = [circuitInputs, [0, 1, 1, 1], [1, 1, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0]];
const puzzleClues = {
  1: [
    'Work on the top row first, then move the empty space around below it.',
    'Once the top row is in place, arrange the first column by treating tiles 4 and 7 as a pair.'
  ],
  7: [
    'Reception uses decimal character codes; Accounting uses binary place values; Records uses an alphabet shift.',
    'At Accounting, add the place values marked with a 1. At Records, look up each preceding letter separately. Keep the recovered fragments in terminal order.'
  ],
  13: [
    'Start with G1 through G3: they use only the input switches, so you can test those gates independently.',
    'Use a diagnostic row with two 1 inputs to distinguish AND from XOR and NAND. Check a second row to separate the remaining options.'
  ]
};
export const circuitTargets = calibration.map(input => ({ input, output: evaluateCircuit(placement, input) }));

export function createGame(accounts = roster, now, newBoard = () => shuffledBoard(randomInt)) {
  const teams = {};
  const boards = new Set();
  for (const { id, name, number } of accounts) {
    let board;
    do { board = newBoard(); } while (boards.has(board.join(',')));
    boards.add(board.join(','));
    teams[id] = {
      id, name, number, set: number % 2 ? 'A' : 'B', stage: 1, board, initialBoard: board,
      moves: 0, hearts: 3, wrong: 0, totalWrong: 0, until: 0, words: [], clues: 0,
      hidden: 0, tabs: [], attempts: [], approval: null, gateAfter: 0,
      flip: false, finishedAt: null, fragments: [], claimedBy: null, teamName: null, startedAt: null, cluesDoneAt: null
    };
  }
  return { createdAt: now, round: 1, teams };
}

// Clock runs from first clock-in until all 13 words are collected (challenge 13 cleared).
export const elapsed = (team, now) => team.startedAt === null ? null : (team.cluesDoneAt ?? now) - team.startedAt;
const progress = team => team.finishedAt !== null ? 14 : team.approval ? 12 : team.stage - 1;

export function rankings(game, now) {
  return Object.values(game.teams).filter(team => team.startedAt !== null).map(team => ({
    id: team.id, name: team.name, teamName: team.teamName, progress: progress(team), completed: Math.min(13, progress(team)),
    elapsed: elapsed(team, now), running: team.cluesDoneAt === null, finishedAt: team.finishedAt,
    hearts: team.hearts, totalWrong: team.totalWrong
  })).sort((a, b) => b.progress - a.progress || a.elapsed - b.elapsed ||
    b.hearts - a.hearts || a.totalWrong - b.totalWrong || a.id.localeCompare(b.id));
}

export function publicGame(game, actor, now) {
  const leaderboard = actor === 'admin' ? rankings(game, now) : [];
  const desks = Object.values(game.teams).map(({ id, name, claimedBy, teamName }) =>
    ({ id, name, claimed: claimedBy !== null, registered: teamName !== null }));
  // The leaderboard is coordinator-only. Teams see only their own desk and clock.
  const common = { round: game.round ?? 1, now, desks };
  if (!actor) return common;
  if (actor === 'admin') return { ...common, leaderboard,
    winner: leaderboard.find(row => row.finishedAt !== null)?.id ?? null, teams: Object.values(game.teams).map(team => {
    const { board, initialBoard, words, fragments, claimedBy, ...staffView } = team;
    return { ...staffView, claimed: claimedBy !== null, elapsed: elapsed(team, now) };
  }) };
  const team = game.teams[actor];
  if (!team) return common;
  const { attempts, tabs, initialBoard, words, claimedBy, ...visible } = team;
  const active = !team.approval && team.startedAt !== null;
  const question = active ? questions[team.set][team.stage] : null;
  return {
    ...common, team: { ...visible, words: [...words].sort(), elapsed: elapsed(team, now) },
    question: question ? { category: question.category, prompt: question.prompt, passage: question.passage,
      clues: question.clues.slice(0, team.clues) } : null,
    puzzleClues: active && puzzleClues[team.stage] ? puzzleClues[team.stage].slice(0, team.clues) : null,
    circuit: team.stage === 13 ? circuitTargets : null,
    anchors: team.stage === 14 ? anchorSlots : null
  };
}

export function play(game, actor, command, now, { verifyCoordinator = () => false } = {}) {
  const { action, value, stage } = command;
  const reject = (message, status = 400) => ({ status, message, changed: false });
  const accept = (message, status = 200) => ({ status, message, changed: true });
  const team = game.teams[actor === 'admin' ? command.teamId : actor];
  if (!team) return reject('Team not found.', 404);
  if (actor === 'admin' && action === 'release') {
    if (team.claimedBy === null) return reject('That desk is already free.', 409);
    team.claimedBy = null;
    return accept(`${team.name}'s desk is free. The team can clock in again.`);
  }
  if (actor !== 'admin' && action === 'clock-in') {
    if (typeof value !== 'string' || !value) return reject('Missing desk claim.');
    if (team.claimedBy !== null && team.claimedBy !== value) return reject('This desk is taken. Ask the coordinator.', 409);
    if (team.claimedBy === value) return reject(`Welcome back, ${team.teamName ?? team.name}.`, 200);
    const teamName = typeof command.teamName === 'string' ? command.teamName.trim().replace(/\s+/g, ' ') : '';
    if (team.teamName === null && (teamName.length < 2 || teamName.length > 40)) return reject('Enter your team name (2 to 40 characters).');
    team.teamName ??= teamName;
    team.claimedBy = value;
    team.startedAt ??= now;
    return accept(`Clocked in: ${team.teamName} at ${team.name}'s desk.`);
  }
  if (actor !== 'admin' && action === 'release') {
    if (team.claimedBy === null) return reject('That desk is already free.', 409);
    team.claimedBy = null;
    return accept('Signed out. Your clock keeps running.');
  }
  if (team.startedAt === null) return reject('Clock in first.', 409);
  if (team.finishedAt !== null) return reject('This team has already finished.', 409);
  const advance = word => {
    team.words.push(word);
    team.stage++;
    team.wrong = 0;
    team.until = 0;
    team.clues = 0;
  };
  if (actor === 'admin') {
    if (action === 'clear-flip' && team.flip) {
      team.flip = false;
      return accept('Resubmission authorized.');
    }
    return reject('No matching approval is pending.', 409);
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
  if (action === 'coordinator' && team.approval === 'coordinator') {
    if (now < team.gateAfter) return reject('Wait a few seconds before trying again.', 429);
    if (typeof value !== 'string' || !value || value.length > 256) return reject('Ask the coordinator to enter their password.');
    if (!verifyCoordinator(value)) {
      team.gateAfter = now + 5000;
      team.attempts.push({ stage, at: now, correct: false, kind: 'coordinator' });
      return accept('That is not the coordinator password. Try again in five seconds.', 400);
    }
    team.attempts.push({ stage, at: now, correct: true, kind: 'coordinator' });
    team.approval = null;
    team.gateAfter = 0;
    team.stage = 13;
    return accept('Coordinator check passed. The final circuit is open.');
  }
  if (team.approval) return reject('Coordinator approval is pending.', 409);
  if (stage === 1 && action === 'reset-board' && team.moves > 0) {
    team.board = team.initialBoard;
    team.moves = 0;
    return accept('Board reset.');
  }
  if (stage === 1 && action === 'slide') {
    const next = slide(team.board, value);
    if (!next) return reject('Only a tile next to the empty space can move.');
    team.board = next;
    team.moves++;
    if (next.every((tile, i) => tile === solved[i])) advance(anchorSlots[0]);
    return accept(team.stage === 2 ? 'Vault open. First anchor collected.' : '');
  }
  const question = questions[team.set][stage];
  if (action === 'heart') {
    if (team.hearts === 0) return reject('No hearts remain.');
    if (stage === 14 && team.flip) {
      team.hearts--;
      team.flip = false;
      return accept('Heart spent. You can try the sentence again.');
    }
    const clues = question?.clues ?? puzzleClues[stage];
    if (!clues || team.clues >= clues.length) return reject('No additional clues are available.');
    team.hearts--;
    team.clues++;
    return accept('Clue unlocked.');
  }
  if (question && action === 'quiz') {
    if (now < team.until) return reject('The lockout is still active.', 429);
    if (typeof value !== 'string' || !/^(?:\d{1,15}|\d{1,3}(?:,\d{3}){1,4})$/.test(value.trim())) {
      return reject('Enter the numerical answer, without units.');
    }
    const correct = Number(value.trim().replaceAll(',', '')) === question.number;
    attempt(correct, 'quiz');
    if (correct) {
      const index = digitalRoot(question.number);
      const passageWord = question.passage[index - 1];
      const message = `Correct. Index ${index} → ${passageWord}. Collected: ${question.reward}`;
      if (stage === 12) {
        team.words.push(question.reward);
        team.approval = 'coordinator';
        team.wrong = 0;
        team.until = 0;
        team.clues = 0;
      } else advance(question.reward);
      return accept(message);
    }
    const seconds = Math.min(++team.wrong, 4) * 30;
    team.until = now + seconds * 1000;
    team.clues = Math.min(2, Math.max(team.clues, team.wrong - 2, team.hearts === 0 ? team.clues + 1 : 0));
    return accept(`Incorrect. Try again in ${seconds} seconds.`, 400);
  }
  if (stage === 7 && (action === 'node' || action === 'network')) {
    const index = team.fragments.length;
    if (typeof value !== 'string' || !value.trim() || value.length > 40) return reject('Enter a terminal code.');
    const terminal = index === nodeAnswers.length;
    if ((terminal ? 'network' : 'node') !== action) return reject('Complete the terminals in order.', 409);
    const answer = terminal ? nodeAnswers.join('') : nodeAnswers[index];
    const correct = answer === value.trim().toUpperCase();
    attempt(correct, action);
    if (!correct) return accept('That code didn’t open the terminal.', 400);
    if (!terminal) {
      team.fragments.push(answer);
      return accept('Fragment recovered.');
    }
    advance(anchorSlots[6]);
    return accept('Network checkpoint cleared. Second anchor collected.');
  }
  if (stage === 13 && action === 'circuit') {
    if (!Array.isArray(value) || value.length !== 8 || value.some(gate => typeof gate !== 'string')) {
      return reject('Place all eight gate tiles.');
    }
    const correct = circuitTargets.every(({ input, output }) =>
      evaluateCircuit(value, input).every((bit, i) => bit === output[i]));
    attempt(correct, 'circuit');
    if (!correct) return accept('The circuit did not pass all diagnostic rows.', 400);
    advance(anchorSlots[12]);
    team.cluesDoneAt = now;
    return accept('All bulbs lit. Your clock has stopped. Reconstruct the sentence.');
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
      return accept('Incorrect order. Complete a coordinator-verified bottle flip or spend a heart.', 400);
    }
    team.finishedAt = now;
    return accept('Sentence verified. Your finish time is recorded.');
  }
  return reject('That action is not available now.', 409);
}
