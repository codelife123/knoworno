import {
  HEART_REFILL_MS,
  applyAnswer,
  buildDeck,
  completeRound,
  createFreshState,
  cumulativeXpForLevel,
  grantMockAdHeart,
  levelInfo,
  localDateKey,
  msUntilNextHeart,
  pickRemovedOption,
  purchaseHint,
  refillHearts,
  sanitizeState,
  shuffledOptions,
  tick,
  weekStartKey,
  xpRequiredForLevel,
  type GameState,
} from '@/lib/game-engine';

// Local-time constructors so tests are timezone-independent.
// 2026-12-28 is a Monday.
const mon = new Date(2026, 11, 28, 12, 0, 0);
const tue = new Date(2026, 11, 29, 12, 0, 0);
const wed = new Date(2026, 11, 30, 12, 0, 0);
const nextMon = new Date(2027, 0, 4, 12, 0, 0);

function fresh(now: Date = mon): GameState {
  return createFreshState(now);
}

describe('fresh profile', () => {
  it('starts Level 1 Tourist, 0 XP, 100 welcome coins, 3 hearts, streak 0, LK', () => {
    const s = fresh();
    expect(s.xp).toBe(0);
    expect(s.coins).toBe(100);
    expect(s.hearts).toBe(3);
    expect(s.streak).toBe(0);
    expect(s.countryCode).toBe('LK');
    expect(s.ageGroup).toBeNull();
    expect(levelInfo(s.xp)).toMatchObject({ level: 1, title: 'Tourist', xpIntoLevel: 0 });
  });
});

describe('scoring', () => {
  it('Yes+correct: +100 score, +50 XP, +10 coins, no heart loss', () => {
    const r = applyAnswer(fresh(), { faceId: 'a', claimedKnow: true, pickedName: 'A', correctName: 'A' }, mon);
    expect(r.outcome).toBe('yes-correct');
    expect(r.state.totalScore).toBe(100);
    expect(r.state.xp).toBe(50);
    expect(r.state.weeklyXp).toBe(50);
    expect(r.state.coins).toBe(110);
    expect(r.state.hearts).toBe(3);
  });

  it('Yes+wrong: 0 rewards, -1 heart, refill timer starts', () => {
    const r = applyAnswer(fresh(), { faceId: 'a', claimedKnow: true, pickedName: 'B', correctName: 'A' }, mon);
    expect(r.outcome).toBe('yes-wrong');
    expect(r.state.totalScore).toBe(0);
    expect(r.state.xp).toBe(0);
    expect(r.state.coins).toBe(100);
    expect(r.state.hearts).toBe(2);
    expect(r.state.heartsAnchorAt).toBe(mon.getTime());
  });

  it('No: +10 score, 0 XP/coins, no heart loss', () => {
    const r = applyAnswer(fresh(), { faceId: 'a', claimedKnow: false, pickedName: null, correctName: 'A' }, mon);
    expect(r.outcome).toBe('no');
    expect(r.state.totalScore).toBe(10);
    expect(r.state.xp).toBe(0);
    expect(r.state.coins).toBe(100);
    expect(r.state.hearts).toBe(3);
  });

  it('repeat face earns full rewards but only first attempt is recorded', () => {
    const first = applyAnswer(fresh(), { faceId: 'a', claimedKnow: false, pickedName: null, correctName: 'A' }, mon);
    expect(first.isFirstAttempt).toBe(true);
    const second = applyAnswer(first.state, { faceId: 'a', claimedKnow: true, pickedName: 'A', correctName: 'A' }, mon);
    expect(second.isFirstAttempt).toBe(false);
    expect(second.xpDelta).toBe(50);
    expect(second.state.firstAttempts['a'].outcome).toBe('no');
    expect(second.state.seenFaceIds).toEqual(['a']);
  });
});

describe('hearts refill', () => {
  it('refills 1 per 30 min and preserves the remainder', () => {
    const hurt = applyAnswer(fresh(), { faceId: 'a', claimedKnow: true, pickedName: 'B', correctName: 'A' }, mon).state;
    const almost = refillHearts(hurt, mon.getTime() + HEART_REFILL_MS - 1);
    expect(almost.hearts).toBe(2);
    const later = refillHearts(hurt, mon.getTime() + HEART_REFILL_MS + 5 * 60 * 1000);
    expect(later.hearts).toBe(3);
    expect(later.heartsAnchorAt).toBeNull();
  });

  it('partial progress survives: anchor advances by whole intervals only', () => {
    let s: GameState = { ...fresh(), hearts: 0, heartsAnchorAt: mon.getTime() };
    s = refillHearts(s, mon.getTime() + HEART_REFILL_MS + 10 * 60 * 1000);
    expect(s.hearts).toBe(1);
    expect(s.heartsAnchorAt).toBe(mon.getTime() + HEART_REFILL_MS);
    expect(msUntilNextHeart(s, mon.getTime() + HEART_REFILL_MS + 10 * 60 * 1000)).toBe(20 * 60 * 1000);
  });

  it('caps at 3 and losing another heart does not reset a running timer', () => {
    let s = applyAnswer(fresh(), { faceId: 'a', claimedKnow: true, pickedName: 'B', correctName: 'A' }, mon).state;
    const tenMinLater = new Date(mon.getTime() + 10 * 60 * 1000);
    s = applyAnswer(s, { faceId: 'b', claimedKnow: true, pickedName: 'X', correctName: 'B' }, tenMinLater).state;
    expect(s.hearts).toBe(1);
    expect(s.heartsAnchorAt).toBe(mon.getTime());
    const full = refillHearts(s, mon.getTime() + 10 * HEART_REFILL_MS);
    expect(full.hearts).toBe(3);
  });

  it('clock moving backwards grants nothing', () => {
    const s: GameState = { ...fresh(), hearts: 1, heartsAnchorAt: mon.getTime() };
    expect(refillHearts(s, mon.getTime() - HEART_REFILL_MS).hearts).toBe(1);
  });

  it('mock ad heart adds 1, capped at max', () => {
    const s: GameState = { ...fresh(), hearts: 0, heartsAnchorAt: mon.getTime() };
    expect(grantMockAdHeart(s, mon.getTime()).hearts).toBe(1);
    expect(grantMockAdHeart(fresh(), mon.getTime()).hearts).toBe(3);
  });
});

describe('hints', () => {
  it('deducts 50 coins immediately for each paid hint', () => {
    const a = purchaseHint(fresh(), 'remove-one', mon);
    expect(a.ok).toBe(true);
    expect(a.state.coins).toBe(50);
    const b = purchaseHint(a.state, 'first-letter', mon);
    expect(b.ok).toBe(true);
    expect(b.state.coins).toBe(0);
  });

  it('refuses when coins are insufficient and never goes negative', () => {
    const poor: GameState = { ...fresh(), coins: 49 };
    const r = purchaseHint(poor, 'remove-one', mon);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('insufficient-coins');
    expect(r.state.coins).toBe(49);
  });

  it('remove-one never eliminates the correct name', () => {
    for (let i = 0; i < 50; i++) {
      const removed = pickRemovedOption(['A', 'B', 'C'], 'A', () => i / 50);
      expect(removed).not.toBe('A');
      expect(['B', 'C']).toContain(removed);
    }
  });
});

describe('levels', () => {
  it('rising thresholds: 200, 300, 400…', () => {
    expect(xpRequiredForLevel(1)).toBe(200);
    expect(xpRequiredForLevel(2)).toBe(300);
    expect(cumulativeXpForLevel(3)).toBe(500);
  });

  it('derives level/title/progress from cumulative XP', () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, title: 'Tourist' });
    expect(levelInfo(199).level).toBe(1);
    expect(levelInfo(200)).toMatchObject({ level: 2, xpIntoLevel: 0, xpForNextLevel: 300 });
    expect(levelInfo(cumulativeXpForLevel(5))).toMatchObject({ level: 5, title: 'Explorer' });
    expect(levelInfo(cumulativeXpForLevel(10)).title).toBe('Globetrotter');
    expect(levelInfo(cumulativeXpForLevel(20)).title).toBe('World Citizen');
  });

  it('reports level-up on answer', () => {
    const near: GameState = { ...fresh(), xp: 180 };
    const r = applyAnswer(near, { faceId: 'a', claimedKnow: true, pickedName: 'A', correctName: 'A' }, mon);
    expect(r.leveledUp).toBe(true);
    expect(levelInfo(r.state.xp).level).toBe(2);
  });
});

describe('streak + weekly reset', () => {
  it('completing a round: same day once, yesterday +1, gap resets to 1', () => {
    let s = completeRound(fresh(mon), mon);
    expect(s.streak).toBe(1);
    s = completeRound(s, mon);
    expect(s.streak).toBe(1);
    expect(s.roundsCompleted).toBe(2);
    s = completeRound(s, tue);
    expect(s.streak).toBe(2);
    s = completeRound(s, new Date(2027, 0, 2, 12)); // gap after Wed/Thu/Fri
    expect(s.streak).toBe(1);
    expect(s.lastCompletedDate).toBe('2027-01-02');
    void wed;
  });

  it('week starts Monday; weekly XP resets next week, not mid-week', () => {
    expect(weekStartKey(mon)).toBe('2026-12-28');
    expect(weekStartKey(new Date(2027, 0, 3, 12))).toBe('2026-12-28'); // Sunday
    let s = applyAnswer(fresh(mon), { faceId: 'a', claimedKnow: true, pickedName: 'A', correctName: 'A' }, mon).state;
    expect(s.weeklyXp).toBe(50);
    s = tick(s, tue);
    expect(s.weeklyXp).toBe(50);
    s = tick(s, nextMon);
    expect(s.weeklyXp).toBe(0);
    expect(s.weekStartDate).toBe(localDateKey(nextMon));
    expect(s.xp).toBe(50); // cumulative XP untouched
  });
});

describe('deck', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  it('daily deck is stable for the date and contains every face once', () => {
    const one = buildDeck(ids, 'daily', 'session-1', mon);
    const two = buildDeck(ids, 'daily', 'session-2', new Date(2026, 11, 28, 23, 59));
    expect(one).toEqual(two);
    expect([...one].sort()).toEqual(ids);
    expect(buildDeck(ids, 'daily', 'x', tue)).not.toEqual(one);
  });

  it('tour deck depends on session seed', () => {
    expect(buildDeck(ids, 'tour', 's1', mon)).toEqual(buildDeck(ids, 'tour', 's1', tue));
    expect([...buildDeck(ids, 'tour', 's1', mon)].sort()).toEqual(ids);
  });

  it('options shuffle keeps correct + distractors', () => {
    const opts = shuffledOptions('A', ['B', 'C'], 'seed');
    expect([...opts].sort()).toEqual(['A', 'B', 'C']);
    expect(shuffledOptions('A', ['B', 'C'], 'seed')).toEqual(opts);
  });
});

describe('sanitize / migration', () => {
  it('corrupt or unknown-version payloads fall back to fresh', () => {
    expect(sanitizeState(null, mon).coins).toBe(100);
    expect(sanitizeState('junk', mon).xp).toBe(0);
    expect(sanitizeState({ version: 99, xp: 5000 }, mon).xp).toBe(0);
  });

  it('clamps out-of-range fields and drops invalid attempts', () => {
    const s = sanitizeState(
      {
        ...fresh(),
        xp: -50,
        coins: 12.9,
        hearts: 99,
        seenFaceIds: ['a', 'a', 42],
        firstAttempts: {
          a: { outcome: 'no', claimedKnow: false, pickedName: null, attemptedAt: mon.toISOString() },
          b: { outcome: 'bogus' },
        },
      },
      mon,
    );
    expect(s.xp).toBe(0);
    expect(s.coins).toBe(12);
    expect(s.hearts).toBe(3);
    expect(s.seenFaceIds).toEqual(['a']);
    expect(Object.keys(s.firstAttempts)).toEqual(['a']);
  });

  it('round-trips a valid state', () => {
    const played = applyAnswer(fresh(), { faceId: 'a', claimedKnow: true, pickedName: 'A', correctName: 'A' }, mon).state;
    const restored = sanitizeState(JSON.parse(JSON.stringify(played)), mon);
    expect(restored).toEqual(played);
  });
});
