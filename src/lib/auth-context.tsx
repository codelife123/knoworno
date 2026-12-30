import type { Session, User } from '@supabase/supabase-js';
import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  isBackendSetupMissing,
  mapProfileRow,
  parseAuthCallbackUrl,
  type ServerProfile,
} from '@/lib/auth-helpers';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AgeGroup } from '@/types';

WebBrowser.maybeCompleteAuthSession();

export function authRedirectUri(): string {
  return makeRedirectUri({ path: 'auth-callback' });
}

interface AuthState {
  /** Supabase env present; false = local demo mode, no login gate. */
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: ServerProfile | null;
  /** Phase 4A SQL not pasted yet (tables/RPCs missing). */
  setupRequired: boolean;
  /** User chose local demo from the setup screen (this session only). */
  localDemo: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signInWithEmail: (email: string) => Promise<{ error: string | null }>;
  completeOnboarding: (input: {
    username: string;
    countryCode: string;
    ageGroup: AgeGroup;
  }) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
  /** True when gameplay must use the server profile (Phase 4B). */
  serverMode: boolean;
  /** Adopt a profile snapshot returned by a gameplay RPC. */
  applyServerProfile: (profile: ServerProfile | null) => void;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ error: string | null }>;
  continueLocalDemo: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ServerProfile | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [localDemo, setLocalDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetchingFor = useRef<string | null>(null);

  const fetchProfile = useCallback(async (userId: string) => {
    if (!supabase) return;
    fetchingFor.current = userId;
    const { data, error: rpcError } = await supabase.rpc('get_my_profile');
    if (fetchingFor.current !== userId) return;
    if (rpcError) {
      if (isBackendSetupMissing(rpcError)) {
        setSetupRequired(true);
        setProfile(null);
      } else {
        setError(rpcError.message);
      }
      return;
    }
    setSetupRequired(false);
    setError(null);
    // RPC returns a single profiles row (or null before the trigger runs).
    setProfile(mapProfileRow(Array.isArray(data) ? data[0] : data));
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        if (data.session?.user) await fetchProfile(data.session.user.id);
        if (mounted) setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next?.user) {
        fetchProfile(next.user.id).finally(() => setLoading(false));
      } else {
        setProfile(null);
        setSetupRequired(false);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const refreshProfile = useCallback(async () => {
    if (session?.user) await fetchProfile(session.user.id);
  }, [fetchProfile, session]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const redirectTo = authRedirectUri();
    const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (oauthError || !data.url) {
      return { error: oauthError?.message ?? 'Could not start Google sign-in.' };
    }
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') {
      return { error: result.type === 'cancel' || result.type === 'dismiss' ? null : 'Google sign-in was interrupted.' };
    }
    const { code, error: cbError, errorDescription } = parseAuthCallbackUrl(result.url);
    if (cbError) return { error: errorDescription ?? cbError };
    if (!code) return { error: 'Google sign-in returned no code. Check redirect URLs in Supabase.' };
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    return { error: exchangeError?.message ?? null };
  }, []);

  const signInWithEmail = useCallback(async (email: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: authRedirectUri() },
    });
    return { error: otpError?.message ?? null };
  }, []);

  const completeOnboarding = useCallback(
    async (input: { username: string; countryCode: string; ageGroup: AgeGroup }) => {
      if (!supabase) return { error: 'Supabase is not configured.' };
      const { data, error: rpcError } = await supabase.rpc('complete_onboarding', {
        p_username: input.username,
        p_country_code: input.countryCode,
        p_age_group: input.ageGroup,
      });
      if (rpcError) {
        if (isBackendSetupMissing(rpcError)) setSetupRequired(true);
        if (rpcError.message.includes('USERNAME_TAKEN')) {
          return { error: 'That username is already taken. Try another.' };
        }
        return { error: rpcError.message };
      }
      setSetupRequired(false);
      setProfile(mapProfileRow(Array.isArray(data) ? data[0] : data));
      return { error: null };
    },
    [],
  );

  const signOut = useCallback(async () => {
    setLocalDemo(false);
    setProfile(null);
    await supabase?.auth.signOut().catch(() => {});
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error: rpcError } = await supabase.rpc('delete_my_account');
    if (rpcError) return { error: rpcError.message };
    setProfile(null);
    await supabase.auth.signOut().catch(() => {});
    return { error: null };
  }, []);

  const applyServerProfile = useCallback((next: ServerProfile | null) => {
    if (next) setProfile(next);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      configured: isSupabaseConfigured,
      loading,
      session,
      user: session?.user ?? null,
      profile,
      setupRequired,
      localDemo,
      error,
      signInWithGoogle,
      signInWithEmail,
      completeOnboarding,
      refreshProfile,
      serverMode:
        isSupabaseConfigured && !localDemo && !setupRequired && !!profile?.onboardedAt,
      applyServerProfile,
      signOut,
      deleteAccount,
      continueLocalDemo: () => setLocalDemo(true),
    }),
    [
      loading, session, profile, setupRequired, localDemo, error,
      signInWithGoogle, signInWithEmail, completeOnboarding,
      refreshProfile, applyServerProfile, signOut, deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
