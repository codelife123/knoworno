import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS } from '@/constants/colors';
import { useAuth } from '@/lib/auth-context';

export default function SetupScreen() {
  const { refreshProfile, continueLocalDemo, signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  const retry = async () => {
    setBusy(true);
    await refreshProfile();
    setBusy(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-paper">
      <View className="flex-1 justify-center px-6">
        <View className="rounded-[32px] bg-forest px-6 py-8">
          <Text className="font-display text-[28px] leading-[30px] text-paper">
            Backend setup{'\n'}pending
          </Text>
          <Text className="mt-3 font-body-semibold text-[14px] leading-[20px] text-paper/70">
            You’re signed in, but the Phase 4A tables aren’t in Supabase yet.
            Paste supabase/migrations/20261229120000_phase4a_foundation.sql
            into the Supabase dashboard SQL editor, run it, then retry.
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry backend check"
          disabled={busy}
          onPress={retry}
          className="mt-6 min-h-[56px] flex-row items-center justify-center rounded-full bg-primary active:opacity-80">
          {busy ? (
            <ActivityIndicator color={COLORS.forest} />
          ) : (
            <Text className="font-body-extrabold text-[16px] text-forest">I ran the SQL — retry</Text>
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue in local demo mode"
          onPress={continueLocalDemo}
          className="mt-3 min-h-[52px] items-center justify-center rounded-full bg-mint active:opacity-80">
          <Text className="font-body-extrabold text-[15px] text-forest">Continue in local demo</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          onPress={signOut}
          className="mt-3 min-h-[48px] items-center justify-center active:opacity-80">
          <Text className="font-body-bold text-[14px] text-forest/60">Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
