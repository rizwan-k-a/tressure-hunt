// Round 1 question sheets, pitched at class 10 / class 10 IT students.
// Each sheet has 10 questions: Q1–Q5 are easy, Q6–Q10 are hard but crackable with the two clues.
// Mix per sheet: 2 technical English (Office words), 2 English passage maths, 2 commerce, 2 games (cricket), 2 binary/computer.
// Every question has a passage. The answer becomes a number (digit sum, or the number on the right option),
// and the team types that word of the passage. The word typed is the hidden sentence word for that challenge.
export const quizStages = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
const rewards = ['where', "I'll", 'sentence', 'start', "don't", 'a', "it's", 'and', 'even', 'know'];

// Answers are compared after lower-casing and removing spaces and commas.
export const normalizeAnswer = value => String(value).toLowerCase().normalize('NFKC')
  .replace(/[’‘]/g, "'").replace(/[\s,]/g, '').replace(/\.$/, '');

const q = (category, level, prompt, answers, clues, extra = {}) => ({ category, level, prompt, answers, clues, ...extra });
// Every option carries a number. The chosen option's number (or, for tick-all, the sum of the correct options' numbers)
// points to a word in the passage.
const numbered = (...pairs) => pairs.map(([text, number], i) => ({ key: 'ABCD'[i], text, number }));
const digits = 'Add all the digits of your answer to get a number (a one-digit answer stays as it is). Type that word of the passage, counting from the first word.';
const pickOne = 'Each option has a number. Take the number of the right option and type that word of the passage, counting from the first word.';
const pickAll = 'Each option has a number. Add the numbers of every right option and type that word of the passage, counting from the first word.';

const a = [
  q('Technical English', 'easy', `Michael emails the whole office: “Party in the conference room at 4. Please RSVP by noon.” What does RSVP ask you to do? ${pickOne}`,
    ['where'], ['RSVP comes from French: “répondez s’il vous plaît”, which means “please respond”.', 'The right option is A, number 4. Type the 4th word of the passage.'],
    { type: 'select', options: numbered(['Reply to say if you are coming', 4], ['Relax before the party', 7], ['Repeat the message', 2], ['Remove your name', 9]),
      passage: 'Pam asked Jim where the party streamers were kept.' }),
  q('English passage', 'easy', `Stanley finishes 2 crossword puzzles in 30 minutes. At the same speed, how many minutes does he need for 3 puzzles? ${digits}`,
    ["I'll"], ['30 ÷ 2 = 15 minutes per puzzle, so 3 puzzles take 45 minutes.', '4 + 5 = 9. Type the 9th word of the passage.'],
    { passage: "Michael stood up at the meeting and said I'll order pizza for everyone who finishes the sales report today." }),
  q('Commerce', 'easy', `Dunder Mifflin sells paper on credit to a client. In Dunder Mifflin’s books, is the client’s account debited or credited? ${pickOne}`,
    ['sentence'], ['The client is now a debtor: they owe Dunder Mifflin money. Personal accounts: debit the receiver.', 'The answer is Debit, number 6. Type the 6th word of the passage.'],
    { type: 'select', options: numbered(['Debit', 6], ['Credit', 3]), passage: 'Michael wrote one long confusing sentence on the whiteboard.' }),
  q('Games', 'easy', `Dwight bowls one full over in a cricket match, with no wides or no-balls. How many balls does he bowl? ${digits}`,
    ['start'], ['An over is a set of legal deliveries from one bowler. It is the same number as the faces on a dice.', 'An over has 6 balls. Type the 6th word of the passage.'],
    { passage: 'The cricket match will finally start after the lunch break.' }),
  q('Binary', 'easy', `Jim leaves Dwight a note written in binary: 1010. What is that number in decimal? ${digits}`,
    ["don't"], ['Binary place values from the right are 1, 2, 4, 8. Add the values under each 1: 8 + 2.', '1010 is 10, and 1 + 0 = 1. Type the 1st word of the passage.'],
    { passage: "Don't forget to lock the warehouse door tonight, said Darryl." }),
  q('Technical English', 'hard', `Angela checks the notices for the break room. Which sentences use apostrophes correctly? More than one may be right. ${pickAll}`,
    ['a'], ['A plural just adds s and never needs an apostrophe. “It’s” always means “it is”.', 'A and C are right: 2 + 3 = 5. Type the 5th word of the passage.'],
    { type: 'checkbox', options: numbered(['The Dundies are on Michael’s desk.', 2], ['The Dundie’s are on Michael’s desk.', 5],
      ['It’s Pam’s turn to answer the phone.', 3], ['The printer jammed and lost it’s paper tray.', 4]),
      passage: 'Every morning Stanley does a crossword puzzle before work.' }),
  q('English passage (chart)', 'hard', `The chart shows how many boxes of paper the Scranton branch sold each month. Find the average (mean) per month. ${digits}`,
    ["it's"], ['Add the four bars and divide by 4: 40 + 55 + 35 + 62 = 192, and 192 ÷ 4 = 48.', '4 + 8 = 12. Type the 12th word of the passage.'],
    { chart: { unit: 'boxes', bars: [['Jan', 40], ['Feb', 55], ['Mar', 35], ['Apr', 62]] },
      passage: "Every Friday the Scranton branch orders lunch, and Kevin always says it's his turn to choose the restaurant." }),
  q('Commerce', 'hard', `Oscar starts a cash book. He brings in 50,000 cash as capital, buys furniture for 12,000 cash, then sells goods for 8,000 cash. What is the cash balance now? ${digits}`,
    ['and'], ['Cash coming in is added and cash going out is subtracted: 50,000 − 12,000 + 8,000.', 'The balance is 46,000, and 4 + 6 + 0 + 0 + 0 = 10. Type the 10th word of the passage.'],
    { passage: 'Oscar counted the cash twice before lunch, then Angela and Kevin checked it again.' }),
  q('Games', 'hard', `Scranton need 181 runs to win a 20-over match. After 12 overs they have 85. What run rate (runs per over) do they need in the overs that are left? ${digits}`,
    ['even'], ['Runs still needed: 181 − 85 = 96. Overs left: 20 − 12 = 8.', '96 ÷ 8 = 12, and 1 + 2 = 3. Type the 3rd word of the passage.'],
    { passage: "Ryan didn't even read the sales memo before the meeting." }),
  q('Binary', 'hard', `Add the binary numbers 1011 and 0110, then subtract the binary number 101. Give the result in decimal. ${digits}`,
    ['know'], ['Change each to decimal first: 1011 = 11, 0110 = 6 and 101 = 5.', '11 + 6 − 5 = 12, and 1 + 2 = 3. Type the 3rd word of the passage.'],
    { passage: "Toby doesn't know who took his stapler from the annex." })
];

const b = [
  q('Technical English', 'easy', `Pam writes “FYI” at the top of a memo about the new copier. What does FYI stand for? ${pickOne}`,
    ['where'], ['It is used when you are only sharing news, not asking for anything. The first word is “For”.', 'The right option is A, number 3. Type the 3rd word of the passage.'],
    { type: 'select', options: numbered(['For your information', 3], ['Find your invoice', 6], ['File your item', 1], ['For your interview', 8]),
      passage: 'Pam asked where the new copier manual had gone.' }),
  q('English passage', 'easy', `Kevin’s famous chili needs 3 cups of beans to serve 6 people. How many cups does he need to serve 42 people? ${digits}`,
    ["I'll"], ['42 ÷ 6 = 7, so he needs 7 × 3 = 21 cups.', '2 + 1 = 3. Type the 3rd word of the passage.'],
    { passage: "Dwight shouted I'll be the assistant regional manager by the end of this year." }),
  q('Commerce', 'easy', `Michael pays the office electricity bill in cash. Which account is credited? ${pickOne}`,
    ['sentence'], ['Credit what goes out. The cash left the business.', 'The answer is Cash account, number 5. Type the 5th word of the passage.'],
    { type: 'select', options: numbered(['Cash account', 5], ['Electricity account', 2]), passage: 'Angela underlined every single sentence in the safety memo.' }),
  q('Games', 'easy', `How many players does one cricket team have on the field? ${digits}`,
    ['start'], ['It is more than ten. A cricket team is often called an “eleven”.', '11, and 1 + 1 = 2. Type the 2nd word of the passage.'],
    { passage: 'Please start the quarterly report today, said Michael.' }),
  q('Binary', 'easy', `Write the decimal number 13 in binary. ${digits}`,
    ["don't"], ['Use the place values 8, 4, 2, 1: 13 = 8 + 4 + 1.', '13 is 1101 in binary, and 1 + 1 + 0 + 1 = 3. Type the 3rd word of the passage.'],
    { passage: "Creed says don't trust the vending machine on Mondays." }),
  q('Technical English', 'hard', `Angela calls Oscar’s spreadsheet “meticulous”. Which words mean the same as meticulous? More than one may be right. ${pickAll}`,
    ['a'], ['It is a compliment: someone meticulous checks every small detail.', 'Thorough and Careful are right: 1 + 3 = 4. Type the 4th word of the passage.'],
    { type: 'checkbox', options: numbered(['Thorough', 1], ['Careless', 4], ['Careful', 3], ['Lazy', 6]),
      passage: 'Oscar always keeps a spotless spreadsheet for the accounts team.' }),
  q('English passage (formula)', 'hard', `Simple interest = P × R × T ÷ 100. Ryan puts 600 in a bank at 5% a year for 3 years. How much interest does he earn? ${digits}`,
    ["it's"], ['P = 600, R = 5 and T = 3: 600 × 5 × 3 ÷ 100 = 90.', '9 + 0 = 9. Type the 9th word of the passage.'],
    { passage: 'Oscar looked at the budget and told Michael it’s far too high for one party.' }),
  q('Commerce', 'hard', `Dwight buys 50 beets at 10 each. He sells 40 of them at 18 each, and the other 10 go bad. What is his profit? ${digits}`,
    ['and'], ['Profit = money from sales − total cost. Cost is 50 × 10 = 500. Sales are 40 × 18 = 720.', 'Profit is 220, and 2 + 2 + 0 = 4. Type the 4th word of the passage.'],
    { passage: 'Dwight grows beets and sells them at the farm stand.' }),
  q('Games (formula)', 'hard', `Strike rate = runs ÷ balls faced × 100. Jim scores 36 runs off 24 balls, then 24 more runs off the next 16 balls. What is his strike rate for the whole innings? ${digits}`,
    ['even'], ['Use the totals, not the two parts: 36 + 24 = 60 runs off 24 + 16 = 40 balls.', '60 ÷ 40 × 100 = 150, and 1 + 5 + 0 = 6. Type the 6th word of the passage.'],
    { passage: 'The new printer jams often, even on quiet Fridays.' }),
  q('Computer', 'hard', `A pen drive has 1 GB of space (1 GB = 1024 MB), and 24 MB of it is already used. Each scanned photo of the Dundies is 4 MB. How many photos fit in the free space? ${digits}`,
    ['know'], ['Free space: 1024 − 24 = 1000 MB.', '1000 ÷ 4 = 250, and 2 + 5 + 0 = 7. Type the 7th word of the passage.'],
    { passage: 'Everybody at Dunder Mifflin wants to know who won the Dundie.' })
];

// No two-clue cap: a third clue gives the shape of the word for teams that are still stuck.
const shape = word => `The word has ${word.replace(/[^a-z]/gi, '').length} letters${word.includes("'") ? ' and an apostrophe' : ''}, and starts with “${word[0]}”.`;
const bank = rows => Object.fromEntries(rows.map((row, i) => [quizStages[i], { ...row, clues: [...row.clues, shape(rewards[i])], reward: rewards[i] }]));
export const questions = { A: bank(a), B: bank(b) };
// Every answer is the word from the passage; case, spaces and curly apostrophes are ignored.
export const isCorrect = (question, value) => question.answers.some(answer => normalizeAnswer(answer) === normalizeAnswer(value));
