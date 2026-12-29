import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS } from '@/constants/colors';
import { useAuth } from '@/lib/auth-context';

export default function LoginScreen() {
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const google = async () => {
    setBusy('google');
    setError(null);
    const { error: e } = await signInWithGoogle();
    if (e) setError(e);
    setBusy(null);
  };

  const magic = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy('email');
    setError(null);
    const { error: e } = await signInWithEmail(email);
    if (e) setError(e);
    else setSent(true);
    setBusy(null);
  };

  return (
    <SafeAreaView className="flex-1 bg-paper">
      <ScrollView contentContainerClassName="flex-grow justify-center px-6 py-10">
        <View className="rounded-[32px] bg-forest px-6 py-8">
          <Text className="font-display text-[34px] leading-[36px] text-paper">
            KNOW OR{'\n'}NO
          </Text>
          <Text className="mt-3 font-body-semibold text-[14px] leading-[20px] text-paper/70">
            Know them by face? Know them by name? Sign in so your country stats,
            streak and leaderboard rank are yours.
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
          disabled={busy !== null}
          onPress={google}
          className="mt-6 min-h-[56px] flex-row items-center justify-center gap-2 rounded-full bg-primary active:opacity-80">
          {busy === 'google' ? (
            <ActivityIndicator color={COLORS.forest} />
          ) : (
            <Text className="font-body-extrabold text-[16px] text-forest">Continue with Google</Text>
          )}
        </Pressable>

        <View className="my-6 flex-row items-center gap-3">
          <View className="h-px flex-1 bg-mint" />
          <Text className="font-body-bold text-[12px] uppercase tracking-[2px] text-forest/50">or email</Text>
          <View className="h-px flex-1 bg-mint" />
        </View>

        {sent ? (
          <View className="rounded-[24px] bg-mint p-5">
            <Text className="font-display-bold text-[17px] text-forest">Check your inbox</Text>
            <Text className="mt-1 font-body-semibold text-[13px] leading-[18px] text-forest/70">
              We sent a sign-in link to {email.trim()}. Open it on this device to
              come back into KnowOrNo.
            </Text>
          </View>
        ) : (
          <>
            <TextInput
              accessibilityLabel="Email address"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="you@example.com"
              placeholderTextColor="rgba(9,34,36,0.4)"
              value={email}
              onChangeText={setEmail}
              className="min-h-[56px] rounded-full border border-mint bg-paper px-5 font-body-semibold text-[15px] text-forest"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Email me a sign-in link"
              disabled={busy !== null}
              onPress={magic}
              className="mt-3 min-h-[52px] flex-row items-center justify-center rounded-full bg-mint active:opacity-80">
              {busy === 'email' ? (
                <ActivityIndicator color={COLORS.forest} />
              ) : (
                <Text className="font-body-extrabold text-[15px] text-forest">Email me a sign-in link</Text>
              )}
            </Pressable>
          </>
        )}

        {error ? (
          <Text accessibilityRole="alert" className="mt-4 font-body-bold text-[13px] leading-[18px] text-forest">
            {error}
          </Text>
        ) : null}

        <Text className="mt-8 text-center font-body-semibold text-[12px] leading-[17px] text-forest/50">
          By continuing you agree to our Terms and Privacy Policy (placeholder
          links land before launch). KnowOrNo is for players aged 13+.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
