import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingScreen } from '@/components/ui';
import { parseAuthCallbackUrl } from '@/lib/auth-helpers';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ code?: string; error?: string; error_description?: string }>();
  const { session, loading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    (async () => {
      let code = typeof params.code === 'string' ? params.code : null;
      let cbError = typeof params.error === 'string' ? params.error : null;
      let description =
        typeof params.error_description === 'string' ? params.error_description : null;
      if (!code && !cbError) {
        const url = await Linking.getInitialURL().catch(() => null);
        if (url) {
          const parsed = parseAuthCallbackUrl(url);
          code = parsed.code;
          cbError = parsed.error;
          description = parsed.errorDescription;
        }
      }
      if (cbError) {
        setError(description ?? cbError);
        return;
      }
      if (code && supabase) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          setError(exchangeError.message);
          return;
        }
      }
      // Route guard in the root layout sends us to onboarding or tabs.
      router.replace('/');
    })();
  }, [params.code, params.error, params.error_description]);

  useEffect(() => {
    if (!loading && session && !error) router.replace('/');
  }, [loading, session, error]);

  if (error) {
    return (
      <SafeAreaView className="flex-1 bg-paper">
        <View className="flex-1 justify-center px-6">
          <Text className="font-display text-[28px] text-forest">Sign-in hit a snag</Text>
          <Text className="mt-2 font-body-semibold text-[14px] leading-[20px] text-forest/70">
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to sign in"
            onPress={() => router.replace('/login')}
            className="mt-6 min-h-[52px] items-center justify-center rounded-full bg-primary active:opacity-80">
            <Text className="font-body-extrabold text-[15px] text-forest">Back to sign in</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return <LoadingScreen label="Signing you in…" />;
}
