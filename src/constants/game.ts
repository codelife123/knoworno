/**
 * Approved KnowOrNo scoring/economy constants (2026-12-28).
 * Phase 1 only records these values; game logic lands in Phase 3 and
 * XP/coins/hearts will be applied server-side in Phase 4.
 */
export const GAME = {
  roundLength: 10,
  nameOptions: 3,
  /** Minimum first attempts before recognition/name percentages are shown. */
  statsMinSampleSize: 30,
  hearts: {
    max: 3,
    refillMinutes: 30,
  },
  scoring: {
    yesCorrect: { score: 100, xp: 50, coins: 10, heartsDelta: 0 },
    yesWrong: { score: 0, xp: 0, coins: 0, heartsDelta: -1 },
    no: { score: 10, xp: 0, coins: 0, heartsDelta: 0 },
  },
  hintCosts: {
    categoryOrCountry: 0,
    removeOneWrongName: 50,
    firstLetter: 50,
  },
} as const;
