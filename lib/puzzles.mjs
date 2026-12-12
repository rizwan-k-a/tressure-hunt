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

export const networkNodes = [
  { room: 'Reception', clue: 'Decode the character codes 71 79 76 68 using ASCII. Hint: A = 65.' },
  { room: 'Accounting', clue: 'Convert binary 101010 to decimal.' },
  { room: 'Records', clue: 'Move each letter of UJDLFU back one place in the alphabet. A comes before B.' }
];

export const wiring = [
  ['A', 'B'], ['B', 'C'], ['C', 'D'], ['G1', 'G2'],
  ['G2', 'G3'], ['G4', 'G5'], ['G4', 'G3'], ['G6', 'G7']
];

export const gateOptions = wiring.map((_, i) => i < 3 ? ['AND', 'XOR', 'NAND'] :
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
