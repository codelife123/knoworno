import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isSupabaseConfigured } from '@/lib/supabase';

/**
 * Phase 1 foundation screen. Proves NativeWind + palette compile and run.
 * Real Home / Play / Result screens land in Phase 2 (mock data).
 */
export default function HomeScreen() {
  return (
    <SafeAreaView className="flex-1 bg-paper">
      <View className="flex-1 items-center justify-center gap-4 px-6">
        <View className="items-center rounded-3xl bg-forest px-8 py-10">
          <Text className="text-4xl font-extrabold text-paper">KnowOrNo</Text>
          <Text className="mt-2 text-center text-base text-mint">
            Know them by face? Know them by name?
          </Text>
        </View>

        <View className="rounded-full bg-primary px-6 py-3">
          <Text className="text-base font-bold text-forest">Phase 1 foundation</Text>
        </View>

        <View className="rounded-2xl bg-mint px-5 py-4">
          <Text className="text-center text-sm text-forest">
            {isSupabaseConfigured
              ? 'Supabase configured'
              : 'Mock-data mode — Supabase arrives in Phase 4'}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
