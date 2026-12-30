import { router, useLocalSearchParams } from 'expo-router';
import { Home, RotateCcw, Trophy } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton, ProgressBar } from '@/components/ui';
import { COLORS } from '@/constants/colors';

function num(value: string | string[] | undefined, fallback: number) {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isFinite(n) ? n : fallback;
}

export default function ResultScreen() {
  const params = useLocalSearchParams();
  const score = num(params.score, 0);
  const correct = num(params.correct, 0);
  const total = num(params.total, 10);
  const xp = num(params.xp, 0);
  const coins = num(params.coins, 0);
  const recognized = num(params.recognized, 0);
  const server = params.server === '1';
  const practice = params.practice === '1';
  const modeLabel =
    params.mode === 'daily'
      ? 'Daily Quiz'
      : params.mode === 'country'
        ? 'Country pack'
        : 'World Tour';

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top', 'bottom']}>
      <ScrollView contentContainerClassName="pb-10" showsVerticalScrollIndicator={false}>
        <View className="px-4 pt-6">
          <View className="items-center rounded-[32px] bg-mint px-5 py-8">
            <View className="flex-row items-center gap-2 rounded-full bg-paper px-3 py-1.5">
              <Trophy size={14} color={COLORS.forest} />
              <Text className="font-body-extrabold text-[11px] uppercase tracking-[1.5px] text-forest">
                {modeLabel}{practice ? ' practice' : ''} complete
              </Text>
            </View>
            <Text className="mt-5 font-body-extrabold text-[12px] uppercase tracking-[2px] text-forest/50">
              Your score
            </Text>
            <Text className="font-display text-[72px] leading-[76px] text-forest">{score}</Text>
            <Text className="font-body-semibold text-[13px] text-forest/60">
{practice
                ? 'Practice replay — no XP, coins or heart loss'
                : server
                  ? 'Rewards saved to your server profile'
                  : 'Rewards already saved to your local profile'}
            </Text>
          </View>
        </View>

        <View className="mt-5 flex-row gap-2.5 px-4">
          {[
            { label: 'Named', value: `${correct}/${total}`, accent: false },
            { label: 'XP earned', value: `+${xp}`, accent: true },
            { label: 'Coins', value: `+${coins}`, accent: false },
          ].map((stat) => (
            <View
              key={stat.label}
              className={`flex-1 rounded-[20px] p-3.5 ${stat.accent ? 'bg-primary' : 'bg-mint'}`}>
              <Text className="text-center font-body-extrabold text-[10px] uppercase tracking-[1.5px] text-forest/60">
                {stat.label}
              </Text>
              <Text className="mt-1 text-center font-display-bold text-[18px] text-forest">
                {stat.value}
              </Text>
            </View>
          ))}
        </View>

        <View className="px-4 pt-5">
          <View className="rounded-[24px] bg-forest p-5">
            <Text className="font-display-bold text-[18px] text-paper">Face vs name</Text>
            <Text className="mt-1.5 font-body-semibold text-[13px] leading-[19px] text-paper/60">
              You recognized {recognized} of {total} faces and named {correct}. The gap between
              those two numbers is the whole game.
            </Text>
            <View className="mt-4 gap-3">
              <View>
                <View className="mb-1 flex-row justify-between">
                  <Text className="font-body-extrabold text-[11px] uppercase tracking-[1px] text-paper/60">
                    Recognized
                  </Text>
                  <Text className="font-body-extrabold text-[12px] text-paper">
                    {recognized}/{total}
                  </Text>
                </View>
                <ProgressBar value={total ? recognized / total : 0} trackClassName="bg-paper/15" />
              </View>
              <View>
                <View className="mb-1 flex-row justify-between">
                  <Text className="font-body-extrabold text-[11px] uppercase tracking-[1px] text-paper/60">
                    Named
                  </Text>
                  <Text className="font-body-extrabold text-[12px] text-paper">
                    {correct}/{total}
                  </Text>
                </View>
                <ProgressBar value={total ? correct / total : 0} trackClassName="bg-paper/15" />
              </View>
            </View>
          </View>
        </View>

        <View className="gap-2.5 px-4 pt-6">
          <PrimaryButton
            label="Play again"
            onPress={() =>
              router.replace({ pathname: '/(tabs)/play', params: { mode: typeof params.mode === 'string' ? params.mode : 'tour', pack: typeof params.pack === 'string' ? params.pack : '', session: String(Date.now()) } })
            }
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to home"
            onPress={() => router.replace('/(tabs)')}
            className="min-h-[52px] flex-row items-center justify-center gap-2 rounded-full bg-forest active:opacity-80">
            <Home size={16} color={COLORS.paper} />
            <Text className="font-body-extrabold text-[15px] text-paper">Back home</Text>
          </Pressable>
          <View className="flex-row items-center justify-center gap-1.5 pt-1">
            <RotateCcw size={12} color={COLORS.forest} />
            <Text className="font-body-semibold text-[11px] text-forest/40">
{server
                ? 'Real first-attempt stats · XP, coins and streak saved on the server'
                : 'Sample face stats · your XP, coins and streak are saved locally'}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
