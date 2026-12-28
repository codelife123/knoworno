import { router } from 'expo-router';
import { Coins, Flame, Lock, Play, Zap } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Hearts, Pill, ProgressBar, SectionTitle } from '@/components/ui';
import { COLORS } from '@/constants/colors';
import { COUNTRY_PACKS, MOCK_PROFILE } from '@/lib/mock-data';

const MODES = [
  { id: 'tour', title: 'World Tour', sub: '10 countries • 100 faces', icon: '🌍', locked: false },
  { id: 'daily', title: 'Daily Quiz', sub: 'New challenge every day', icon: '⚡️', locked: false },
  { id: 'flag', title: 'Flag Master', sub: 'Guess by flag & silhouette', icon: '🚩', locked: true },
  { id: 'streak', title: 'Streak Rush', sub: '60 sec speed run', icon: '🔥', locked: true },
] as const;

export default function HomeScreen() {
  const p = MOCK_PROFILE;
  const play = () => router.navigate('/(tabs)/play');

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <ScrollView contentContainerClassName="pb-28" showsVerticalScrollIndicator={false}>
        {/* Forest header */}
        <View className="rounded-b-[28px] bg-forest px-5 pb-7 pt-4">
          <View className="flex-row items-start justify-between">
            <View>
              <Text className="font-display text-[26px] leading-[28px] text-paper">
                KNOW OR{'\n'}NO
              </Text>
              <View className="mt-2 flex-row items-center gap-1.5">
                <View className="h-2 w-2 rounded-full bg-primary" />
                <Text className="font-body-extrabold text-[11px] uppercase tracking-[2px] text-paper/60">
                  Explorer Edition
                </Text>
              </View>
            </View>
            <View className="items-end gap-2">
              <Pill>
                <Flame size={14} color={COLORS.primary} fill={COLORS.primary} />
                <Text className="font-body-extrabold text-[13px] text-paper">{p.streak} day streak</Text>
              </Pill>
              <Hearts hearts={p.hearts} />
            </View>
          </View>

          <View className="mt-6 rounded-[24px] bg-paper/10 p-4">
            <View className="flex-row items-center justify-between">
              <Text className="font-body-extrabold text-[13px] text-paper">
                Level {p.level} · {p.title}
              </Text>
              <Text className="font-body-bold text-[12px] text-paper/60">
                {p.xp.toLocaleString()} / {p.xpMax.toLocaleString()} XP
              </Text>
            </View>
            <View className="mt-3">
              <ProgressBar value={p.xp / p.xpMax} trackClassName="bg-paper/15" />
            </View>
            <View className="mt-4 flex-row items-center justify-between">
              <View className="flex-row items-center gap-1.5">
                <Coins size={16} color={COLORS.primary} />
                <Text className="font-body-extrabold text-[14px] text-paper">
                  {p.coins.toLocaleString()} coins
                </Text>
              </View>
              <Text className="font-body-bold text-[12px] text-paper/60">
                {p.flag} {p.countryName} · {p.ageGroup}
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue playing"
            onPress={play}
            className="mt-5 min-h-[56px] flex-row items-center justify-center gap-2 rounded-full bg-primary active:opacity-80">
            <Play size={18} color={COLORS.forest} fill={COLORS.forest} />
            <Text className="font-body-extrabold text-[16px] text-forest">Continue — Sri Lanka pack</Text>
          </Pressable>
        </View>

        {/* Modes */}
        <SectionTitle>Play modes</SectionTitle>
        <View className="flex-row flex-wrap gap-3 px-4">
          {MODES.map((mode) => (
            <Pressable
              key={mode.id}
              accessibilityRole="button"
              accessibilityLabel={mode.locked ? `${mode.title}, coming soon` : `Play ${mode.title}`}
              accessibilityState={{ disabled: mode.locked }}
              disabled={mode.locked}
              onPress={play}
              className={`min-h-[112px] w-[48%] rounded-[24px] p-4 ${
                mode.locked ? 'bg-mint/60' : 'bg-mint active:opacity-80'
              }`}>
              <View className="flex-row items-start justify-between">
                <Text className="text-[26px]">{mode.icon}</Text>
                {mode.locked ? (
                  <View className="flex-row items-center gap-1 rounded-full bg-forest px-2 py-1">
                    <Lock size={10} color={COLORS.paper} />
                    <Text className="font-body-extrabold text-[9px] uppercase tracking-[1px] text-paper">
                      Coming soon
                    </Text>
                  </View>
                ) : mode.id === 'daily' ? (
                  <Zap size={16} color={COLORS.forest} fill={COLORS.primary} />
                ) : null}
              </View>
              <Text className="mt-3 font-display-bold text-[17px] text-forest">{mode.title}</Text>
              <Text className="mt-1 font-body-semibold text-[12px] leading-[16px] text-forest/60">
                {mode.sub}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Country packs */}
        <SectionTitle
          action={
            <Text className="font-body-bold text-[12px] text-forest/50">Mock progress</Text>
          }>
          Country packs
        </SectionTitle>
        <View className="gap-3 px-4">
          {COUNTRY_PACKS.map((pack) => (
            <Pressable
              key={pack.code}
              accessibilityRole="button"
              accessibilityLabel={
                pack.locked
                  ? `${pack.name} pack, locked`
                  : `Play ${pack.name} pack, ${Math.round(pack.progress * 100)} percent complete`
              }
              accessibilityState={{ disabled: !!pack.locked }}
              disabled={pack.locked}
              onPress={play}
              className={`flex-row items-center gap-4 rounded-[24px] p-4 ${
                pack.home ? 'bg-forest' : 'bg-mint'
              } ${pack.locked ? 'opacity-60' : 'active:opacity-80'}`}>
              <Text className="text-[34px]">{pack.flag}</Text>
              <View className="flex-1">
                <View className="flex-row items-center gap-2">
                  <Text
                    className={`font-display-bold text-[17px] ${pack.home ? 'text-paper' : 'text-forest'}`}>
                    {pack.name}
                  </Text>
                  {pack.home ? (
                    <View className="rounded-full bg-primary px-2 py-0.5">
                      <Text className="font-body-extrabold text-[9px] uppercase tracking-[1px] text-forest">
                        Home pack
                      </Text>
                    </View>
                  ) : null}
                  {pack.locked ? <Lock size={14} color={COLORS.forest} /> : null}
                </View>
                <Text
                  className={`mt-0.5 font-body-semibold text-[12px] ${
                    pack.home ? 'text-paper/60' : 'text-forest/60'
                  }`}>
                  {pack.faces} faces · {Math.round(pack.progress * 100)}% explored
                </Text>
                <View className="mt-2.5">
                  <ProgressBar
                    value={pack.progress}
                    trackClassName={pack.home ? 'bg-paper/15' : 'bg-paper'}
                    height={6}
                  />
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
