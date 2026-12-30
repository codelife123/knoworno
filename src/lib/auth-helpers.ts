import type { AgeGroup } from '@/types';

export const AGE_GROUPS: AgeGroup[] = ['13-17', '18-24', '25-34', '35-44', '45+'];

export interface ServerProfile {
  userId: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  countryCode: string | null;
  ageGroup: AgeGroup | null;
  xp: number;
  coins: number;
  hearts: number;
  streak: number;
  weeklyXp: number;
  heartsUpdatedAt: string | null;
  nextRefillAt: string | null;
  onboardedAt: string | null;
}

/** Publishable key is the current name; anon key is the legacy env name. */
export function resolveSupabaseEnv(env: {
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
}): { url: string; key: string } | null {
  const url = env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? env.EXPO_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key) return null;
  return { url, key };
}

export function validateUsername(raw: string): { ok: true; username: string } | { ok: false; error: string } {
  const username = raw.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return { ok: false, error: 'Username must be 3–20 characters: lowercase letters, numbers, underscore.' };
  }
  return { ok: true, username };
}

/** Suggest a username from a Google display name or email prefix. */
export function suggestUsername(source: string | null | undefined): string {
  if (!source) return '';
  const base = source.includes('@') ? source.split('@')[0] : source;
  const cleaned = base
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  return cleaned.length >= 3 ? cleaned : '';
}

export function validateOnboarding(input: {
  username: string;
  countryCode: string;
  ageGroup: AgeGroup | null;
  confirmed13Plus: boolean;
}): { ok: true; username: string; countryCode: string; ageGroup: AgeGroup } | { ok: false; error: string } {
  const u = validateUsername(input.username);
  if (!u.ok) return u;
  const countryCode = input.countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    return { ok: false, error: 'Pick your country.' };
  }
  if (!input.ageGroup || !AGE_GROUPS.includes(input.ageGroup)) {
    return { ok: false, error: 'Pick your age group.' };
  }
  if (!input.confirmed13Plus) {
    return { ok: false, error: 'KnowOrNo is for players aged 13 and over.' };
  }
  return { ok: true, username: u.username, countryCode, ageGroup: input.ageGroup };
}

export interface AuthCallbackParams {
  code: string | null;
  error: string | null;
  errorDescription: string | null;
}

/** Parse ?code= / ?error= (and #fragment variants) from an auth redirect URL. */
export function parseAuthCallbackUrl(url: string): AuthCallbackParams {
  const params = new Map<string, string>();
  const collect = (part: string) => {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const k = eq === -1 ? pair : pair.slice(0, eq);
      const v = eq === -1 ? '' : pair.slice(eq + 1);
      try {
        params.set(decodeURIComponent(k), decodeURIComponent(v.replace(/\+/g, ' ')));
      } catch {
        params.set(k, v);
      }
    }
  };
  const hashIndex = url.indexOf('#');
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const qIndex = beforeHash.indexOf('?');
  if (qIndex !== -1) collect(beforeHash.slice(qIndex + 1));
  if (hashIndex !== -1) collect(url.slice(hashIndex + 1));
  return {
    code: params.get('code') ?? null,
    error: params.get('error') ?? params.get('error_code') ?? null,
    errorDescription: params.get('error_description') ?? null,
  };
}

/** True when the Phase 4A SQL has not been pasted into the dashboard yet. */
export function isBackendSetupMissing(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();
  return (
    code === '42P01' || // undefined_table
    code === '42883' || // undefined_function
    code === 'PGRST202' || // function not in schema cache
    code === 'PGRST205' || // table not in schema cache
    message.includes('relation') && message.includes('does not exist') ||
    message.includes('could not find the function') ||
    message.includes('could not find the table')
  );
}

type ProfileRow = Record<string, unknown>;

export function mapProfileRow(row: ProfileRow | null | undefined): ServerProfile | null {
  if (!row || typeof row.user_id !== 'string') return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const str = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : null);
  const age = str(row.age_group);
  return {
    userId: row.user_id,
    username: str(row.username),
    displayName: str(row.display_name),
    avatarUrl: str(row.avatar_url),
    countryCode: str(row.country_code),
    ageGroup: age && (AGE_GROUPS as string[]).includes(age) ? (age as AgeGroup) : null,
    xp: num(row.xp),
    coins: num(row.coins),
    hearts: num(row.hearts),
    streak: num(row.streak),
    weeklyXp: num(row.weekly_xp),
    heartsUpdatedAt: str(row.hearts_updated_at),
    nextRefillAt: str(row.next_refill_at),
    onboardedAt: str(row.onboarded_at),
  };
}
