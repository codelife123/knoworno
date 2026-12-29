import {
  isBackendSetupMissing,
  mapProfileRow,
  parseAuthCallbackUrl,
  resolveSupabaseEnv,
  suggestUsername,
  validateOnboarding,
  validateUsername,
} from '@/lib/auth-helpers';
import { flagEmoji, searchCountries } from '@/lib/countries';

describe('resolveSupabaseEnv', () => {
  it('prefers publishable key, falls back to anon key', () => {
    expect(
      resolveSupabaseEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'pub',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon',
      }),
    ).toEqual({ url: 'https://x.supabase.co', key: 'pub' });
    expect(
      resolveSupabaseEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon',
      })?.key,
    ).toBe('anon');
  });
  it('returns null when incomplete (local demo mode)', () => {
    expect(resolveSupabaseEnv({})).toBeNull();
    expect(resolveSupabaseEnv({ EXPO_PUBLIC_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull();
  });
});

describe('username', () => {
  it('accepts and lowercases valid usernames', () => {
    expect(validateUsername('  Explorer_Z ')).toEqual({ ok: true, username: 'explorer_z' });
  });
  it('rejects short, spaced and symbol usernames', () => {
    expect(validateUsername('ab').ok).toBe(false);
    expect(validateUsername('has space').ok).toBe(false);
    expect(validateUsername('bad-name!').ok).toBe(false);
  });
  it('suggests from display name and email', () => {
    expect(suggestUsername('Niroshan Nipuna')).toBe('niroshan_nipuna');
    expect(suggestUsername('z.explorer@example.com')).toBe('z_explorer');
    expect(suggestUsername(null)).toBe('');
  });
});

describe('validateOnboarding', () => {
  const base = { username: 'explorer', countryCode: 'lk', ageGroup: '18-24' as const, confirmed13Plus: true };
  it('accepts a complete profile and normalizes country', () => {
    expect(validateOnboarding(base)).toEqual({
      ok: true, username: 'explorer', countryCode: 'LK', ageGroup: '18-24',
    });
  });
  it('requires age group and 13+ confirmation', () => {
    expect(validateOnboarding({ ...base, ageGroup: null }).ok).toBe(false);
    expect(validateOnboarding({ ...base, confirmed13Plus: false }).ok).toBe(false);
    expect(validateOnboarding({ ...base, countryCode: 'LKA' }).ok).toBe(false);
  });
});

describe('parseAuthCallbackUrl', () => {
  it('parses PKCE code from query', () => {
    expect(parseAuthCallbackUrl('knoworno://auth-callback?code=abc123')).toEqual({
      code: 'abc123', error: null, errorDescription: null,
    });
  });
  it('parses errors and fragment params', () => {
    const r = parseAuthCallbackUrl(
      'exp://192.168.1.2:8081/--/auth-callback#error=access_denied&error_description=User+cancelled',
    );
    expect(r.error).toBe('access_denied');
    expect(r.errorDescription).toBe('User cancelled');
  });
});

describe('isBackendSetupMissing', () => {
  it('detects missing table/function errors', () => {
    expect(isBackendSetupMissing({ code: '42P01', message: 'relation "profiles" does not exist' })).toBe(true);
    expect(isBackendSetupMissing({ code: 'PGRST202', message: 'Could not find the function' })).toBe(true);
    expect(isBackendSetupMissing({ code: '23505', message: 'duplicate key' })).toBe(false);
    expect(isBackendSetupMissing(null)).toBe(false);
  });
});

describe('mapProfileRow', () => {
  it('maps a profiles row and rejects junk', () => {
    const p = mapProfileRow({
      user_id: 'u1', username: 'explorer', display_name: 'Z', avatar_url: null,
      country_code: 'LK', age_group: '18-24', xp: 50, coins: 110, hearts: 3,
      streak: 1, weekly_xp: 50, onboarded_at: '2026-12-29T00:00:00Z',
    });
    expect(p?.username).toBe('explorer');
    expect(p?.ageGroup).toBe('18-24');
    expect(mapProfileRow(null)).toBeNull();
    expect(mapProfileRow({ username: 'x' })).toBeNull();
    expect(mapProfileRow({ user_id: 'u', age_group: 'under-13' })?.ageGroup).toBeNull();
  });
});

describe('countries', () => {
  it('flags and search work', () => {
    expect(flagEmoji('LK')).toBe('🇱🇰');
    expect(searchCountries('sri')[0].code).toBe('LK');
    expect(searchCountries('JP')[0].name).toBe('Japan');
  });
});
