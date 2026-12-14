import test from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { createGame, play, publicGame, circuitTargets, rankings } from '../lib/game.mjs';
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

test('two-team competition verifies all 20 numeric solutions, passages, approvals and finish order', () => {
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
    return play(game, who, { action, stage, value, teamId }, now++, () => '424242');
  }
  assert.equal(run('TEAM01', 'slide', 1, 4).status, 409);
  assert.equal(run('admin', 'start').status, 200);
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
        assert.equal(run(id, 'heart', 7).status, 409);
        assert.equal(publicGame(game, id, now).puzzleClues, null);
        assert.equal(run(id, 'approve', 7, null, id).status, 409);
        assert.equal(run('admin', 'approve', null, null, id).status, 200);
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
    assert.equal(rankings(game).find(row => row.id === id).completed, 12);
    assert.equal(run(id, 'pin', 12, '424242').status, 409);
    assert.equal(run('admin', 'approve', null, null, id).status, 200);
    assert.equal('pin' in publicGame(game, id, now).team, false);
    assert.equal(publicGame(game, 'admin', now).teams.find(t => t.id === id).pin, '424242');
    assert.equal(run(id, 'pin', 12, '424242').status, 200);
    if (team.set === 'B') {
      buyPuzzleClue(13);
      assert.equal(run(id, 'heart', 13).changed, false);
      assert.equal(publicGame(game, id, now).puzzleClues.length, 1);
    }
    assert.equal(run(id, 'circuit', 13, Array(8).fill('AND')).status, 400);
    assert.equal(run(id, 'circuit', 13, circuit).status, 200);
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
  assert.equal(publicGame(game, null, now).winner, 'TEAM02');
  game.teams.TEAM01.finishedAt = game.teams.TEAM02.finishedAt;
  assert.equal(rankings(game)[0].id, 'TEAM01');
  game.teams.TEAM01.hearts = game.teams.TEAM02.hearts;
  game.teams.TEAM02.totalWrong += 1;
  assert.equal(rankings(game)[0].id, 'TEAM01');
});

test('server lockouts escalate, clues unlock progressively, and the next quiz resets', () => {
  const game = createGame(accounts.slice(0, 1), 0);
  game.startedAt = 1;
  const team = game.teams.TEAM01;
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
  game.startedAt = 1;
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
