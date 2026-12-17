import test from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { createGame, play, publicGame, keyPassages, keyWifi, keyPosition, circuitTargets, bulbGates, rankings, elapsed, upgradeGame, demoPlay } from '../lib/game.mjs';
import { roster } from '../lib/roster.mjs';
import { questions, quizStages, isCorrect } from '../lib/questions.mjs';
import { evaluateCircuit, gateOptions, slide, solved, shuffledBoard, swap, drop } from '../lib/puzzles.mjs';

// Drops that solve a board: fill the gap with the piece that belongs there; at the bottom right, move any
// misplaced piece into the gap.
function solveDrops(board) {
  const drops = [];
  let b = [...board];
  while (b.join() !== solved.join()) {
    const gap = b.indexOf(0);
    const from = gap < 8 ? b.indexOf(gap + 1) : b.findIndex((tile, i) => tile && tile !== i + 1);
    drops.push([from, gap]);
    b = drop(b, from, gap);
  }
  return drops;
}

const accounts = [{ id: 'TEAM01', number: 1, name: 'Odd' }, { id: 'TEAM02', number: 2, name: 'Even' }];
const circuit = ['XOR', 'AND', 'NAND', 'AND', 'AND', 'AND', 'OR', 'AND'];
const sentence = "Sometimes I'll start a sentence and I don't even know where it's going.".split(' ');
const permutations = values => values.length ? values.flatMap((value, i) =>
  permutations(values.filter((_, j) => i !== j)).map(rest => [value, ...rest])) : [[]];

function solveBoard(start) {
  const queue = [[start, []]];
  const visited = new Set([start.join('')]);
  for (const [board, moves] of queue) {
    if (board.join('') === solved.join('')) return moves;
    for (const tile of board) {
      const next = slide(board, tile);
      if (!next || visited.has(next.join(''))) continue;
      visited.add(next.join(''));
      queue.push([next, [...moves, tile]]);
    }
  }
  throw new Error('Unsolvable board');
}

test('vault shuffles are permutations, unsolved and solvable; moves cannot wrap rows', () => {
  const boards = Array.from({ length: 60 }, () => shuffledBoard(randomInt));
  assert.ok(new Set(boards.map(board => board.join(''))).size > 55);
  for (const board of boards) {
    assert.deepEqual([...board].sort(), [...solved].sort());
    const tiles = board.filter(Boolean);
    const inversions = tiles.reduce((count, tile, i) => count + tiles.slice(i + 1).filter(other => other < tile).length, 0);
    assert.equal(inversions % 2, 0);
    assert.notDeepEqual(board, solved);
  }
  assert.equal(slide([1, 2, 0, 3, 4, 5, 6, 7, 8], 3), null);
});

test('the bulb test rows admit exactly one of 2,916 placements, and every gate clue matches it', () => {
  const combinations = gateOptions.reduce((list, options) => list.flatMap(gates => options.map(gate => [...gates, gate])), [[]]);
  assert.equal(combinations.length, 2916);
  const passing = combinations.filter(gates => circuitTargets.every(({ input, bulbs }) =>
    bulbGates.every((gate, i) => evaluateCircuit(gates, input)[gate] === bulbs[i])));
  assert.deepEqual(passing, [circuit], 'only one placement lights every row');
  for (const gates of passing) assert.deepEqual([gates[2], gates[6], gates[7]], ['NAND', 'OR', 'AND'], 'clues: G3 NAND, G7 OR, G8 AND');
  const game = createGame(accounts.slice(0, 1), 0);
  Object.assign(game.teams.TEAM01, { startedAt: 0, stage: 13, clues: 8 });
  const view = publicGame(game, 'TEAM01', 1);
  assert.equal(view.clueTotal, 8, 'one clue per gate');
  assert.equal(view.puzzleClues[0], 'G3 is NAND, not AND or XOR.');
  for (const clue of view.puzzleClues) {
    const [, n, gate, others] = clue.match(/^G(\d) is (\w+), not (.+)\.$/);
    assert.equal(gate, circuit[n - 1], clue);
    assert.deepEqual(others.split(' or ').sort(), gateOptions[n - 1].filter(option => option !== gate).sort(), clue);
  }
  assert.deepEqual(view.puzzleClues.map(clue => clue.slice(0, 2)).sort(), ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8'], 'one clue per gate');
  assert.deepEqual(evaluateCircuit(circuit), Array(8).fill(1));
  assert.ok(new Set(circuitTargets.map(row => row.bulbs.join(''))).size >= 3, 'rows light different bulbs');
});

test('two-team competition: free order 1-7, Wi-Fi unlocks 8-12, then the circuit, the sentence and ranking', () => {
  const game = createGame(accounts, 1000, () => shuffledBoard(randomInt));
  let now = 1234;
  function run(who, action, stage, value, teamId) {
    return play(game, who, { action, stage, value, teamId }, now++, { verifyCoordinator: (password, gate) => gate === 'seven' && password === 'test-wifi' });
  }
  assert.equal(run('TEAM01', 'slide', 1, 4).status, 409);
  const clockIn = (id, claim, teamName, set) => play(game, id, { action: 'clock-in', value: claim, teamName, set }, now++);
  assert.equal(clockIn('TEAM01', 'claim-1', 'Odd Squad').status, 400, 'a new team must pick its question set');
  assert.equal(clockIn('TEAM01', 'claim-1', 'Odd Squad', 'C').status, 400);
  assert.equal(game.teams.TEAM01.startedAt, null);
  assert.equal(clockIn('TEAM01', 'claim-1', 'Odd Squad', 'A').status, 200);
  assert.equal(clockIn('TEAM02', 'claim-2', 'Even Stevens', 'B').status, 200);
  assert.deepEqual([game.teams.TEAM01.set, game.teams.TEAM02.set], ['A', 'B'], 'teams choose their set at clock-in');
  assert.equal(play(game, 'TEAM01', { action: 'release' }, now++).status, 200);
  assert.equal(clockIn('TEAM01', 'claim-3', 'Odd Squad', 'B').status, 200);
  assert.equal(game.teams.TEAM01.set, 'A', 'the set cannot change after clock-in');
  assert.notEqual(run('TEAM01', 'set-sheet', null, 'B', 'TEAM01').status, 200, 'teams cannot switch sets');
  assert.equal(run('admin', 'set-sheet', null, 'C', 'TEAM01').status, 400);
  assert.equal(run('admin', 'set-sheet', null, 'B', 'TEAM01').status, 200, 'the coordinator can fix a wrong pick');
  assert.equal(run('admin', 'set-sheet', null, 'A', 'TEAM01').status, 200);
  assert.equal(publicGame(game, null, now).desks.find(desk => desk.id === 'TEAM01').hasSet, true);
  for (const id of ['TEAM02', 'TEAM01']) {
    const team = game.teams[id];
    function buyPuzzleClue(stage) {
      assert.deepEqual(publicGame(game, id, now).puzzleClues, []);
      const hearts = team.hearts;
      assert.equal(run(id, 'heart', stage).status, 200);
      assert.equal(team.hearts, hearts - 1);
      assert.equal(publicGame(game, id, now).puzzleClues.length, 1);
    }
    function answer(stage) {
      assert.equal(team.stage, stage);
      const question = questions[team.set][stage];
      const view = publicGame(game, id, now);
      assert.deepEqual(view.question.clues, []);
      assert.equal('answers' in view.question, false, 'answers never reach the browser');
      assert.equal('reward' in view.question, false);
      assert.equal(question.reward, questions.A[stage].reward);
      const result = run(id, 'quiz', stage, question.answers[0]);
      assert.equal(result.status, 200, `${team.set}/${stage}: ${result.message}`);
      assert.equal(result.message.includes(question.reward), false, 'quiz words stay hidden');
      assert.equal(publicGame(game, id, now).team.words.includes(question.reward), false);
    }
    assert.equal(run(id, 'open', team.stage, 8).status, 409, '8 to 12 stay shut until the Wi-Fi password');
    assert.equal(run(id, 'open', team.stage, 13).status, 409);
    // The picture puzzle comes first; nothing else opens until it is solved.
    assert.deepEqual(publicGame(game, id, now).team.unlocked, [1]);
    assert.equal(run(id, 'open', team.stage, 3).status, 409, 'case files wait for the picture puzzle');
    assert.equal(run(id, 'open', team.stage, 7).status, 409);
    if (team.set === 'B') buyPuzzleClue(1);
    // Slide pieces into the gap until the picture is whole (drags count only as the same slide).
    for (const move of solveDrops(team.board)) assert.equal(run(id, 'swap', 1, move).status, 200);
    assert.ok(team.done.includes(1));
    assert.ok(team.words.includes('Sometimes'));
    assert.deepEqual(publicGame(game, id, now).team.unlocked, [2, 3, 4, 5, 6]);
    assert.equal(run(id, 'open', team.stage, 1).status, 409, 'a finished challenge stays closed');
    assert.equal(run(id, 'open', team.stage, 7).status, 409, 'the key waits for 02 to 06');
    // 02 to 06 in any order: start at 3, then the rest.
    assert.equal(run(id, 'open', team.stage, 3).status, 200);
    answer(3);
    assert.equal(team.stage, 4, 'the next open challenge comes up after a correct answer');
    for (const stage of [2, 4, 5, 6]) {
      if (team.stage !== stage) assert.equal(run(id, 'open', team.stage, stage).status, 200);
      answer(stage);
    }
    assert.deepEqual(publicGame(game, id, now).team.unlocked, [7]);
    assert.equal(team.stage, 7);
    if (team.set === 'B') buyPuzzleClue(7);
    assert.equal(run(id, 'wifi', 7, 'wrong-password').status, 400);
    assert.equal(run(id, 'wifi', 7, 'test-wifi').status, 429, 'a wrong Wi-Fi password locks out like a quiz');
    now = team.until;
    assert.equal(run(id, 'wifi', 7, 'test-wifi').status, 200);
    assert.equal(team.words.at(-1), 'I');
    assert.deepEqual(publicGame(game, id, now).team.unlocked, [8, 9, 10, 11, 12]);
    assert.equal(run('admin', 'set-sheet', null, 'A', id).status, 409, 'the sheet locks once answered from');
    assert.equal(run(id, 'open', team.stage, 13).status, 409, 'the circuit waits for 08 to 12');
    assert.equal(run(id, 'open', team.stage, 11).status, 200);
    answer(11);
    assert.equal(team.stage, 12);
    for (const stage of [12, 8, 9, 10]) {
      if (team.stage !== stage) assert.equal(run(id, 'open', team.stage, stage).status, 200);
      answer(stage);
    }
    assert.equal(rankings(game, now).find(row => row.id === id).completed, 12);
    assert.equal(team.stage, 13, 'the circuit opens after all twelve');
    assert.deepEqual(publicGame(game, id, now).team.words.sort(), ['I', 'Sometimes'], 'only the anchor words show during play');
    assert.deepEqual(publicGame(game, id, now).team.positions, { 1: 'Sometimes', 7: 'I', 13: null });
    if (team.set === 'B') {
      buyPuzzleClue(13);
      assert.equal(team.hearts, 0);
      assert.equal(run(id, 'heart', 13).status, 200, 'out of hearts: the clue is timed instead');
      assert.equal(team.clueAt - (now - 1), 60000);
      assert.equal(publicGame(game, id, now).puzzleClues.length, 1);
    }
    assert.equal(run(id, 'circuit', 13, Array(8).fill('AND')).status, 400);
    assert.equal(run(id, 'circuit', 13, circuit).status, 429, 'a failed test locks the board');
    now = team.until;
    assert.equal(run(id, 'circuit', 13, circuit).status, 200);
    assert.equal(team.cluesDoneAt, now - 1);
    const frozen = elapsed(team, now);
    now += 60000;
    assert.equal(elapsed(team, now), frozen, 'the clock stops once all clues are done');
    assert.deepEqual([...team.words].sort(), [...sentence].sort());
    assert.deepEqual([...publicGame(game, id, now).team.words].sort(), [...sentence].sort(), 'all 13 words appear for the sentence');
    assert.deepEqual(publicGame(game, id, now).team.positions, { 1: 'Sometimes', 7: 'I', 13: 'going.' });
    const wrong = [...sentence];
    [wrong[1], wrong[2]] = [wrong[2], wrong[1]];
    assert.equal(run(id, 'sentence', 14, wrong).status, 400);
    assert.equal(run(id, 'sentence', 14, sentence).status, 409);
    if (team.set === 'A') assert.equal(run(id, 'heart', 14).status, 200);
    else assert.equal(run('admin', 'clear-flip', null, null, id).status, 200);
    assert.equal(run(id, 'sentence', 14, sentence).status, 200);
    assert.equal(run(id, 'sentence', 14, sentence).status, 409);
  }
  assert.equal(publicGame(game, 'admin', now).winner, 'TEAM02', 'shortest clock among finishers wins');
  const [one, two] = [game.teams.TEAM01, game.teams.TEAM02];
  one.cluesDoneAt = one.startedAt + elapsed(two, now);
  two.totalWrong = one.totalWrong + 1;
  assert.equal(rankings(game, now)[0].id, 'TEAM01', 'then fewer wrong answers');
});

test('server lockouts escalate, clues unlock progressively, and the next quiz resets', () => {
  const game = createGame(accounts.slice(0, 1), 0);
  const team = game.teams.TEAM01;
  team.startedAt = 1;
  team.stage = 2;
  team.done = [1];
  team.set = 'A';
  let now = 2000;
  const run = (action, value) => play(game, team.id, { action, stage: team.stage, value }, now);
  for (const [i, seconds] of [30, 60, 90, 120, 120].entries()) {
    assert.equal(run('quiz', '1').status, 400);
    assert.equal(team.until - now, seconds * 1000);
    assert.equal(team.clues, Math.min(2, Math.max(0, i - 1)));
    assert.equal(run('quiz', 'where').status, 429);
    now = team.until;
  }
  assert.equal(run('heart').changed, false);
  assert.equal(run('quiz', 'where').status, 200);
  assert.deepEqual([team.stage, team.wrong, team.until, team.clues], [3, 0, 0, 0]);
  assert.equal(run('heart').status, 200);
  assert.deepEqual([team.hearts, team.clues], [2, 1]);
  team.hearts = 0;
  assert.equal(run('quiz', '1').status, 400);
  assert.equal(team.clues, 1, 'a wrong answer alone does not open a clue until the third miss');
});

test('both sheets have 10 class-10 questions, 5 easy and 5 hard, each with a passage, two clues and a word answer', () => {
  for (const set of ['A', 'B']) {
    const sheet = quizStages.map(stage => questions[set][stage]);
    assert.equal(sheet.length, 10);
    assert.deepEqual(sheet.map(question => question.level), [...Array(5).fill('easy'), ...Array(5).fill('hard')]);
    for (const question of sheet) {
      assert.equal(question.clues.length, 2, 'case files keep two clues; only the main games have more');
      assert.ok(question.passage, `${set}: every question has a passage`);
      assert.equal(question.answers[0], question.reward, 'the passage word is the hidden sentence word');
      assert.ok(isCorrect(question, ` ${question.reward.toUpperCase().replace("'", '’')} `), 'case, spaces and curly apostrophes are ignored');
      assert.equal(isCorrect(question, 'definitely wrong'), false);
      const position = Number(question.clues[1].match(/the (\d+)(st|nd|rd|th) word/)[1]);
      const words = question.passage.replace(/’/g, "'").split(/\s+/).map(word => word.replace(/[.,]$/, ''));
      assert.equal(words[position - 1].toLowerCase(), question.reward.toLowerCase(), `${set}: word ${position} of “${question.passage}”`);
      if (question.options) {
        const right = question.options.filter(option => question.clues[1].includes(`number ${option.number}`) || question.clues[1].includes(option.text));
        assert.ok(question.options.every(option => Number.isInteger(option.number)), 'every option carries a number');
        assert.ok(right.length >= 1 || question.type === 'checkbox');
      }
    }
    const categories = sheet.map(question => question.category.split(' ')[0]);
    for (const kind of ['Technical', 'English', 'Commerce', 'Games']) assert.equal(categories.filter(c => c === kind).length, 2, `${set} ${kind}`);
    assert.deepEqual(sheet.filter(question => question.category === 'Technical English').map(question => question.type), ['select', 'checkbox']);
  }
  // Tick-all questions: the right options' numbers add up to the word position.
  assert.equal(questions.A[8].options[0].number + questions.A[8].options[2].number, 5);
  assert.equal(questions.B[8].options[0].number + questions.B[8].options[2].number, 4);
});

test('timed clues after the free hearts wait 1 min for the next three, then 2 min each', () => {
  const game = createGame(accounts.slice(0, 1), 0);
  const team = game.teams.TEAM01;
  team.startedAt = 1;
  team.set = 'A';
  let now = 1000;
  const heart = () => play(game, team.id, { action: 'heart', stage: team.stage }, now);
  const waits = [];
  for (let round = 0; round < 6; round++) {
    Object.assign(team, { stage: 2 + (round % 2) * 7, clues: 0, clueAt: 0 });
    if (round === 0) {
      for (let i = 0; i < 2; i++) assert.equal(heart().message, 'Clue unlocked.');
      team.clues = 0;
      assert.equal(heart().message, 'Clue unlocked.');
      assert.equal(team.hearts, 0);
      team.clues = 0;
    }
    assert.equal(heart().status, 200);
    waits.push(team.clueAt - now);
    assert.equal(heart().status, 409, 'one clue at a time');
    assert.deepEqual(publicGame(game, team.id, team.clueAt - 1).question.clues, []);
    now = team.clueAt;
    assert.equal(publicGame(game, team.id, now).question.clues.length, 1, 'the clue opens on time');
  }
  assert.deepEqual(waits, [60000, 60000, 60000, 120000, 120000, 120000], 'after the free hearts: three 1-minute clues, then 2 minutes each');
});

test('the round lasts 90 minutes; teams can withdraw; the coordinator can cancel and reset a desk', () => {
  const game = createGame(roster, 0);
  play(game, 'JIM', { action: 'clock-in', value: 'a', teamName: 'Pranksters', set: 'A' }, 0);
  assert.equal(publicGame(game, 'JIM', 60 * 60000).team.status, 'running');
  assert.equal(play(game, 'JIM', { action: 'slide', stage: 1, value: 8 }, 90 * 60000).status, 409);
  assert.equal(elapsed(game.teams.JIM, 200 * 60000), 90 * 60000, 'the clock caps at 90 minutes');
  assert.equal(rankings(game, 200 * 60000)[0].status, 'timeout');

  play(game, 'PAM', { action: 'clock-in', value: 'b', teamName: 'Art School', set: 'A' }, 1000);
  assert.equal(play(game, 'PAM', { action: 'withdraw' }, 61000).status, 200);
  assert.equal(elapsed(game.teams.PAM, 999999), 60000);
  assert.equal(play(game, 'PAM', { action: 'heart', stage: 1 }, 62000).status, 409);

  play(game, 'KEVIN', { action: 'clock-in', value: 'c', teamName: 'Chili', set: 'A' }, 0);
  assert.equal(play(game, 'admin', { action: 'reset', teamId: 'KEVIN' }, 10).status, 409, 'cancel before reset');
  assert.equal(play(game, 'admin', { action: 'cancel', teamId: 'KEVIN' }, 20).status, 200);
  assert.equal(game.teams.KEVIN.claimedBy, null);
  assert.equal(play(game, 'KEVIN', { action: 'clock-in', value: 'd', teamName: 'Again', set: 'A' }, 30).status, 409);
  assert.equal(play(game, 'admin', { action: 'reset', teamId: 'KEVIN' }, 40).status, 200);
  assert.equal(game.teams.KEVIN.startedAt, null);
  assert.equal(play(game, 'KEVIN', { action: 'clock-in', value: 'd', teamName: 'Again', set: 'A' }, 50).status, 200);
  assert.equal(game.teams.KEVIN.teamName, 'Again');
});

test('Round 1 roster has 36 fixed Office desks; the coordinator picks each question set', () => {
  assert.equal(roster.length, 36);
  assert.equal(new Set(roster.map(desk => desk.id)).size, 36);
  assert.deepEqual(roster.slice(0, 4).map(desk => desk.id), ['MICHAEL', 'DWIGHT', 'JIM', 'PAM']);
  const game = createGame(roster, 0);
  assert.ok(Object.values(game.teams).every(team => team.set === null));
  assert.deepEqual(publicGame(game, 'admin', 0).leaderboard, [], 'nobody is on the board before clocking in');
  assert.equal('leaderboard' in publicGame(game, null, 0), false, 'the leaderboard is coordinator-only');
  assert.equal(publicGame(game, null, 0).desks.length, 36);
});

test('desk claims: first laptop wins, sign-out or coordinator release frees it, clock never resets', () => {
  const game = createGame(roster, 0);
  const team = game.teams.PAM;
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-a' }, 90).status, 400, 'a team name is required');
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-a', teamName: 'x', set: 'A' }, 95).status, 400);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-a', teamName: '  Paper   Tigers ', set: 'A' }, 100).status, 200);
  assert.equal(team.teamName, 'Paper Tigers');
  assert.equal(team.startedAt, 100);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-b', teamName: 'Impostors', set: 'A' }, 110).status, 409);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-a' }, 115).changed, false);
  assert.equal(publicGame(game, null, 120).desks.find(desk => desk.id === 'PAM').claimed, true);
  assert.equal('claimedBy' in publicGame(game, 'PAM', 120).team, false, 'the claim token never reaches the browser');
  assert.equal(play(game, 'admin', { action: 'release', teamId: 'PAM' }, 130).status, 200);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-b' }, 140).status, 200);
  assert.equal(play(game, 'PAM', { action: 'release' }, 150).status, 200);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-c', teamName: 'Renamed', set: 'A' }, 160).status, 200);
  assert.equal(team.startedAt, 100, 'signing in again keeps the original start time');
  assert.equal(team.teamName, 'Paper Tigers', 'the registered team name stays');
  assert.equal(publicGame(game, 'admin', 200).leaderboard[0].teamName, 'Paper Tigers');
  assert.equal(publicGame(game, 'admin', 200).leaderboard[0].elapsed, 100);
  assert.equal('leaderboard' in publicGame(game, 'PAM', 200), false);
});

test('games saved before the revision are upgraded and keep playing', () => {
  const game = createGame(roster, 0);
  for (const team of Object.values(game.teams)) for (const key of ['waits', 'clueAt', 'withdrawnAt', 'cancelledBy']) delete team[key];
  upgradeGame(game);
  assert.equal(play(game, 'JIM', { action: 'clock-in', value: 'a', teamName: 'Old Save', set: 'A' }, 0).status, 200);
  assert.equal(publicGame(game, 'JIM', 10).team.status, 'running');
  // A linear save: Dwight is on case file 05, Pam waits at the old coordinator check after 12.
  Object.assign(game.teams.DWIGHT, { stage: 5, set: 'B', startedAt: 0 });
  Object.assign(game.teams.PAM, { stage: 12, set: 'A', startedAt: 0, approval: 'coordinator' });
  for (const id of ['DWIGHT', 'PAM']) delete game.teams[id].done;
  upgradeGame(game);
  assert.deepEqual(game.teams.DWIGHT.done, [1, 2, 3, 4]);
  assert.deepEqual([game.teams.PAM.stage, game.teams.PAM.done.length, game.teams.PAM.approval], [13, 12, null]);
});

test("switching challenges keeps each one's clues and lockout", () => {
  const game = createGame(accounts.slice(0, 1), 0);
  const team = game.teams.TEAM01;
  play(game, 'TEAM01', { action: 'clock-in', value: 'a', teamName: 'Odd Squad', set: 'A' }, 0);
  play(game, 'admin', { action: 'set-sheet', value: 'A', teamId: 'TEAM01' }, 0);
  const run = (action, value, now) => play(game, 'TEAM01', { action, stage: team.stage, value }, now);
  team.done = [1];
  run('open', 2, 10);
  assert.equal(run('quiz', 'zzz', 20).status, 400);
  assert.equal(run('heart', null, 30).status, 200);
  const lock = team.until;
  run('open', 4, 40);
  assert.deepEqual([team.stage, team.clues, team.until], [4, 0, 0]);
  run('open', 2, 50);
  assert.deepEqual([team.stage, team.clues, team.until], [2, 1, lock]);
});

test("the coordinator can delete one team's data, even mid-game, and it leaves the leaderboard", () => {
  const game = createGame(roster, 0);
  play(game, 'OSCAR', { action: 'clock-in', value: 'a', teamName: 'Accountants', set: 'A' }, 0);
  play(game, 'ANGELA', { action: 'clock-in', value: 'b', teamName: 'Cats', set: 'A' }, 0);
  assert.equal(rankings(game, 10).length, 2);
  assert.equal(play(game, 'admin', { action: 'delete', teamId: 'OSCAR' }, 20).status, 200);
  assert.deepEqual(rankings(game, 30).map(row => row.id), ['ANGELA']);
  assert.equal(game.teams.OSCAR.teamName, null);
  assert.equal(game.teams.OSCAR.claimedBy, null);
  assert.deepEqual(game.teams.OSCAR.attempts, []);
  assert.equal(play(game, 'admin', { action: 'delete', teamId: 'OSCAR' }, 40).status, 409, 'nothing left to delete');
  assert.equal(play(game, 'OSCAR', { action: 'clock-in', value: 'c', teamName: 'New Oscar', set: 'A' }, 50).status, 200);
});

test('challenge 7 sends both sets to the entrance quadrangle; WiFi password 39 or 84 both point at word 12', () => {
  for (const number of keyWifi) assert.equal(String(number).split('').reduce((sum, digit) => sum + Number(digit), 0), keyPosition);
  assert.equal(keyPosition, 12);
  for (const set of ['A', 'B']) {
    const words = keyPassages[set].split(/\s+/);
    assert.equal(words.filter(word => word === 'I').length, 1, 'the key word appears once');
    assert.equal(words[keyPosition - 1], 'I', `set ${set}`);
  }
  const game = createGame(accounts.slice(0, 1), 0);
  Object.assign(game.teams.TEAM01, { startedAt: 0, stage: 7, set: 'B' });
  assert.deepEqual(publicGame(game, 'TEAM01', 1).key, { place: 'the entrance quadrangle', passage: keyPassages.B });
  game.teams.TEAM01.set = 'A';
  assert.equal(publicGame(game, 'TEAM01', 1).key.place, 'the entrance quadrangle');
  game.teams.TEAM01.stage = 2;
  assert.equal(publicGame(game, 'TEAM01', 1).key, null);
});

test('the coordinator demo play covers both sets with every clue and answer; teams never get it', () => {
  const game = createGame(accounts.slice(0, 1), 0);
  Object.assign(game.teams.TEAM01, { startedAt: 0, set: 'A' });
  const { demo } = publicGame(game, 'admin', 1);
  for (const set of ['A', 'B']) {
    assert.deepEqual(demo[set].map(step => step.stage), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    for (const stage of quizStages) {
      const step = demo[set].find(item => item.stage === stage);
      assert.equal(step.word, questions[set][stage].reward);
      assert.deepEqual(step.clues, questions[set][stage].clues);
    }
    assert.match(demo[set][6].answer, /“I”/);
    assert.equal(demo[set][12].clues.length, 8);
  }
  assert.equal('demo' in publicGame(game, 'TEAM01', 1), false, 'teams never see the demo play');
  assert.equal('demo' in publicGame(game, null, 1), false);
});

test('picture puzzle: a piece can be dropped only on the empty square', () => {
  assert.deepEqual(drop([1, 2, 3, 4, 5, 6, 7, 0, 8], 8, 7), solved);
  assert.equal(drop(solved, 0, 6), null, 'two pieces never trade places');
  assert.equal(drop(solved, 8, 0), null, 'the empty square is not a piece');
  assert.deepEqual(swap([1, 2, 3, 4, 5, 6, 7, 0, 8], 7, 8), solved);
  const game = createGame(accounts.slice(0, 1), 0);
  const id = 'TEAM01';
  Object.assign(game.teams[id], { startedAt: 1, set: 'A', board: [8, 2, 3, 4, 5, 6, 7, 0, 1] });
  const move = value => play(game, id, { action: 'swap', stage: 1, value }, 10);
  assert.equal(move([0, 8]).status, 400, 'dropping on a filled square does nothing');
  assert.deepEqual(game.teams[id].board, [8, 2, 3, 4, 5, 6, 7, 0, 1]);
  assert.equal(move([0, 7]).status, 200, 'any piece can go to the empty square, near or far');
  assert.equal(move([8, 0]).status, 200);
  assert.ok(game.teams[id].done.includes(1));
  assert.ok(game.teams[id].words.includes('Sometimes'));
});

test('two clues per challenge; the puzzle has three placing hearts; the circuit has eight, one per gate', () => {
  for (const set of ['A', 'B']) {
    const steps = demoPlay(set).filter(step => step.stage <= 13);
    for (const step of steps) assert.equal(step.clues.length, step.stage === 13 ? 8 : step.stage === 1 || step.stage === 7 ? 3 : 2, `${set} challenge ${step.stage}`);
    const circuit = steps.find(step => step.stage === 13);
    assert.equal(new Set(circuit.clues.map(clue => clue.match(/^G(\d)/)[1])).size, 8, 'one clue per gate');
  }
});

test('picture puzzle hearts slide pieces home two at a time and survive a board reset', () => {
  const game = createGame(accounts.slice(0, 1), 0);
  const team = game.teams.TEAM01;
  play(game, 'TEAM01', { action: 'clock-in', value: 'a', teamName: 'Odd Squad', set: 'A' }, 0);
  team.board = [2, 1, 4, 3, 6, 5, 8, 7, 0];
  team.initialBoard = team.board;
  const run = (action, value, now = 10) => play(game, 'TEAM01', { action, stage: 1, value }, now);
  assert.equal(run('heart').status, 200);
  assert.deepEqual(team.board.slice(0, 2), [1, 2]);
  assert.equal(run('swap', [2, 0]).status, 400, 'no drop onto a filled square');
  assert.equal(run('swap', [2, team.board.indexOf(0)]).status, 200);
  assert.equal(run('reset-board').status, 200);
  assert.deepEqual(team.board.slice(0, 2), [1, 2], 'placed pieces stay after a reset');
  run('heart');
  run('heart');
  assert.deepEqual(team.board.slice(0, 6), [1, 2, 3, 4, 5, 6]);
  assert.equal(team.hearts, 0);
  assert.equal(run('heart').status, 409, 'three helps only');
  assert.equal(team.done.includes(1), false);
  for (const move of solveDrops(team.board)) assert.equal(run('swap', move).status, 200);
  assert.ok(team.done.includes(1));
});

test('a new team always chooses its set; a rejoining team keeps it', () => {
  const game = createGame(accounts.slice(0, 1), 0);
  const team = game.teams.TEAM01;
  team.set = 'B'; // left over from a preset: a new team must still choose
  assert.equal(publicGame(game, null, 0).desks[0].hasSet, false);
  assert.equal(play(game, 'TEAM01', { action: 'clock-in', value: 'a', teamName: 'Odd Squad' }, 0).status, 400, 'no set chosen');
  assert.equal(play(game, 'TEAM01', { action: 'clock-in', value: 'a', teamName: 'Odd Squad', set: 'A' }, 0).status, 200);
  assert.equal(team.set, 'A');
  play(game, 'TEAM01', { action: 'release' }, 10);
  assert.equal(play(game, 'TEAM01', { action: 'clock-in', value: 'b' }, 20).status, 200, 'rejoin is not asked for a set');
  assert.equal(team.set, 'A');
});

test('a game saved with 16 desks gains the new desks without touching the old ones', () => {
  const game = createGame(roster.slice(0, 16), 0);
  game.teams.JIM.teamName = 'Kept';
  upgradeGame(game);
  assert.equal(Object.keys(game.teams).length, 36);
  assert.equal(game.teams.JIM.teamName, 'Kept');
  assert.equal(game.teams.BOB.teamName, null);
  assert.equal(new Set(Object.values(game.teams).map(team => team.initialBoard.join(','))).size, 36, 'every desk has its own shuffle');
});

test('the desk monitor counts every clue a team opens, across challenges', () => {
  const game = createGame(accounts.slice(0, 1), 0);
  const team = game.teams.TEAM01;
  Object.assign(team, { startedAt: 1, set: 'A', stage: 2, unlocked: undefined, done: [1] });
  const heart = () => play(game, team.id, { action: 'heart', stage: team.stage }, 1000);
  const staff = () => publicGame(game, 'admin', 2000).teams[0];
  assert.equal(heart().status, 200);
  assert.equal(heart().status, 200);
  assert.deepEqual(staff().clueLog, { 2: 2 });
  assert.equal(play(game, team.id, { action: 'open', value: 3 }, 1500).status, 200);
  assert.equal(heart().status, 200);
  assert.deepEqual(staff().clueLog, { 2: 2, 3: 1 }, 'switching keeps the earlier challenge in the count');
  team.cluesTaken[4] = 3;
  assert.equal(staff().cluesUsed, 6, 'closed challenges stay counted');
});

test('the clock-in list shows every desk in number order', () => {
  const game = createGame(roster, 0);
  const desks = publicGame(game, null, 0).desks;
  assert.equal(desks.length, 36);
  assert.deepEqual(desks.map(desk => desk.number), Array.from({ length: 36 }, (_, i) => i + 1));
  assert.equal(desks[3].name, 'Pam');
});
