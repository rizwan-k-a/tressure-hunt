export const solved = [1, 2, 3, 4, 5, 6, 7, 8, 0];

export function slide(board, tile) {
  const from = board.indexOf(tile);
  const empty = board.indexOf(0);
  if (tile === 0 || from < 0 ||
      Math.abs(Math.floor(from / 3) - Math.floor(empty / 3)) + Math.abs(from % 3 - empty % 3) !== 1) return null;
  const next = [...board];
  [next[from], next[empty]] = [next[empty], next[from]];
  return next;
}

// Trade two squares. Players use it only to drop a piece into the empty square; the heart helps use it to
// place pieces home.
export function swap(board, from, to) {
  const ok = n => Number.isInteger(n) && n >= 0 && n < board.length;
  if (!ok(from) || !ok(to) || from === to) return null;
  const next = [...board];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

// Picture puzzle helps: each one moves two pieces to their home squares (1 and 2, then 3 and 4, then 5 and 6).
export const helpPairs = [[1, 2], [3, 4], [5, 6]];
// Drag and drop: any piece can be dropped into the empty square, and only there.
export function drop(board, from, to) {
  return board[to] === 0 && board[from] > 0 ? swap(board, from, to) : null;
}

export function arrange(board, count) {
  let next = [...board];
  for (const pair of helpPairs.slice(0, count)) {
    for (const tile of pair) next = swap(next, next.indexOf(tile), tile - 1) ?? next;
  }
  return next;
}

export function shuffledBoard(random) {
  for (;;) {
    let board = [...solved];
    let previous = 0;
    for (let i = 0; i < 32; i++) {
      const tiles = board.filter(tile => tile !== previous && slide(board, tile));
      const tile = tiles[random(tiles.length)];
      board = slide(board, tile);
      previous = tile;
    }
    if (board.filter((tile, i) => tile !== solved[i]).length >= 5) return board;
  }
}

export const wiring = [
  ['A', 'B'], ['B', 'C'], ['C', 'D'], ['G1', 'G2'],
  ['G2', 'G3'], ['G4', 'G5'], ['G4', 'G3'], ['G6', 'G7']
];

// G1 offers OR rather than NAND: with NAND, G1 only differs from XOR when A and B are both 0, and then G2 is 0
// so the bulbs never show it. With OR the test rows pin down exactly one placement.
export const gateOptions = wiring.map((_, i) => i === 0 ? ['AND', 'XOR', 'OR'] : i < 3 ? ['AND', 'XOR', 'NAND'] :
  i < 5 ? ['AND', 'NAND'] : ['AND', 'OR', 'NOR']);

const ops = {
  AND: (a, b) => a & b,
  OR: (a, b) => a | b,
  XOR: (a, b) => a ^ b,
  NAND: (a, b) => 1 - (a & b),
  NOR: (a, b) => 1 - (a | b)
};

export const circuitInputs = [0, 1, 1, 0];

export function evaluateCircuit(gates, inputs = circuitInputs) {
  const signals = Object.fromEntries([...'ABCD'].map((wire, i) => [wire, inputs[i]]));
  return wiring.map(([left, right], i) => {
    const gate = gates[i];
    return signals[`G${i + 1}`] = gateOptions[i].includes(gate) && signals[left] != null && signals[right] != null
      ? ops[gate](signals[left], signals[right]) : null;
  });
}
