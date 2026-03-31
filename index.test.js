/*
const fullDeck = [
//  clubs      diamonds   hearts     spades
    98306,     81922,     73730,     69634,         // 2
    164099,    147715,    139523,    135427,        // 3
    295429,    279045,    270853,    266757,        // 4
    557831,    541447,    533255,    529159,        // 5
    1082379,   1065995,   1057803,   1053707,       // 6
    2131213,   2114829,   2106637,   2102541,       // 7
    4228625,   4212241,   4204049,   4199953,       // 8
    8423187,   8406803,   8398611,   8394515,       // 9
    16812055,  16795671,  16787479,  16783383,      // T
    33589533,  33573149,  33564957,  33560861,      // J
    67144223,  67127839,  67119647,  67115551,      // Q
    134253349, 134236965, 134228773, 134224677,     // K
    268471337, 268454953, 268446761, 268442665      // A
];
*/

const {
    fullDeck,
    handValue,
    // cardName,
    // handRank,
} = require(".");

const testDeck = fullDeck(true);

const testHands = {
  randomHand: testDeck.slice(0, 5),
  queenHighStraight: [67115551, 33564957, 16795671, 8406803, 4199953],
  tenHighFlush: [16812055, 4228625, 268471337, 164099, 295429],
  sevenHighStraightFlush: [295426, 557827, 1082373, 2131207, 4228619],
  fourTens: [16812055, 16795671, 16787479, 16783383, 1053707],
  tensFullaSixes: [16812055, 16795671, 16787479, 1082379, 1053707],
  fiveHighStraight: [164099, 268442665, 81922, 279045, 529159],
  threeJacks: [33589533, 33564957, 33560861, 533255, 2102541],
  ninesAndSevens: [2114829, 2106637, 8398611, 8394515, 268471337],
  pairOfDeuces: [98306, 4212241, 81922, 529159, 33589533],
};

// Lazy combination generator — never materializes the full set in memory.
// Yields each k-combination of `arr` as a reused (mutated) array.
// If you need to store a yielded hand, copy it first: [...hand]
function* lazyCombinations(array, k) {
  const n = array.length;
  if (k > n) return;
  const indices = Array.from({length: k}, (_, i) => i);
  const hand = indices.map(i => array[i]);
  yield hand;
  while (true) {
    let i = k - 1;
    while (i >= 0 && indices[i] === i + n - k) i--;
    if (i < 0) return;
    indices[i]++;
    for (let j = i + 1; j < k; j++) indices[j] = indices[j - 1] + 1;
    for (let j = 0; j < k; j++) hand[j] = array[indices[j]];
    yield hand;
  }
}

// test( "", () => {
//     expect( true ).toBe( true );
// } );

test("handRank( hand ) uses handValue( hand ) to correctly return the hand's rank as a string", () => {
//   console.log(testHands.randomHand.map(cardName));
//   console.log(handRank(testHands.randomHand));
//   console.log(handValue(testHands.randomHand));
  expect(handValue(testHands.queenHighStraight)).toBe("Straight");
  expect(handValue(testHands.tenHighFlush)).toBe("Flush");
  expect(handValue(testHands.sevenHighStraightFlush)).toBe("Straight flush");
  expect(handValue(testHands.fourTens)).toBe("Four of a kind");
  expect(handValue(testHands.tensFullaSixes)).toBe("Full house");
  expect(handValue(testHands.fiveHighStraight)).toBe("Straight");
  expect(handValue(testHands.threeJacks)).toBe("Three of a kind");
  expect(handValue(testHands.ninesAndSevens)).toBe("Two pair");
  expect(handValue(testHands.pairOfDeuces)).toBe("One pair");
});

test("handValue( hand ) correctly evaluates all 2,598,960 five-card poker hands", () => {
  const fiveCardHistogram = {
    highCard: 0,
    onePair: 0,
    twoPair: 0,
    threeOfAKind: 0,
    straight: 0,
    flush: 0,
    fullHouse: 0,
    fourOfAKind: 0,
    straightFlush: 0,
  };
  for (const hand of lazyCombinations(testDeck, 5))
    switch (handValue(hand)) {
      case "Straight flush":
        fiveCardHistogram.straightFlush++;
        break;
      case "Four of a kind":
        fiveCardHistogram.fourOfAKind++;
        break;
      case "Full house":
        fiveCardHistogram.fullHouse++;
        break;
      case "Flush":
        fiveCardHistogram.flush++;
        break;
      case "Straight":
        fiveCardHistogram.straight++;
        break;
      case "Three of a kind":
        fiveCardHistogram.threeOfAKind++;
        break;
      case "Two pair":
        fiveCardHistogram.twoPair++;
        break;
      case "One pair":
        fiveCardHistogram.onePair++;
        break;
      case "High card":
        fiveCardHistogram.highCard++;
        break;
      default:
        break;
    }
  expect(fiveCardHistogram.straightFlush).toBe(40);
  expect(fiveCardHistogram.fourOfAKind).toBe(624);
  expect(fiveCardHistogram.fullHouse).toBe(3_744);
  expect(fiveCardHistogram.flush).toBe(5_108);
  expect(fiveCardHistogram.straight).toBe(10_200);
  expect(fiveCardHistogram.threeOfAKind).toBe(54_912);
  expect(fiveCardHistogram.twoPair).toBe(123_552);
  expect(fiveCardHistogram.onePair).toBe(1_098_240);
  expect(fiveCardHistogram.highCard).toBe(1_302_540);
}, 60_000);

test("handValue( hand ) correctly evaluates all 133,784,560 seven-card poker hands", () => {
  const sevenCardHistogram = {
    highCard: 0,
    onePair: 0,
    twoPair: 0,
    threeOfAKind: 0,
    straight: 0,
    flush: 0,
    fullHouse: 0,
    fourOfAKind: 0,
    straightFlush: 0,
  };
  for (const hand of lazyCombinations(testDeck, 7))
    switch (handValue(hand)) {
      case "Straight flush":
        sevenCardHistogram.straightFlush++;
        break;
      case "Four of a kind":
        sevenCardHistogram.fourOfAKind++;
        break;
      case "Full house":
        sevenCardHistogram.fullHouse++;
        break;
      case "Flush":
        sevenCardHistogram.flush++;
        break;
      case "Straight":
        sevenCardHistogram.straight++;
        break;
      case "Three of a kind":
        sevenCardHistogram.threeOfAKind++;
        break;
      case "Two pair":
        sevenCardHistogram.twoPair++;
        break;
      case "One pair":
        sevenCardHistogram.onePair++;
        break;
      case "High card":
        sevenCardHistogram.highCard++;
        break;
      default:
        break;
    }
  expect(sevenCardHistogram.straightFlush).toBe(41_584);
  expect(sevenCardHistogram.fourOfAKind).toBe(224_848);
  expect(sevenCardHistogram.fullHouse).toBe(3_473_184);
  expect(sevenCardHistogram.flush).toBe(4_047_644);
  expect(sevenCardHistogram.straight).toBe(6_180_020);
  expect(sevenCardHistogram.threeOfAKind).toBe(6_461_620);
  expect(sevenCardHistogram.twoPair).toBe(31_433_400);
  expect(sevenCardHistogram.onePair).toBe(58_627_800);
  expect(sevenCardHistogram.highCard).toBe(23_294_460);
}, 600_000); // 10 min ceiling — 133M hands is a lot of work even for a fast evaluator
