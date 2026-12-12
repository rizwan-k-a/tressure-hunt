export const quizStages = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
const labels = 'BEETS DUNDIE STAPLER PRETZEL BALER CHILI ANNEX SABRE KELEVIN WUPHF'.split(' ');
const rewards = ['where', "I'll", 'sentence', 'start', "don't", 'a', "it's", 'and', 'even', 'know'];

export function digitalRoot(number) {
  if (!Number.isSafeInteger(number) || number < 1) throw new RangeError('Expected a positive integer');
  while (number > 9) number = [...String(number)].reduce((sum, digit) => sum + Number(digit), 0);
  return number;
}

const a = [
  ['Technical: Binary', 'The archive labels a reel 101101 in base 2. Convert that label to decimal.', 45,
    'Each column has twice the value of the column to its right.', 'Start at 2⁰ on the right and add only the place values with a 1.'],
  ['English: Phenomenon', 'The copy desk has one phenomenon and needs the plural for two. Pick its proof code: Phenomenons (12), Phenomena (23), Phenomenas (34), Phenomenon (45).', 23,
    'The word has an irregular plural borrowed from Greek.', 'Compare the ending to the change from criterion to criteria.'],
  ['Aptitude: Freight Train', 'A 150 m train at constant speed passes a stationary clerk in 15 seconds. From the moment its front enters a 250 m bridge, how many seconds until its rear clears it?', 40,
    'The rear, not the front, determines when the train has cleared the bridge.', 'Find speed using train length ÷ clerk time. Divide bridge length plus train length by that speed.'],
  ['Hard Office Mystery: The Conference Room', 'Four departments met at 10 AM, 11 AM, noon, and 1 PM, each in a different room: Alpha, Beta, Gamma, and Delta. HR met last. Finance met before Marketing. Marketing met immediately before IT and used Alpha. The first meeting was in Beta. Delta hosted the meeting immediately before the one in Gamma. Who used Delta? Codes: Marketing 12, Finance 23, HR 34, IT 45.', 45,
    'Place HR first, then look for consecutive slots for Marketing and IT.', 'Beta and Alpha already occupy the first two slots. In what order must the two rooms left appear?'],
  ['AI: Neural Network', 'A hidden layer takes inputs (2, 3, 4). Its first neuron has weights (4, 5, 6), bias +4; its second has weights (1, −2, 1), bias −3. Both apply ReLU: max(0, weighted sum plus bias). An output neuron adds the two activations with no bias. What is the output?', 51,
    'Apply activation separately to each hidden neuron before adding.', 'Take each dot product, add its bias, then replace any negative result with zero.'],
  ['English: Metaphor', 'Which line identifies one thing directly as another without using “like” or “as”? “The shredder sounded like thunder” (12); “I filed a million forms” (23); “The inbox is a bottomless pit” (34); “The badge opened the door” (45). Enter the line’s code.', 34,
    'Look for a figurative comparison rather than literal description or pure exaggeration.', 'A simile signals a comparison with “like” or “as”; a metaphor need not.'],
  ['Hard Aptitude: Drone Delivery', 'A drone flies 84 km outbound at 42 km/h and returns the same distance at 21 km/h. It spends 24 minutes on a battery swap between legs. What is the average speed in km/h over the entire trip, including the stop? Enter the whole number, rounded to the nearest integer.', 26,
    'Average speed depends on elapsed time, not the average of the two speeds.', 'Divide twice the one-way distance by the sum of both flight times and 24/60 hours, then round.'],
  ['Office Story: The Archivists', 'Four archivists took one cart each at 1:00, 1:15, 1:30, and 1:45. The carts are Blue, Red, Green, and Silver, all used once. Mo went last. Jules went immediately before Lee. Ren went before Jules. Blue went before Green. Red went immediately before Silver. Green went after Silver. Blue and Silver were not consecutive. Who took Green? Codes: Ren 14, Jules 23, Lee 32, Mo 41.', 41,
    'Solve the archivist timeline and the cart timeline separately.', 'Treat Red and Silver as a block. Try it in each possible consecutive pair; Blue must precede Green and cannot touch Silver.'],
  ['AI: Artificial Neuron', 'A neuron receives inputs (1, 0, 1), with corresponding weights (2, 3, 4) and bias −2. What is its weighted sum before activation?', 4,
    'The middle input is zero and contributes nothing.', 'Multiply each input by its weight, add the products, then add the signed bias.'],
  ['Technical: Octal', 'The filing index says 157 in base 8. What is its decimal value?', 111,
    'Octal columns use powers of eight.', 'Use 8², 8¹ and 8⁰, from left to right.']
];

const b = [
  ['Aptitude: Profit and Loss', 'An office buys 20 keyboards at 500 each. Five are damaged and generate no revenue. The others sell for 650 each. Enter the magnitude of the total loss, in the same currency.', 250,
    'All keyboards incur a cost, but only working units earn revenue.', 'Subtract the revenue on fifteen units from the cost of twenty units.'],
  ['AI: Classification', 'Of 150 images, 60 show cats and 90 show dogs. A classifier correctly labels 50 cats and 75 dogs. How many images did it classify incorrectly?', 25,
    'Every image is either correct or incorrect.', 'Add the correct counts for both classes and subtract from the total.'],
  ['English: Misogynist', 'Choose the exact meaning of misogynist: someone who distrusts strangers (12); someone who dislikes humanity generally (23); someone prejudiced against women (34); someone who avoids social gatherings (45). Enter the definition’s code.', 34,
    'The word refers to prejudice against a specific group, not a general dislike of people.', 'The Greek root gyn- refers to women.'],
  ['Technical: Hexadecimal', 'The depot uses hexadecimal 2F for a cabinet label. Convert the label to decimal.', 47,
    'Hexadecimal has sixteen symbols; letters continue after 9.', 'Multiply the left digit by 16 and add the value of F.'],
  ['Office Story: The Crates', 'Four crates left at 8, 9, 10 and 11 AM, one per hour. Their contents were paper, toner, mugs and badges, one kind per crate. The four crate labels were Ash, Birch, Cedar and Elm, each used once. Badges left last. Paper left immediately before toner. Mugs left before paper. Ash went out first. Birch held paper. Cedar left after Elm. Which crate contained toner? Codes: Ash 12, Birch 23, Cedar 34, Elm 45.', 45,
    'Place the four contents in time order before assigning labels.', 'After Ash and Birch are placed, Cedar must be the later of the two remaining crates.'],
  ['Hard Office Mystery: The Four Missing Files', 'Four files, one from each department, were all moved into the wrong folders. Research, Finance, Marketing and Operations each received exactly one file. Marketing’s file went neither to Finance nor to Research. Finance’s file did not go to Marketing. Research’s file was swapped with the department whose file landed in Research (both files went into each other’s folders). Whose file landed in Finance? Codes: Research 11, Finance 22, Marketing 33, Operations 44.', 11,
    'Find the only possible folder for Marketing’s file first.',     'A swap partner’s folder must be available to Research, and its own file must be available to Research’s folder.'],
  ['AI: Reinforcement Learning', 'An office robot earns +10 per correct room, −5 per collision, and −2 per unnecessary detour. Its log shows four correct rooms, two collisions and three detours. What is its undiscounted total reward?', 24,
    'Each type of event contributes its signed reward.', 'Multiply each count by its reward and add the three products.'],
  ['English: Palindrome', 'Ignore case and punctuation. Which phrase reads identically forwards and backwards? “Step on no pets” (23), “Paper prep” (34), “Desk codes” (45), “Log all logs” (56). Enter its code.', 23,
    'Compare the first and last letters, then move inward.', 'Remove spaces before comparing; a single mismatched pair eliminates the phrase.'],
  ['Hard Aptitude: Mixture', 'A 40 L tank has juice and water in the ratio 3:2. Staff mix it thoroughly, then remove 10 L and replace it with pure water. They mix it thoroughly again, remove another 10 L and replace that with pure water too. How many centilitres of juice remain? Use 1 L = 100 cL.', 1350,
    'Each draw removes the same fraction of the juice currently in the tank.', 'Start with 40 × 3/5 litres. Apply the retained fraction 30/40 twice, then convert to centilitres.'],
  ['Technical: Bits and Bytes', 'An archive stores a 5 KiB file. One KiB is 1024 bytes and each byte contains 8 bits. How many bits does the file contain?', 40960,
    'First convert kibibytes to bytes.', 'Multiply the file size by both conversion factors in sequence.']
];

function makeBank(rows) {
  return Object.fromEntries(rows.map(([category, prompt, number, first, second], i) => {
    const index = digitalRoot(number);
    const passageWord = labels[i];
    const passage = labels.filter(word => word !== passageWord);
    passage.splice(index - 1, 0, passageWord);
    return [quizStages[i], { category, prompt, number, index, passageWord, passage, reward: rewards[i], clues: [first, second] }];
  }));
}

export const questions = { A: makeBank(a), B: makeBank(b) };
