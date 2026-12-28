import { GAME } from '@/constants/game';
import type { AgeGroup, AttemptOutcome } from '@/types';

/**
 * Phase 3 pure game engine. No React, no storage, no Date.now() inside
 * transitions — callers pass `now` so every rule is unit-testable and the
 * same logic can move server-side in Phase 4 (apply_game_result RPC).
 *
 * Local clock is a stand-in only; hearts refill / weekly reset / streak
 * will use server time in Phase 4.
 */

export const GAME_STATE_VERSION = 1;
export const HEART_REFILL_MS = GAME.hearts.refillMinutes * 60 * 1000;

export interface FirstAttempt {
  outcome: AttemptOutcome;
  claimedKnow: boolean;
  pickedName: string | null;
  attemptedAt: string; // ISO
}

export interface GameState {
  version: typeof GAME_STATE_VERSION;
  countryCode: string;
  ageGroup: AgeGroup | null;
  /** Cumulative XP. Level/title/progress are derived, never stored. */
  xp: number;
  coins: number;
  hearts: number;
  /**
   * Anchor for the refill timer: the moment the current 30-min interval
   * started. Null when hearts are full. Losing a heart while a timer is
   * already running does NOT reset this anchor.
   */
  heartsAnchorAt: number | null;
  streak: number;
  /** Local YYYY-MM-DD of last completed round, or null. */
  lastCompletedDate: string | null;
  weeklyXp: number;
  /** Local YYYY-MM-DD of the Monday starting the current week. */
  weekStartDate: string;
  seenFaceIds: string[];
  firstAttempts: Record<string, FirstAttempt>;
  roundsCompleted: number;
  totalScore: number;
}

export function createFreshState(now: Date): GameState {
  return {
    version: GAME_STATE_VERSION,
    countryCode: 'LK',
    ageGroup: null,
    xp: 0,
    coins: 100, // welcome coins so a 50-coin hint is testable early
    hearts: GAME.hearts.max,
    heartsAnchorAt: null,
    streak: 0,
    lastCompletedDate: null,
    weeklyXp: 0,
    weekStartDate: weekStartKey(now),
    seenFaceIds: [],
    firstAttempts: {},
    roundsCompleted: 0,
    totalScore: 0,
  };
}

/* ---------------- dates (local) ---------------- */

export function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Monday (local) of the week containing `d`, as YYYY-MM-DD. */
export function weekStartKey(d: Date): string {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = copy.getDay(); // 0 Sun … 6 Sat
  const sinceMonday = (dow + 6) % 7;
  copy.setDate(copy.getDate() - sinceMonday);
  return localDateKey(copy);
}

function parseDateKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Whole days from a to b (b - a), local calendar days. */
export function daysBetween(aKey: string, bKey: string): number | null {
  const a = parseDateKey(aKey);
  const b = parseDateKey(bKey);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

/* ---------------- levels ---------------- */

/** XP needed to go from `level` to `level + 1`. Provisional curve. */
export function xpRequiredForLevel(level: number): number {
  return 200 + (Math.max(1, level) - 1) * 100;
}

/** Cumulative XP at which `level` starts. Level 1 starts at 0. */
export function cumulativeXpForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpRequiredForLevel(l);
  return total;
}

export type Title = 'Tourist' | 'Explorer' | 'Globetrotter' | 'World Citizen';

export function titleForLevel(level: number): Title {
  if (level >= 20) return 'World Citizen';
  if (level >= 10) return 'Globetrotter';
  if (level >= 5) return 'Explorer';
  return 'Tourist';
}

export interface LevelInfo {
  level: number;
  title: Title;
  /** XP earned inside the current level. */
  xpIntoLevel: number;
  /** XP needed to finish the current level. */
  xpForNextLevel: number;
  /** 0-1 progress through the current level. */
  progress: number;
}

export function levelInfo(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let remaining = xp;
  while (remaining >= xpRequiredForLevel(level)) {
    remaining -= xpRequiredForLevel(level);
    level++;
  }
  const required = xpRequiredForLevel(level);
  return {
    level,
    title: titleForLevel(level),
    xpIntoLevel: remaining,
    xpForNextLevel: required,
    progress: required === 0 ? 0 : remaining / required,
  };
}

/* ---------------- hearts ---------------- */

/**
 * Apply elapsed refill time. Preserves the remainder: the anchor advances
 * by whole intervals only, so partial progress toward the next heart is
 * never lost. Future anchors (clock moved back) grant nothing.
 */
export function refillHearts(state: GameState, nowMs: number): GameState {
  if (state.hearts >= GAME.hearts.max) {
    return state.heartsAnchorAt === null ? state : { ...state, heartsAnchorAt: null };
  }
  if (state.heartsAnchorAt === null) {
    return { ...state, heartsAnchorAt: nowMs };
  }
  const elapsed = nowMs - state.heartsAnchorAt;
  if (elapsed < HEART_REFILL_MS) return state;
  const gained = Math.floor(elapsed / HEART_REFILL_MS);
  const hearts = Math.min(GAME.hearts.max, state.hearts + gained);
  const anchor =
    hearts >= GAME.hearts.max ? null : state.heartsAnchorAt + gained * HEART_REFILL_MS;
  return { ...state, hearts, heartsAnchorAt: anchor };
}

/** Milliseconds until the next heart, or null when full. */
export function msUntilNextHeart(state: GameState, nowMs: number): number | null {
  if (state.hearts >= GAME.hearts.max || state.heartsAnchorAt === null) return null;
  return Math.max(0, state.heartsAnchorAt + HEART_REFILL_MS - nowMs);
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function loseHeart(state: GameState, nowMs: number): GameState {
  const hearts = Math.max(0, state.hearts - 1);
  // Timer starts when dropping below full; an existing timer keeps running.
  const anchor = state.heartsAnchorAt ?? nowMs;
  return { ...state, hearts, heartsAnchorAt: hearts >= GAME.hearts.max ? null : anchor };
}

/** Mock rewarded ad (Phase 5 = real AdMob). +1 heart, capped. */
export function grantMockAdHeart(state: GameState, nowMs: number): GameState {
  const refilled = refillHearts(state, nowMs);
  if (refilled.hearts >= GAME.hearts.max) return refilled;
  const hearts = refilled.hearts + 1;
  return {
    ...refilled,
    hearts,
    heartsAnchorAt: hearts >= GAME.hearts.max ? null : refilled.heartsAnchorAt,
  };
}

/* ---------------- weekly ---------------- */

/** Reset weekly XP when the stored week is not the current week. */
export function applyWeeklyReset(state: GameState, now: Date): GameState {
  const current = weekStartKey(now);
  if (state.weekStartDate === current) return state;
  // Future stored week (clock moved back): keep data, don't wipe.
  if (state.weekStartDate > current) return state;
  return { ...state, weeklyXp: 0, weekStartDate: current };
}

/** Time-based maintenance applied on load / foreground / before actions. */
export function tick(state: GameState, now: Date): GameState {
  return applyWeeklyReset(refillHearts(state, now.getTime()), now);
}

/* ---------------- answers ---------------- */

export interface AnswerResult {
  state: GameState;
  outcome: AttemptOutcome;
  scoreDelta: number;
  xpDelta: number;
  coinsDelta: number;
  isFirstAttempt: boolean;
  leveledUp: boolean;
}

export function outcomeFor(claimedKnow: boolean, pickedName: string | null, correctName: string): AttemptOutcome {
  if (!claimedKnow) return 'no';
  return pickedName === correctName ? 'yes-correct' : 'yes-wrong';
}

/**
 * Apply one answer immediately (persisted by caller). Repeat faces earn
 * full rewards; only the first attempt is recorded for stats/seen.
 */
export function applyAnswer(
  state: GameState,
  input: { faceId: string; claimedKnow: boolean; pickedName: string | null; correctName: string },
  now: Date,
): AnswerResult {
  let next = tick(state, now);
  const outcome = outcomeFor(input.claimedKnow, input.pickedName, input.correctName);
  const delta =
    outcome === 'yes-correct'
      ? GAME.scoring.yesCorrect
      : outcome === 'yes-wrong'
        ? GAME.scoring.yesWrong
        : GAME.scoring.no;

  const levelBefore = levelInfo(next.xp).level;
  const isFirstAttempt = !(input.faceId in next.firstAttempts);

  next = {
    ...next,
    xp: next.xp + delta.xp,
    weeklyXp: next.weeklyXp + delta.xp,
    coins: Math.max(0, next.coins + delta.coins),
    totalScore: next.totalScore + delta.score,
    seenFaceIds: next.seenFaceIds.includes(input.faceId)
      ? next.seenFaceIds
      : [...next.seenFaceIds, input.faceId],
    firstAttempts: isFirstAttempt
      ? {
          ...next.firstAttempts,
          [input.faceId]: {
            outcome,
            claimedKnow: input.claimedKnow,
            pickedName: input.pickedName,
            attemptedAt: now.toISOString(),
          },
        }
      : next.firstAttempts,
  };
  if (delta.heartsDelta < 0) next = loseHeart(next, now.getTime());

  return {
    state: next,
    outcome,
    scoreDelta: delta.score,
    xpDelta: delta.xp,
    coinsDelta: delta.coins,
    isFirstAttempt,
    leveledUp: levelInfo(next.xp).level > levelBefore,
  };
}

/* ---------------- hints ---------------- */

export type PaidHint = 'remove-one' | 'first-letter';

export function hintCost(hint: PaidHint): number {
  return hint === 'remove-one' ? GAME.hintCosts.removeOneWrongName : GAME.hintCosts.firstLetter;
}

export interface HintResult {
  state: GameState;
  ok: boolean;
  reason?: 'insufficient-coins';
}

/** Deduct a paid hint immediately. Coins never go negative. */
export function purchaseHint(state: GameState, hint: PaidHint, now: Date): HintResult {
  const next = tick(state, now);
  const cost = hintCost(hint);
  if (next.coins < cost) return { state: next, ok: false, reason: 'insufficient-coins' };
  return { state: { ...next, coins: next.coins - cost }, ok: true };
}

/** Pick which wrong option a remove-one hint eliminates. Never the correct name. */
export function pickRemovedOption(options: string[], correctName: string, rng: () => number): string | null {
  const wrong = options.filter((o) => o !== correctName);
  if (wrong.length === 0) return null;
  return wrong[Math.min(wrong.length - 1, Math.floor(rng() * wrong.length))];
}

/* ---------------- round completion / streak ---------------- */

/**
 * Completing a round counts for the daily streak (local date):
 * same day = no change, yesterday = +1, older/never = reset to 1.
 * Future lastCompletedDate (clock moved back) leaves the streak alone.
 */
export function completeRound(state: GameState, now: Date): GameState {
  let next = tick(state, now);
  const today = localDateKey(now);
  let streak = next.streak;
  if (next.lastCompletedDate === today) {
    // already counted today
  } else if (next.lastCompletedDate && daysBetween(next.lastCompletedDate, today) === 1) {
    streak = next.streak + 1;
  } else if (next.lastCompletedDate && (daysBetween(next.lastCompletedDate, today) ?? 0) < 0) {
    // clock moved backwards — don't punish or double-count
    return { ...next, roundsCompleted: next.roundsCompleted + 1 };
  } else {
    streak = 1;
  }
  next = {
    ...next,
    streak,
    lastCompletedDate: today,
    roundsCompleted: next.roundsCompleted + 1,
  };
  return next;
}

/* ---------------- deck ---------------- */

/** Deterministic string hash (FNV-1a) for seeds. */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 PRNG. */
export function seededRng(seed: string): () => number {
  let a = hashSeed(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export type PlayMode = 'tour' | 'daily' | 'country';

/**
 * Deck order for a round. Daily is stable for the local date; tour/country
 * shuffle per session seed. Returns face ids.
 */
export function buildDeck(faceIds: readonly string[], mode: PlayMode, sessionSeed: string, now: Date): string[] {
  const seed = mode === 'daily' ? `daily-${localDateKey(now)}` : `${mode}-${sessionSeed}`;
  return shuffle(faceIds, seededRng(seed));
}

/** Shuffled name options for a face within a session (stable per seed). */
export function shuffledOptions(correctName: string, distractors: readonly string[], seed: string): string[] {
  return shuffle([correctName, ...distractors], seededRng(seed));
}

/* ---------------- validation / migration ---------------- */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/**
 * Validate/migrate persisted JSON. Unknown/corrupt shapes fall back to a
 * fresh state rather than crashing; known fields are clamped to sane ranges.
 */
export function sanitizeState(raw: unknown, now: Date): GameState {
  const fresh = createFreshState(now);
  if (!isRecord(raw)) return fresh;
  if (raw.version !== GAME_STATE_VERSION) return fresh;

  const firstAttempts: Record<string, FirstAttempt> = {};
  if (isRecord(raw.firstAttempts)) {
    for (const [faceId, value] of Object.entries(raw.firstAttempts)) {
      if (
        isRecord(value) &&
        (value.outcome === 'yes-correct' || value.outcome === 'yes-wrong' || value.outcome === 'no') &&
        typeof value.claimedKnow === 'boolean' &&
        (typeof value.pickedName === 'string' || value.pickedName === null) &&
        typeof value.attemptedAt === 'string'
      ) {
        firstAttempts[faceId] = {
          outcome: value.outcome,
          claimedKnow: value.claimedKnow,
          pickedName: value.pickedName,
          attemptedAt: value.attemptedAt,
        };
      }
    }
  }

  const seen = Array.isArray(raw.seenFaceIds)
    ? raw.seenFaceIds.filter((v): v is string => typeof v === 'string')
    : [];

  const state: GameState = {
    version: GAME_STATE_VERSION,
    countryCode: typeof raw.countryCode === 'string' && raw.countryCode ? raw.countryCode : fresh.countryCode,
    ageGroup:
      raw.ageGroup === '13-17' || raw.ageGroup === '18-24' || raw.ageGroup === '25-34' ||
      raw.ageGroup === '35-44' || raw.ageGroup === '45+'
        ? raw.ageGroup
        : null,
    xp: Math.max(0, Math.floor(num(raw.xp, 0))),
    coins: Math.max(0, Math.floor(num(raw.coins, fresh.coins))),
    hearts: Math.min(GAME.hearts.max, Math.max(0, Math.floor(num(raw.hearts, GAME.hearts.max)))),
    heartsAnchorAt:
      typeof raw.heartsAnchorAt === 'number' && Number.isFinite(raw.heartsAnchorAt)
        ? raw.heartsAnchorAt
        : null,
    streak: Math.max(0, Math.floor(num(raw.streak, 0))),
    lastCompletedDate:
      typeof raw.lastCompletedDate === 'string' && parseDateKey(raw.lastCompletedDate)
        ? raw.lastCompletedDate
        : null,
    weeklyXp: Math.max(0, Math.floor(num(raw.weeklyXp, 0))),
    weekStartDate:
      typeof raw.weekStartDate === 'string' && parseDateKey(raw.weekStartDate)
        ? raw.weekStartDate
        : fresh.weekStartDate,
    seenFaceIds: [...new Set(seen)],
    firstAttempts,
    roundsCompleted: Math.max(0, Math.floor(num(raw.roundsCompleted, 0))),
    totalScore: Math.max(0, Math.floor(num(raw.totalScore, 0))),
  };
  return tick(state, now);
}
