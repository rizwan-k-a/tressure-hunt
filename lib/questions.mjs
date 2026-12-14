// Round 1 question sheets, pitched at class 10 / class 10 IT students.
// Each sheet has 10 questions: Q1–Q5 are easy, Q6–Q10 are hard but crackable with the two clues.
// Mix per sheet: 2 technical English (Office words), 2 English passage (a maths answer points to a word),
// 2 commerce (debit/credit, profit), 2 games (cricket), 2 binary/computer.
// English passage: solve the maths, add the digits of the answer, and type that word of the passage.
// The word typed is the hidden sentence word for that challenge.
export const quizStages = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
const rewards = ['where', "I'll", 'sentence', 'start', "don't", 'a', "it's", 'and', 'even', 'know'];

// Answers are compared after lower-casing and removing spaces and commas.
export const normalizeAnswer = value => String(value).toLowerCase().normalize('NFKC')
  .replace(/[’‘]/g, "'").replace(/[\s,]/g, '').replace(/\.$/, '');

const q = (category, level, prompt, answers, clues, extra = {}) => ({ category, level, prompt, answers, clues, ...extra });
const choices = (...texts) => texts.map((text, i) => ({ key: 'ABCD'[i], text }));
// For a multiple-choice question, the letter or the full option text is accepted.
const pick = (options, key) => [key, options.find(option => option.key === key).text];

const rsvp = choices('Reply to say if you are coming', 'Relax before the party', 'Repeat the message', 'Remove your name');
const debtor = choices('Debit', 'Credit');
const apostrophe = choices('The Dundies are on Michael’s desk.', 'The Dundie’s are on Michael’s desk.',
  'It’s Pam’s turn to answer the phone.', 'The printer jammed and lost it’s paper tray.');

const a = [
  q('Technical English', 'easy', 'Michael emails the whole office: “Party in the conference room at 4. Please RSVP by noon.” Choose from the list: what does RSVP ask you to do?',
    pick(rsvp, 'A'), ['RSVP comes from French: “répondez s’il vous plaît”.', 'Répondez means “respond”.'], { options: rsvp, type: 'select' }),
  q('English passage', 'easy', 'Stanley finishes 2 crossword puzzles in 30 minutes. At the same speed, how many minutes does he need for 3 puzzles? Add the two digits of your answer, then type that word of the passage (count from the first word).',
    ["I'll"], ['30 ÷ 2 = 15 minutes per puzzle, so 3 puzzles take 45 minutes.', '4 + 5 = 9. Type the 9th word of the passage.'],
    { passage: "Michael stood up at the meeting and said I'll order pizza for everyone who finishes the sales report today." }),
  q('Commerce', 'easy', 'Dunder Mifflin sells paper on credit to a client. In Dunder Mifflin’s books, is the client’s account debited or credited?',
    pick(debtor, 'A'), ['The client is now a debtor: they owe Dunder Mifflin money.', 'Rule for personal accounts: debit the receiver, credit the giver. The client received the paper.'], { options: debtor }),
  q('Games', 'easy', 'Dwight bowls one full over in a cricket match, with no wides or no-balls. How many balls does he bowl?',
    ['6', 'six'], ['An over is a set of legal deliveries from one bowler.', 'It is the same number as the faces on a dice.']),
  q('Binary', 'easy', 'Jim leaves Dwight a note written in binary: 1010. What is that number in decimal?',
    ['10', 'ten'], ['Binary place values from the right are 1, 2, 4, 8.', 'Add the place values under each 1: 8 + 2.']),
  q('Technical English', 'hard', 'Angela checks the notices for the break room. Tick every sentence that uses apostrophes correctly. More than one may be right.',
    ['A+C'], ['A plural just adds s and never needs an apostrophe. “It’s” always means “it is”.', 'Two sentences are correct. Michael’s desk and Pam’s turn both show ownership.'], { options: apostrophe, type: 'checkbox' }),
  q('English passage (chart)', 'hard', 'The chart shows how many boxes of paper the Scranton branch sold each month. Find the average (mean) per month. Add the two digits of your answer, then type that word of the passage (count from the first word).',
    ["it's"], ['Add the four bars and divide by 4: 40 + 55 + 35 + 62 = 192, and 192 ÷ 4 = 48.', '4 + 8 = 12. Type the 12th word of the passage.'],
    { chart: { unit: 'boxes', bars: [['Jan', 40], ['Feb', 55], ['Mar', 35], ['Apr', 62]] },
      passage: "Every Friday the Scranton branch orders lunch, and Kevin always says it's his turn to choose the restaurant." }),
  q('Commerce', 'hard', 'Oscar starts a cash book. He brings in 50,000 cash as capital, buys furniture for 12,000 cash, then sells goods for 8,000 cash. What is the cash balance now?',
    ['46000'], ['Cash coming in is added. Cash going out is subtracted.', '50,000 − 12,000 + 8,000.']),
  q('Games', 'hard', 'Scranton need 161 runs to win a 20-over match. After 10 overs they have scored 81. What run rate (runs per over) do they need in the last 10 overs?',
    ['8'], ['First find how many runs are still needed.', '161 − 81 = 80 runs, spread over the 10 overs left.']),
  q('Binary', 'hard', 'Add these two binary numbers and give the answer in binary: 1011 + 0110.',
    ['10001'], ['You can change both to decimal first: 1011 = 11 and 0110 = 6.', '11 + 6 = 17. Write 17 using place values 16, 8, 4, 2, 1.'])
];

const fyi = choices('For your information', 'Find your invoice', 'File your item', 'For your interview');
const creditCash = choices('Cash account', 'Electricity account');
const meticulous = choices('Thorough', 'Careless', 'Careful', 'Lazy');

const b = [
  q('Technical English', 'easy', 'Pam writes “FYI” at the top of a memo about the new copier. Choose from the list: what does FYI stand for?',
    pick(fyi, 'A'), ['It is used when you are only sharing news, not asking for anything.', 'The first word is “For”.'], { options: fyi, type: 'select' }),
  q('English passage', 'easy', 'Kevin’s famous chili needs 3 cups of beans to serve 6 people. How many cups does he need to serve 42 people? Add the two digits of your answer, then type that word of the passage (count from the first word).',
    ["I'll"], ['42 ÷ 6 = 7, so he needs 7 × 3 = 21 cups.', '2 + 1 = 3. Type the 3rd word of the passage.'],
    { passage: "Dwight shouted I'll be the assistant regional manager by the end of this year." }),
  q('Commerce', 'easy', 'Michael pays the office electricity bill in cash. Which account is credited?',
    pick(creditCash, 'A'), ['Credit what goes out.', 'The cash left the business.'], { options: creditCash }),
  q('Games', 'easy', 'How many players does one cricket team have on the field?',
    ['11', 'eleven'], ['It is more than ten.', 'A cricket team is often called an “eleven”.']),
  q('Binary', 'easy', 'Write the decimal number 13 in binary.',
    ['1101'], ['Use the place values 8, 4, 2, 1.', '13 = 8 + 4 + 1. Put a 1 under each value you use and a 0 under the rest.']),
  q('Technical English', 'hard', 'Angela calls Oscar’s spreadsheet “meticulous”. Tick every word that means the same as meticulous. More than one may be right.',
    ['A+C'], ['It is a compliment about careful work.', 'Two words are right. Someone meticulous checks every small detail.'], { options: meticulous, type: 'checkbox' }),
  q('English passage (formula)', 'hard', 'Simple interest = P × R × T ÷ 100. Ryan puts 600 in a bank at 5% a year for 3 years. How much interest does he earn? Add the two digits of your answer, then type that word of the passage (count from the first word).',
    ["it's"], ['P = 600, R = 5 and T = 3: 600 × 5 × 3 ÷ 100 = 90.', '9 + 0 = 9. Type the 9th word of the passage.'],
    { passage: 'Oscar looked at the budget and told Michael it’s far too high for one party.' }),
  q('Commerce', 'hard', 'Dwight buys 50 beets at 10 each. He sells 40 of them at 18 each, and the other 10 go bad. What is his profit?',
    ['220'], ['Profit = money from sales − total cost.', 'Cost is 50 × 10 = 500. Sales are 40 × 18 = 720.']),
  q('Games (formula)', 'hard', 'Strike rate = runs ÷ balls faced × 100. Jim scores 45 runs off 30 balls. What is his strike rate?',
    ['150'], ['Divide 45 by 30 first.', '45 ÷ 30 = 1.5. Now multiply by 100.']),
  q('Computer', 'hard', 'Each scanned photo of the Dundies is 2 MB. A pen drive has 1 GB free, and 1 GB = 1024 MB. How many photos fit on it?',
    ['512'], ['Change 1 GB to MB first.', '1024 MB ÷ 2 MB per photo.'])
];

const bank = rows => Object.fromEntries(rows.map((row, i) => [quizStages[i], { ...row, reward: rewards[i] }]));
export const questions = { A: bank(a), B: bank(b) };
// A checkbox answer is the set of ticked letters, in any order (for example "C+A").
export const ticked = value => [...new Set(String(value).toUpperCase().match(/\b[A-D]\b/g) ?? [])].sort().join('+');
export const isCorrect = (question, value) => question.type === 'checkbox'
  ? ticked(value) === ticked(question.answers[0])
  : question.answers.some(answer => normalizeAnswer(answer) === normalizeAnswer(value));
