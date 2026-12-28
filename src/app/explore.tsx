import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * Phase 1 placeholder tab. Country packs / Daily / Leaderboard screens
 * land in Phase 2 with mock data.
 */
export default function ExploreScreen() {
  return (
    <SafeAreaView className="flex-1 bg-paper">
      <View className="flex-1 items-center justify-center gap-4 px-6">
        <Text className="text-3xl font-extrabold text-forest">Explore</Text>
        <View className="rounded-2xl bg-mint px-5 py-4">
          <Text className="text-center text-sm text-forest">
            Country packs and the Daily Challenge arrive in Phase 2.
          </Text>
        </View>
        <View className="rounded-full bg-primary px-6 py-3">
          <Text className="text-base font-bold text-forest">Coming soon</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
