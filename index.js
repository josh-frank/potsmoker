const {
  flushes,
  fiveUniqueCards,
  hashAdjust,
  hashValues,
} = require("./lookupTables");

exports.suits = {8: "Clubs", 4: "Diamonds", 2: "Hearts", 1: "Spades"};
exports.rankPrimes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41];

exports.rank = card => (card >>> 8) % 16;
exports.suit = card => (card >>> 12) % 16;

exports.rankNames = [
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Jack",
  "Queen",
  "King",
  "Ace",
];
// Note the irregular spacing to correspond to how this represents suits as set bits [ 1, 2, 4, 8 ]
exports.suitNames = [
  null,
  "Spades",
  "Hearts",
  null,
  "Diamonds",
  null,
  null,
  null,
  "Clubs",
];
exports.cardName = card =>
  `${this.rankNames[this.rank(card)]} of ${this.suitNames[this.suit(card)]}`;

exports.fullDeck = shuffled => {
  const result = [];
  for (let rank = 0; rank < 13; rank++)
    for (let suit of [8, 4, 2, 1])
      result.push(
        this.rankPrimes[rank] |
          (rank << 8) |
          (suit << 12) |
          ((1 << rank) << 16),
      );
  if (!shuffled) return result;
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

// ─── BITMASK HELPERS ──────────────────────────────────────────────────────────

// Isolate the top N set bits from a bitmask.
// Used to pick the best N ranks out of a suit's rank pattern for flush ranking.
// Works by repeatedly finding and clearing the highest set bit.
const topBits = (mask, n) => {
  let result = 0;
  while (n-- > 0 && mask) {
    const highest = 1 << (31 - Math.clz32(mask));
    result |= highest;
    mask &= ~highest;
  }
  return result;
};

// ─── FLUSH DETECTION ─────────────────────────────────────────────────────────

// Each card stores its suit as a single set bit in bits 12–15 (nibble: cdhs → 8,4,2,1).
// We accumulate a per-suit rank bitmask (bits 16–28) for each of the four suits.
// If any suit bucket has 5+ bits set, we have a flush.
// We then take the top 5 bits of that bucket as the best flush hand
// and look it up directly in the existing flushes[] table — no new table needed.

exports.flushRank = hand => {
  // Four buckets, one per suit bit value (index 1=Spades, 2=Hearts, 4=Diamonds, 8=Clubs)
  const suitRanks = [0, 0, 0, 0, 0, 0, 0, 0, 0];

  for (const card of hand) {
    const suit = (card >>> 12) & 0xf; // e.g. 8, 4, 2, or 1
    const rankBit = (card >>> 16) & 0x1fff; // one-hot rank bit (bit 0 = Two, bit 12 = Ace)
    suitRanks[suit] |= rankBit;
  }

  // Check each suit bucket for 5+ cards (countBits >= 5)
  for (const suit of [1, 2, 4, 8]) {
    const ranks = suitRanks[suit];
    // A flush exists when there are at least 5 set bits in the rank mask.
    // We detect this cheaply: if clearing the bottom 4 bits still leaves something set.
    // More precisely: subtract bits one by one — but fastest is just to check popcount >= 5.
    // We use the same countBits trick from index.js inline here for speed:
    const bits =
      ranks - ((ranks >>> 1) & 0xdb6db6db) - ((ranks >>> 2) & 0x49249249);
    const count = ((bits + (bits >>> 3)) & 0xc71c71c7) % 63;

    if (count >= 5) {
      // Take the top 5 ranked cards in this suit (highest ranks win)
      const best5 = topBits(ranks, 5);
      // Look up in the existing flushes[] table — same index as 5-card flush bitmask
      return flushes[best5];
    }
  }

  return 0; // no flush
};

// ─── STRAIGHT DETECTION ──────────────────────────────────────────────────────

// OR all 7 rank bitmasks together into one 13-bit field.
// Then slide a 5-bit window (0b11111 = 0x1F) across it looking for 5 consecutive set bits.
// The wheel (A-2-3-4-5) wraps the Ace bit (bit 12) around to below bit 0.
// Straight ranks in the fiveUniqueCards table run from rank 1609 (A-high) down to 1599 (5-high).

exports.straightRank = hand => {
  // Collect all rank bits across 7 cards
  let rankMask = 0;
  for (const card of hand) rankMask |= (card >>> 16) & 0x1fff;

  // Slide a 5-wide window from the top (Ace-high) down
  // Bit 12 = Ace, bit 8 = Ten, ..., bit 0 = Two
  // A-K-Q-J-T = bits 12,11,10,9,8 → window = 0x1F00 >> 0... let's think in terms of shift:
  // We check positions 12 down to 4 for a 5-bit run, then the wheel separately

  for (let top = 12; top >= 4; top--) {
    const window = 0x1f << (top - 4);
    if ((rankMask & window) === window) {
      // Map top card rank to straight rank value:
      // top=12 (A-high) → 1600, top=11 (K-high) → 1601 ... top=4 (6-high) → 1608
      // top=3 would be wheel (5-high) → 1609, handled below
      // fiveUniqueCards straight ranks: 1609 (wheel) … 1600 (A-high)
      // But wait — we want the lowest rank NUMBER for the best straight,
      // and rank 1600 = A-high straight (best), 1609 = wheel (worst straight).
      // So: rank = 1609 - ( top - 3 ) = 1612 - top
      return 1612 - top;
    }
  }

  // Wheel: A-2-3-4-5 — Ace (bit 12) plays low, need bits 0-3 (Two through Five) all set
  if (rankMask & (1 << 12) && (rankMask & 0xf) === 0xf) return 1609; // wheel = worst straight (5-high)

  return 0; // no straight
};

// ─── PAIR / TRIPS / QUADS DETECTION (PURE BITMASK) ───────────────────────────

// Four cascading accumulators classify every rank in one pass (see buildRankMasks below).
// We then pick the best 5-card combination from those buckets — no combinatorics needed —
// and feed it into the existing prime-product → findFast → hashValues[] lookup path.
const findFast = u => {
  u += 0xe91aaa35;
  u ^= u >>> 16;
  u += u << 8;
  u ^= u >>> 4;
  const a = (u + (u << 2)) >>> 19;
  return a ^ hashAdjust[(u >>> 8) & 0x1ff];
};

// rankPrimes[0] = 2 (rank index 0 = Two), ..., rankPrimes[12] = 41 (Ace)
const rankPrimes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41];

// Build rank category masks in one pass over 7 cards using 4 accumulators.
// Each accumulator A_n has a bit set if that rank has appeared at least n times.
// The cascade works right-to-left: each new card promotes bits up the chain.
// After the loop:
//   atLeastOne   = ranks seen 1+ times
//   atLeastTwo   = ranks seen 2+ times
//   atLeastThree = ranks seen 3+ times
//   atLeastFour  = ranks seen 4 times (max possible in a standard deck)
// From these we derive exact-count buckets by differencing.
const buildRankMasks = hand => {
  let atLeastOne = 0,
    atLeastTwo = 0,
    atLeastThree = 0,
    atLeastFour = 0;
  for (const card of hand) {
    const r = (card >>> 16) & 0x1fff; // this card's rank bit
    atLeastFour |= atLeastThree & r;
    atLeastThree |= atLeastTwo & r;
    atLeastTwo |= atLeastOne & r;
    atLeastOne |= r;
  }
  // Exact-count buckets (a rank can only be in one):
  const quads = atLeastFour; // exactly 4 (can't have 5 of a rank)
  const trips = atLeastThree & ~atLeastFour; // exactly 3
  const pairs = atLeastTwo & ~atLeastThree; // exactly 2
  const singles = atLeastOne & ~atLeastTwo; // exactly 1
  return {quads, trips, pairs, singles};
};

// Lookup a non-flush/non-straight hand by its 5-card prime product
const hashLookup = primeProd => hashValues[findFast(primeProd)];

// Split a multi-bit mask into an array of single-bit masks, one per set bit
const splitBits = mask => {
  const bits = [];
  while (mask) {
    const lowest = mask & -mask; // isolate lowest set bit
    bits.push(lowest);
    mask &= mask - 1; // clear lowest set bit
  }
  return bits;
};

// Build the prime product for a hand described by category masks.
// Each rank prime is raised to the power of how many times it appears (1–4).
// e.g. quads = prime^4, trips = prime^3, pair = prime^2, single = prime^1
const buildPrimeProduct = (...rankGroups) => {
  // rankGroups is an array of [mask, count] pairs
  // e.g. buildPrimeProduct( [quadMask, 4], [kickerMask, 1] )
  let product = 1;
  for (const [mask, count] of rankGroups) {
    for (const bit of splitBits(mask)) {
      const rankIndex = 31 - Math.clz32(bit); // which rank bit is set
      product *= rankPrimes[rankIndex] ** count;
    }
  }
  return product;
};

// Given rank category masks, assemble the best 5-card hand rank.
// Priority: quads > full house > trips > two pair > pair > high card.
// topBits(mask, n) picks the n highest-ranked cards from a mask.
exports.pairRank = hand => {
  const {quads, trips, pairs, singles} = buildRankMasks(hand);

  if (quads) {
    // Four of a kind + highest available kicker
    const kicker = topBits(trips | pairs | singles, 1);
    return hashLookup(buildPrimeProduct([quads, 4], [kicker, 1]));
  }

  if (trips && trips & (trips - 1)) {
    // Two sets of trips → full house: best trips + second trips used as pair
    const bestTrip = topBits(trips, 1);
    const pairTrips = trips & ~bestTrip;
    return hashLookup(buildPrimeProduct([bestTrip, 3], [pairTrips, 2]));
  }

  if (trips && pairs) {
    // Full house: best trips + best available pair
    const bestTrip = topBits(trips, 1);
    const bestPair = topBits(pairs, 1);
    return hashLookup(buildPrimeProduct([bestTrip, 3], [bestPair, 2]));
  }

  if (trips) {
    // Three of a kind + 2 best kickers (all kickers are singles here)
    const kickers = topBits(singles, 2);
    return hashLookup(buildPrimeProduct([trips, 3], [kickers, 1]));
  }

  if (pairs && pairs & (pairs - 1)) {
    // Two or more pairs — pick best two, then best kicker from remainder
    const bestTwo = topBits(pairs, 2);
    const kicker = topBits((pairs & ~bestTwo) | singles, 1);
    return hashLookup(buildPrimeProduct([bestTwo, 2], [kicker, 1]));
  }

  if (pairs) {
    // One pair + 3 best kickers
    const kickers = topBits(singles, 3);
    return hashLookup(buildPrimeProduct([pairs, 2], [kickers, 1]));
  }

  // High card: 5+ unique ranks, no duplicates — use fiveUniqueCards table directly.
  // OR the top 5 rank bits into a bitmask and index the table, just like the 5-card evaluator.
  const best5mask = topBits(singles, 5);
  return fiveUniqueCards[best5mask];
};

// ─── MAIN 7-CARD EVALUATOR ───────────────────────────────────────────────────

// Evaluate the best 5-card hand from 7 cards, pure bitmask, no combinatorics.
// Returns a rank integer (1 = royal flush, 7462 = worst high card).
exports.handRank = hand => {
  // 1. Check for flush (and straight flush within it)
  const flushRank = exports.flushRank(hand);
  if (flushRank) return flushRank; // straight flush ranks ≤ 10, flushes ≤ 1599

  // 2. Check for straight
  const straightRank = exports.straightRank(hand);

  // 3. Evaluate pair/trips/quads
  const pairRank = exports.pairRank(hand);

  // Return whichever is better (lower rank number = better hand)
  // A straight (1600–1609) beats trips (1610–7462 range for non-pair hands)
  if (straightRank && straightRank < pairRank) return straightRank;
  return pairRank;
};

// String label
exports.handValue = hand => {
  const rank = exports.handRank(hand);
  if (rank > 6185) return "High card";
  else if (rank > 3325) return "One pair";
  else if (rank > 2467) return "Two pair";
  else if (rank > 1609) return "Three of a kind";
  else if (rank > 1599) return "Straight";
  else if (rank > 322) return "Flush";
  else if (rank > 166) return "Full house";
  else if (rank > 10) return "Four of a kind";
  else return "Straight flush";
};
