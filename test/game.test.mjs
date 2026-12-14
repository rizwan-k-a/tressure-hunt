import test from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { createGame, play, publicGame, circuitTargets, rankings, elapsed } from '../lib/game.mjs';
import { roster } from '../lib/roster.mjs';
import { questions, quizStages, digitalRoot } from '../lib/questions.mjs';
import { evaluateCircuit, gateOptions, slide, solved, shuffledBoard } from '../lib/puzzles.mjs';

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

test('office matching clues admit exactly one arrangement for each case', () => {
  const positions = Object.fromEntries;
  const indexed = tuple => positions(tuple.map((value, i) => [value, i]));
  const valid = (values, matches) => permutations(values).filter(tuple => matches(indexed(tuple)));
  const time = valid(['HR', 'Finance', 'Marketing', 'IT'], x =>
    x.HR === 3 && x.Finance < x.Marketing && x.Marketing + 1 === x.IT);
  assert.deepEqual(time, [['Finance', 'Marketing', 'IT', 'HR']]);
  const rooms = valid(['Alpha', 'Beta', 'Gamma', 'Delta'], x =>
    x.Alpha === time[0].indexOf('Marketing') && x.Beta === 0 && x.Delta + 1 === x.Gamma);
  assert.deepEqual(rooms, [['Beta', 'Alpha', 'Delta', 'Gamma']]);
  const people = valid(['Ren', 'Jules', 'Lee', 'Mo'], x => x.Mo === 3 && x.Jules + 1 === x.Lee && x.Ren < x.Jules);
  const carts = valid(['Blue', 'Red', 'Green', 'Silver'], x => x.Blue < x.Green &&
    x.Red + 1 === x.Silver && x.Green > x.Silver && Math.abs(x.Blue - x.Silver) !== 1);
  assert.deepEqual(people, [['Ren', 'Jules', 'Lee', 'Mo']]);
  assert.deepEqual(carts, [['Blue', 'Red', 'Silver', 'Green']]);
  const hours = valid(['mugs', 'paper', 'toner', 'badges'], x => x.badges === 3 && x.paper + 1 === x.toner && x.mugs < x.paper);
  const crates = valid(['Ash', 'Birch', 'Cedar', 'Elm'], x => x.Ash === 0 && x.Birch === hours[0].indexOf('paper') && x.Cedar > x.Elm);
  assert.deepEqual(hours, [['mugs', 'paper', 'toner', 'badges']]);
  assert.deepEqual(crates, [['Ash', 'Birch', 'Elm', 'Cedar']]);
  const files = ['Research', 'Finance', 'Marketing', 'Operations'];
  const destinations = permutations(files).filter(folders => {
    const x = positions(files.map((file, i) => [file, folders[i]]));
    return files.every(file => x[file] !== file) && x.Marketing !== 'Finance' && x.Marketing !== 'Research' &&
      x.Finance !== 'Marketing' && x[x.Research] === 'Research';
  });
  assert.deepEqual(destinations, [['Finance', 'Research', 'Operations', 'Marketing']]);
});

test('circuit diagnostics admit exactly one legal placement (out of 2,916)', () => {
  const combinations = gateOptions.reduce((list, options) => list.flatMap(gates => options.map(gate => [...gates, gate])), [[]]);
  assert.equal(combinations.length, 2916);
  assert.deepEqual(combinations.filter(gates => circuitTargets.every(({ input, output }) =>
    evaluateCircuit(gates, input).every((bit, i) => bit === output[i]))), [circuit]);
  assert.deepEqual(evaluateCircuit(circuit), Array(8).fill(1));
});

test('two-team competition verifies all 20 numeric solutions, passages, the coordinator gate and ranking', () => {
  const answers = {
    A: [parseInt('101101', 2), 23, (150 + 250) / (150 / 15), 45,
      2 * 4 + 3 * 5 + 4 * 6 + 4 + Math.max(0, 2 - 6 + 4 - 3),
      34, Math.round(168 / (84 / 42 + 84 / 21 + 24 / 60)), 41, 1 * 2 + 0 * 3 + 1 * 4 - 2, parseInt('157', 8)],
    B: [20 * 500 - 15 * 650, (60 - 50) + (90 - 75), 34, parseInt('2F', 16),
      45, 11, 4 * 10 - 2 * 5 - 3 * 2, 23, 40 * 3 / 5 * (30 / 40) ** 2 * 100, 5 * 1024 * 8]
  };
  const game = createGame(accounts, 1000, () => shuffledBoard(randomInt));
  let now = 1234;
  function run(who, action, stage, value, teamId) {
    return play(game, who, { action, stage, value, teamId }, now++, { verifyCoordinator: password => password === 'coordinator-pass' });
  }
  assert.equal(run('TEAM01', 'slide', 1, 4).status, 409);
  const clockIn = (id, claim, teamName) => play(game, id, { action: 'clock-in', value: claim, teamName }, now++);
  assert.equal(clockIn('TEAM01', 'claim-1', 'Odd Squad').status, 200);
  assert.equal(clockIn('TEAM02', 'claim-2', 'Even Stevens').status, 200);
  for (const id of ['TEAM02', 'TEAM01']) {
    const team = game.teams[id];
    function buyPuzzleClue(stage) {
      assert.deepEqual(publicGame(game, id, now).puzzleClues, []);
      const hearts = team.hearts;
      assert.equal(run(id, 'heart', stage).status, 200);
      assert.equal(team.hearts, hearts - 1);
      assert.equal(publicGame(game, id, now).puzzleClues.length, 1);
    }
    if (team.set === 'B') buyPuzzleClue(1);
    for (const tile of solveBoard(team.board)) assert.equal(run(id, 'slide', 1, tile).status, 200);
    assert.equal(team.words[0], 'Sometimes');
    for (const [i, stage] of quizStages.entries()) {
      if (stage === 8) {
        if (team.set === 'B') buyPuzzleClue(7);
        assert.equal(run(id, 'network', 7, 'GOLD42TICKET').status, 409);
        for (const code of ['GOLD', '42', 'TICKET']) assert.equal(run(id, 'node', 7, code).status, 200);
        assert.equal(run(id, 'network', 7, 'GOLD42TICKET').status, 200);
        assert.equal(team.stage, 8, 'challenge 7 needs no coordinator approval');
        assert.equal(team.approval, null);
      }
      const question = questions[team.set][stage];
      const expected = answers[team.set][i];
      const root = 1 + ((expected - 1) % 9);
      const view = publicGame(game, id, now);
      assert.equal(view.question.passage.length, 10);
      assert.deepEqual(view.question.clues, []);
      assert.equal('number' in view.question, false);
      assert.equal('reward' in view.question, false);
      assert.equal(question.index, root);
      assert.equal(digitalRoot(expected), root);
      assert.equal(question.passage[root - 1], questions.A[stage].passageWord);
      assert.equal(question.reward, questions.A[stage].reward);
      const result = run(id, 'quiz', stage, expected >= 1000 ? expected.toLocaleString('en-US') : String(expected));
      assert.equal(result.status, 200, `${team.set}/${stage}: ${result.message}`);
      assert.ok(result.message.includes(question.passage[root - 1]));
    }
    assert.equal(rankings(game, now).find(row => row.id === id).completed, 12);
    assert.equal(team.approval, 'coordinator');
    assert.equal(run(id, 'heart', 12).status, 409);
    const wrongBefore = team.totalWrong;
    assert.equal(run(id, 'coordinator', 12, 'guess').status, 400);
    assert.equal(run(id, 'coordinator', 12, 'coordinator-pass').status, 429);
    assert.equal(team.totalWrong, wrongBefore, 'coordinator typos are not team mistakes');
    now = team.gateAfter;
    assert.equal(run(id, 'coordinator', 12, 'coordinator-pass').status, 200);
    assert.equal(team.stage, 13);
    if (team.set === 'B') {
      buyPuzzleClue(13);
      assert.equal(run(id, 'heart', 13).changed, false);
      assert.equal(publicGame(game, id, now).puzzleClues.length, 1);
    }
    assert.equal(run(id, 'circuit', 13, Array(8).fill('AND')).status, 400);
    assert.equal(run(id, 'circuit', 13, circuit).status, 200);
    assert.equal(team.cluesDoneAt, now - 1);
    const frozen = elapsed(team, now);
    now += 60000;
    assert.equal(elapsed(team, now), frozen, 'the clock stops once all clues are done');
    assert.deepEqual([...team.words].sort(), [...sentence].sort());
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
  one.hearts = two.hearts + 1;
  assert.equal(rankings(game, now)[0].id, 'TEAM01', 'equal clocks: more hearts wins');
  one.hearts = two.hearts;
  two.totalWrong = one.totalWrong + 1;
  assert.equal(rankings(game, now)[0].id, 'TEAM01', 'then fewer wrong answers');
});

test('server lockouts escalate, clues unlock progressively, and the next quiz resets', () => {
  const game = createGame(accounts.slice(0, 1), 0);
  const team = game.teams.TEAM01;
  team.startedAt = 1;
  team.stage = 2;
  let now = 2000;
  const run = (action, value) => play(game, team.id, { action, stage: team.stage, value }, now);
  for (const [i, seconds] of [30, 60, 90, 120, 120].entries()) {
    assert.equal(run('quiz', '1').status, 400);
    assert.equal(team.until - now, seconds * 1000);
    assert.equal(team.clues, Math.min(2, Math.max(0, i - 1)));
    assert.equal(run('quiz', '45').status, 429);
    now = team.until;
  }
  assert.equal(run('heart').changed, false);
  assert.equal(run('quiz', '45').status, 200);
  assert.deepEqual([team.stage, team.wrong, team.until, team.clues], [3, 0, 0, 0]);
  assert.equal(run('heart').status, 200);
  assert.deepEqual([team.hearts, team.clues], [2, 1]);
  team.hearts = 0;
  assert.equal(run('quiz', '1').status, 400);
  assert.equal(team.clues, 2);
});

test('train, drone, and mixture each reveal only the clue purchased', () => {
  const game = createGame(accounts, 0);
  for (const team of Object.values(game.teams)) team.startedAt = 1;
  for (const [id, stage] of [['TEAM01', 4], ['TEAM01', 9], ['TEAM02', 11]]) {
    const team = game.teams[id];
    Object.assign(team, { stage, hearts: 3, clues: 0 });
    const command = { action: 'heart', stage };
    const view = () => publicGame(game, id, 1000).question.clues;
    assert.deepEqual(view(), []);
    assert.equal(play(game, id, command, 1000).status, 200);
    assert.equal(view().length, 1);
    assert.equal(play(game, id, command, 1001).status, 200);
    assert.equal(view().length, 2);
    assert.notEqual(view()[0], view()[1]);
    assert.equal(team.hearts, 1);
  }
});

test('Round 1 roster has 16 fixed Office desks split across both question sets', () => {
  assert.equal(roster.length, 16);
  assert.equal(new Set(roster.map(desk => desk.id)).size, 16);
  assert.deepEqual(roster.slice(0, 4).map(desk => desk.id), ['MICHAEL', 'DWIGHT', 'JIM', 'PAM']);
  const game = createGame(roster, 0);
  assert.equal(Object.values(game.teams).filter(team => team.set === 'A').length, 8);
  assert.deepEqual(publicGame(game, 'admin', 0).leaderboard, [], 'nobody is on the board before clocking in');
  assert.equal('leaderboard' in publicGame(game, null, 0), false, 'the leaderboard is coordinator-only');
  assert.equal(publicGame(game, null, 0).desks.length, 16);
});

test('desk claims: first laptop wins, sign-out or coordinator release frees it, clock never resets', () => {
  const game = createGame(roster, 0);
  const team = game.teams.PAM;
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-a' }, 90).status, 400, 'a team name is required');
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-a', teamName: 'x' }, 95).status, 400);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-a', teamName: '  Paper   Tigers ' }, 100).status, 200);
  assert.equal(team.teamName, 'Paper Tigers');
  assert.equal(team.startedAt, 100);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-b', teamName: 'Impostors' }, 110).status, 409);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-a' }, 115).changed, false);
  assert.equal(publicGame(game, null, 120).desks.find(desk => desk.id === 'PAM').claimed, true);
  assert.equal('claimedBy' in publicGame(game, 'PAM', 120).team, false, 'the claim token never reaches the browser');
  assert.equal(play(game, 'admin', { action: 'release', teamId: 'PAM' }, 130).status, 200);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-b' }, 140).status, 200);
  assert.equal(play(game, 'PAM', { action: 'release' }, 150).status, 200);
  assert.equal(play(game, 'PAM', { action: 'clock-in', value: 'laptop-c', teamName: 'Renamed' }, 160).status, 200);
  assert.equal(team.startedAt, 100, 'signing in again keeps the original start time');
  assert.equal(team.teamName, 'Paper Tigers', 'the registered team name stays');
  assert.equal(publicGame(game, 'admin', 200).leaderboard[0].teamName, 'Paper Tigers');
  assert.equal(publicGame(game, 'admin', 200).leaderboard[0].elapsed, 100);
  assert.equal('leaderboard' in publicGame(game, 'PAM', 200), false);
});
