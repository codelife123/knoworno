import {
  formatRate,
  idempotencyKey,
  mapAnswerSnapshot,
  mapHomeState,
  mapLeaderboardRows,
  mapServerRound,
  serverErrorMessage,
} from '@/lib/server-game';

jest.mock('@/lib/supabase', () => ({ supabase: null, isSupabaseConfigured: false }));

const profileRow = {
  user_id: 'user-1',
  username: 'z_explorer',
  display_name: 'Z',
  avatar_url: null,
  country_code: 'LK',
  age_group: '18-24',
  xp: 50,
  coins: 110,
  hearts: 2,
  streak: 1,
  weekly_xp: 50,
  hearts_updated_at: '2026-12-30T00:00:00Z',
  next_refill_at: '2026-12-30T00:30:00Z',
  onboarded_at: '2026-12-29T00:00:00Z',
};

describe('server round mapping', () => {
  it('maps faces without a correct-name field and sorts by position', () => {
    const round = mapServerRound({
      session_id: 's1',
      mode: 'tour',
      status: 'active',
      is_practice: false,
      score: 100,
      correct_count: 1,
      recognized_count: 1,
      answered_count: 1,
      xp_earned: 50,
      coins_earned: 10,
      total_faces: 2,
      faces: [
        {
          person_id: 'b', position: 2, initials: 'BE', country_code: 'US',
          country_name: 'USA', category: 'music', hint: 'h', image_url: null,
          options: ['A', 'B', 'C'], answered: false,
        },
        {
          person_id: 'a', position: 1, initials: 'PE', country_code: 'BR',
          country_name: 'Brazil', category: 'sport', hint: 'h', image_url: null,
          options: ['D', 'E', 'F'], answered: true,
        },
      ],
    });
    expect(round?.faces.map((f) => f.personId)).toEqual(['a', 'b']);
    expect(round?.faces[0]).not.toHaveProperty('correctName');
    expect(round?.score).toBe(100);
  });

  it('rejects malformed rounds', () => {
    expect(mapServerRound(null)).toBeNull();
    expect(mapServerRound({ faces: [] })).toBeNull();
  });
});

describe('answer snapshot + stats', () => {
  it('keeps rates null below the 30 sample minimum', () => {
    const snap = mapAnswerSnapshot({
      session_id: 's1', person_id: 'pele', outcome: 'yes-correct',
      correct_name: 'Pelé', hint: '3x World Cup', picked_name: 'Pelé',
      claimed_know: true, is_first_attempt: true, is_practice: false,
      score_delta: 100, xp_delta: 50, coins_delta: 10, hearts_delta: 0,
      profile: profileRow,
      stats: {
        person_id: 'pele', min_sample_size: 30,
        global: { sample_size: 1, recognition_rate: null, name_rate: null, face_only_rate: null },
        country: { country_code: 'LK', sample_size: 1, recognition_rate: null, name_rate: null, face_only_rate: null },
      },
    });
    expect(snap?.stats?.global.sampleSize).toBe(1);
    expect(snap?.stats?.global.nameRate).toBeNull();
    expect(snap?.profile?.nextRefillAt).toBe('2026-12-30T00:30:00Z');
    expect(formatRate(snap?.stats?.global.nameRate ?? null)).toBeNull();
    expect(formatRate(0.6)).toBe('60%');
  });
});

describe('home + leaderboard mapping', () => {
  it('maps packs with playable flags and daily status', () => {
    const home = mapHomeState({
      profile: profileRow,
      packs: [
        { pack_id: 'sri-lanka', name: 'Sri Lanka', country_code: 'LK', flag_emoji: '🇱🇰', people_count: 0, seen_count: 0, playable: false, progress: 0 },
        { pack_id: 'japan', name: 'Japan', country_code: 'JP', flag_emoji: '🇯🇵', people_count: 2, seen_count: 1, playable: false, progress: 0.5 },
      ],
      daily: { daily_date: '2026-12-30', scored_status: 'completed', practice_available: true },
    });
    expect(home?.packs[0].playable).toBe(false);
    expect(home?.packs[1].progress).toBe(0.5);
    expect(home?.daily.practiceAvailable).toBe(true);
  });

  it('maps leaderboard rows including unranked own row', () => {
    const rows = mapLeaderboardRows({
      rows: [
        { rank: 1, username: 'maya', country_code: 'JP', weekly_xp: 500, weekly_score: 900, is_me: false },
        { rank: null, username: 'z_explorer', country_code: 'LK', weekly_xp: 0, weekly_score: 0, is_me: true },
      ],
    });
    expect(rows[0]).toEqual({
      rank: 1, username: 'maya', countryCode: 'JP', weeklyXp: 500, weeklyScore: 900, isMe: false,
    });
    expect(rows[1].rank).toBeNull();
    expect(rows[1].isMe).toBe(true);
  });
});

describe('idempotency + errors', () => {
  it('builds stable bounded keys', () => {
    expect(idempotencyKey(['ans', 's1', 'pele', 123])).toBe('ans:s1:pele:123');
    expect(idempotencyKey(['x'.repeat(200)]).length).toBe(128);
  });

  it('translates server error codes', () => {
    expect(serverErrorMessage('OUT_OF_HEARTS: wait')).toContain('Out of hearts');
    expect(serverErrorMessage('PACK_COMING_SOON')).toContain('coming soon');
    expect(serverErrorMessage('Could not find the function public.start_round')).toContain('4B SQL');
  });
});
