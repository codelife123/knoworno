import { mapProfileRow, type ServerProfile } from '@/lib/auth-helpers';
import { supabase } from '@/lib/supabase';
import type { AttemptOutcome, PersonCategory } from '@/types';

/**
 * Phase 4B server gameplay client. All economy changes happen in
 * Supabase RPCs; this module only sends answers/hint requests and maps
 * server snapshots. Local demo mode keeps using game-engine.ts.
 */

export type ServerPlayMode = 'tour' | 'daily' | 'country';

export interface ServerFace {
  personId: string;
  position: number;
  initials: string;
  countryCode: string;
  countryName: string;
  category: PersonCategory;
  hint: string;
  imageUrl: string | null;
  options: string[];
  answered: boolean;
}

export interface ServerRound {
  sessionId: string;
  mode: ServerPlayMode;
  packId: string | null;
  status: 'active' | 'completed' | 'abandoned';
  isPractice: boolean;
  dailyDate: string | null;
  score: number;
  correctCount: number;
  recognizedCount: number;
  answeredCount: number;
  xpEarned: number;
  coinsEarned: number;
  totalFaces: number;
  faces: ServerFace[];
}

export interface FaceStatsSegment {
  sampleSize: number;
  recognitionRate: number | null;
  nameRate: number | null;
  faceOnlyRate: number | null;
}

export interface ServerFaceStats {
  personId: string;
  minSampleSize: number;
  global: FaceStatsSegment;
  country: FaceStatsSegment & { countryCode: string | null };
}

export interface AnswerSnapshot {
  sessionId: string;
  personId: string;
  outcome: AttemptOutcome;
  correctName: string;
  hint: string;
  pickedName: string | null;
  claimedKnow: boolean;
  isFirstAttempt: boolean;
  isPractice: boolean;
  scoreDelta: number;
  xpDelta: number;
  coinsDelta: number;
  heartsDelta: number;
  profile: ServerProfile | null;
  round: ServerRound | null;
  stats: ServerFaceStats | null;
}

export interface HintSnapshot {
  hintType: 'remove-one' | 'first-letter';
  costCoins: number;
  removedOption: string | null;
  firstLetter: string | null;
  profile: ServerProfile | null;
}

export interface HomePack {
  packId: string;
  name: string;
  countryCode: string;
  flagEmoji: string;
  peopleCount: number;
  seenCount: number;
  playable: boolean;
  progress: number;
}

export interface HomeState {
  profile: ServerProfile | null;
  packs: HomePack[];
  daily: {
    dailyDate: string | null;
    scoredStatus: 'active' | 'completed' | null;
    practiceAvailable: boolean;
  };
}

export interface LeaderboardRow {
  rank: number | null;
  username: string;
  countryCode: string | null;
  weeklyXp: number;
  weeklyScore: number;
  isMe: boolean;
}

type Row = Record<string, unknown>;

const isRow = (v: unknown): v is Row =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const num = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0;
const bool = (v: unknown): boolean => v === true;
const rate = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

export function mapServerFace(raw: unknown): ServerFace | null {
  if (!isRow(raw) || !str(raw.person_id)) return null;
  const options = Array.isArray(raw.options)
    ? raw.options.filter((o): o is string => typeof o === 'string')
    : [];
  return {
    personId: raw.person_id as string,
    position: num(raw.position),
    initials: str(raw.initials) ?? '??',
    countryCode: str(raw.country_code) ?? '',
    countryName: str(raw.country_name) ?? '',
    category: (str(raw.category) ?? 'other') as PersonCategory,
    hint: str(raw.hint) ?? '',
    imageUrl: str(raw.image_url),
    options,
    answered: bool(raw.answered),
  };
}

export function mapServerRound(raw: unknown): ServerRound | null {
  if (!isRow(raw) || !str(raw.session_id)) return null;
  const faces = Array.isArray(raw.faces)
    ? raw.faces.map(mapServerFace).filter((f): f is ServerFace => f !== null)
    : [];
  faces.sort((a, b) => a.position - b.position);
  return {
    sessionId: raw.session_id as string,
    mode: (str(raw.mode) ?? 'tour') as ServerPlayMode,
    packId: str(raw.pack_id),
    status: (str(raw.status) ?? 'active') as ServerRound['status'],
    isPractice: bool(raw.is_practice),
    dailyDate: str(raw.daily_date),
    score: num(raw.score),
    correctCount: num(raw.correct_count),
    recognizedCount: num(raw.recognized_count),
    answeredCount: num(raw.answered_count),
    xpEarned: num(raw.xp_earned),
    coinsEarned: num(raw.coins_earned),
    totalFaces: num(raw.total_faces) || faces.length,
    faces,
  };
}

function mapSegment(raw: unknown): FaceStatsSegment {
  const r = isRow(raw) ? raw : {};
  return {
    sampleSize: num(r.sample_size),
    recognitionRate: rate(r.recognition_rate),
    nameRate: rate(r.name_rate),
    faceOnlyRate: rate(r.face_only_rate),
  };
}

export function mapFaceStats(raw: unknown): ServerFaceStats | null {
  if (!isRow(raw)) return null;
  const country = isRow(raw.country) ? raw.country : {};
  return {
    personId: str(raw.person_id) ?? '',
    minSampleSize: num(raw.min_sample_size) || 30,
    global: mapSegment(raw.global),
    country: { ...mapSegment(country), countryCode: str(country.country_code) },
  };
}

export function mapAnswerSnapshot(raw: unknown): AnswerSnapshot | null {
  if (!isRow(raw) || !str(raw.correct_name)) return null;
  return {
    sessionId: str(raw.session_id) ?? '',
    personId: str(raw.person_id) ?? '',
    outcome: (str(raw.outcome) ?? 'no') as AttemptOutcome,
    correctName: raw.correct_name as string,
    hint: str(raw.hint) ?? '',
    pickedName: str(raw.picked_name),
    claimedKnow: bool(raw.claimed_know),
    isFirstAttempt: bool(raw.is_first_attempt),
    isPractice: bool(raw.is_practice),
    scoreDelta: num(raw.score_delta),
    xpDelta: num(raw.xp_delta),
    coinsDelta: num(raw.coins_delta),
    heartsDelta: num(raw.hearts_delta),
    profile: mapProfileRow(isRow(raw.profile) ? raw.profile : null),
    round: mapServerRound(raw.round),
    stats: mapFaceStats(raw.stats),
  };
}

export function mapHomeState(raw: unknown): HomeState | null {
  if (!isRow(raw)) return null;
  const packs = Array.isArray(raw.packs)
    ? raw.packs.filter(isRow).map((p) => ({
        packId: str(p.pack_id) ?? '',
        name: str(p.name) ?? '',
        countryCode: str(p.country_code) ?? '',
        flagEmoji: str(p.flag_emoji) ?? '🌍',
        peopleCount: num(p.people_count),
        seenCount: num(p.seen_count),
        playable: bool(p.playable),
        progress: Math.min(1, Math.max(0, num(p.progress))),
      }))
    : [];
  const daily = isRow(raw.daily) ? raw.daily : {};
  return {
    profile: mapProfileRow(isRow(raw.profile) ? raw.profile : null),
    packs,
    daily: {
      dailyDate: str(daily.daily_date),
      scoredStatus: (str(daily.scored_status) as 'active' | 'completed' | null) ?? null,
      practiceAvailable: bool(daily.practice_available),
    },
  };
}

export function mapLeaderboardRows(raw: unknown): LeaderboardRow[] {
  if (!isRow(raw) || !Array.isArray(raw.rows)) return [];
  return raw.rows.filter(isRow).map((r) => ({
    rank: typeof r.rank === 'number' ? r.rank : null,
    username: str(r.username) ?? 'explorer',
    countryCode: str(r.country_code),
    weeklyXp: num(r.weekly_xp),
    weeklyScore: num(r.weekly_score),
    isMe: bool(r.is_me),
  }));
}

/** Stable per-answer key: retries of the same tap reuse it, new answers don't. */
export function idempotencyKey(parts: (string | number | boolean | null)[]): string {
  return parts.map((p) => String(p ?? 'null')).join(':').slice(0, 128);
}

export function newAttemptKey(sessionId: string, personId: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return idempotencyKey(['ans', sessionId, personId, Date.now(), rand]);
}

export function formatRate(rateValue: number | null): string | null {
  return rateValue === null ? null : `${Math.round(rateValue * 100)}%`;
}

/** Human copy for server error codes; unknown errors pass through. */
export function serverErrorMessage(message: string): string {
  if (message.includes('OUT_OF_HEARTS')) return 'Out of hearts — wait for the refill or watch an ad.';
  if (message.includes('PACK_COMING_SOON')) return 'This pack is coming soon — it needs more faces.';
  if (message.includes('INSUFFICIENT_COINS')) return 'Hints cost 50 coins.';
  if (message.includes('HINT_ALREADY_USED')) return 'That hint is already used for this face.';
  if (message.includes('PRACTICE_HINTS_DISABLED')) return 'Paid hints are off in practice rounds.';
  if (message.includes('MOCK_AD_COOLDOWN')) return 'Mock ad heart is on cooldown — try again later.';
  if (message.includes('HEARTS_FULL')) return 'Hearts are already full.';
  if (message.includes('ALREADY_ANSWERED')) return 'That face was already answered.';
  if (
    message.includes('Could not find the function') ||
    message.includes('PGRST202')
  ) {
    return 'Phase 4B SQL not pasted yet — run docs/phase4b-setup.md, then retry.';
  }
  return message;
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(serverErrorMessage(error.message));
  return data as T;
}

export async function fetchHomeState(): Promise<HomeState> {
  const data = await rpc<unknown>('get_home_state');
  const home = mapHomeState(data);
  if (!home) throw new Error('Could not load home state.');
  return home;
}

export async function startServerRound(
  mode: ServerPlayMode,
  packId?: string | null,
): Promise<{ round: ServerRound; profile: ServerProfile | null }> {
  const data = await rpc<Row>('start_round', {
    p_mode: mode,
    p_pack_id: packId ?? null,
  });
  const round = mapServerRound(data.round);
  if (!round) throw new Error('Could not start the round.');
  return { round, profile: mapProfileRow(isRow(data.profile) ? data.profile : null) };
}

export async function applyServerAnswer(input: {
  sessionId: string;
  personId: string;
  claimedKnow: boolean;
  pickedName: string | null;
  idempotencyKey: string;
}): Promise<AnswerSnapshot> {
  const data = await rpc<unknown>('apply_game_result', {
    p_session_id: input.sessionId,
    p_person_id: input.personId,
    p_claimed_know: input.claimedKnow,
    p_picked_name: input.pickedName,
    p_idempotency_key: input.idempotencyKey,
  });
  const snapshot = mapAnswerSnapshot(data);
  if (!snapshot) throw new Error('Could not apply that answer.');
  return snapshot;
}

export async function purchaseServerHint(input: {
  sessionId: string;
  personId: string;
  hintType: 'remove-one' | 'first-letter';
  idempotencyKey: string;
}): Promise<HintSnapshot> {
  const data = await rpc<Row>('purchase_hint', {
    p_session_id: input.sessionId,
    p_person_id: input.personId,
    p_hint_type: input.hintType,
    p_idempotency_key: input.idempotencyKey,
  });
  return {
    hintType: input.hintType,
    costCoins: num(data.cost_coins) || 50,
    removedOption: str(data.removed_option),
    firstLetter: str(data.first_letter),
    profile: mapProfileRow(isRow(data.profile) ? data.profile : null),
  };
}

export async function finishServerRound(
  sessionId: string,
): Promise<{ round: ServerRound; profile: ServerProfile | null }> {
  const data = await rpc<Row>('finish_round', { p_session_id: sessionId });
  const round = mapServerRound(data.round);
  if (!round) throw new Error('Could not finish the round.');
  return { round, profile: mapProfileRow(isRow(data.profile) ? data.profile : null) };
}

export async function grantMockAdHeart(): Promise<ServerProfile | null> {
  const data = await rpc<Row>('grant_mock_ad_heart');
  return mapProfileRow(isRow(data.profile) ? data.profile : null);
}

export async function fetchLeaderboard(
  scope: 'weekly' | 'country',
): Promise<LeaderboardRow[]> {
  const data = await rpc<unknown>('get_leaderboard', { p_scope: scope });
  return mapLeaderboardRows(data);
}
