import { questions, quizStages } from '../lib/questions.mjs';
import { circuitTargets } from '../lib/game.mjs';

for (const set of ['A', 'B']) {
  console.log(`\nSet ${set} — coordinator only`);
  console.table(quizStages.map(challenge => {
    const { category, number, index, passageWord, reward } = questions[set][challenge];
    const calculation = [];
    for (let value = number; value > 9;) {
      const digits = [...String(value)];
      value = digits.reduce((sum, digit) => sum + Number(digit), 0);
      calculation.push(`${digits.join('+')}=${value}`);
    }
    return { challenge, category, number, reduction: calculation.join(' → ') || 'Already one digit', index, passageWord, reward };
  }));
  for (const challenge of quizStages) {
    const { prompt, clues } = questions[set][challenge];
    console.log(`\n${challenge}. ${prompt}\n    Clue 1: ${clues[0]}\n    Clue 2: ${clues[1]}`);
  }
}
console.log('\nFinal circuit: XOR AND NAND / AND AND / AND OR AND');
console.table(circuitTargets.map(({ input, output }) => ({ input: input.join(' '), output: output.join(' ') })));
