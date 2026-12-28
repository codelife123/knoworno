import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingScreen } from '@/components/ui';
import { useGame } from '@/lib/game-context';
import { LEADERBOARDS, type LeaderboardEntry } from '@/lib/mock-data';

type BoardTab = keyof typeof LEADERBOARDS;
const TABS: { id: BoardTab; label: string }[] = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'friends', label: 'Friends' },
  { id: 'country', label: 'Country' },
];

function PodiumCard({ entry, tall }: { entry: LeaderboardEntry; tall?: boolean }) {
  return (
    <View
      className={`flex-1 items-center rounded-[24px] p-3 ${tall ? 'bg-primary pb-5 pt-6' : 'bg-mint pt-5'}`}>
      <View className="h-14 w-14 items-center justify-center rounded-full border-2 border-forest/10 bg-paper">
        <Text className="font-body-extrabold text-[15px] text-forest">{entry.initials}</Text>
      </View>
      <Text className="mt-2 font-display-bold text-[22px] text-forest">#{entry.rank}</Text>
      <Text className="font-body-extrabold text-[13px] text-forest" numberOfLines={1}>
        {entry.flag} {entry.name}
      </Text>
      <Text className="font-body-bold text-[12px] text-forest/60">{entry.xp.toLocaleString()} XP</Text>
    </View>
  );
}

export default function BoardScreen() {
  const { ready, state, level } = useGame();
  const [tab, setTab] = useState<BoardTab>('weekly');
  if (!ready) return <LoadingScreen />;
  // Your row uses real local weekly XP; other rows stay mock until Phase 4.
  // Re-rank dynamically so your position moves as you earn XP.
  const entries = LEADERBOARDS[tab]
    .map((e) => (e.me ? { ...e, xp: state.weeklyXp, flag: '🇱🇰' } : e))
    .sort((a, b) => b.xp - a.xp)
    .map((e, i) => ({ ...e, rank: i + 1 }));
  const [first, second, third, ...rest] = entries;

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <ScrollView contentContainerClassName="pb-28" showsVerticalScrollIndicator={false}>
        <View className="rounded-b-[28px] bg-forest px-5 pb-8 pt-4">
          <Text className="font-display text-[28px] text-paper">Leaderboard</Text>
          <Text className="mt-1.5 font-body-semibold text-[13px] text-paper/60">
            {tab === 'weekly'
              ? 'Weekly board · resets Monday'
              : tab === 'friends'
                ? 'Your friends this week'
                : 'Sri Lanka · resets Monday'}{' '}
            · rivals mock, your XP real
          </Text>
          <View className="mt-5 flex-row rounded-full bg-paper/10 p-1">
            {TABS.map((t) => (
              <Pressable
                key={t.id}
                accessibilityRole="tab"
                accessibilityLabel={`${t.label} leaderboard`}
                accessibilityState={{ selected: tab === t.id }}
                onPress={() => setTab(t.id)}
                className={`min-h-[40px] flex-1 items-center justify-center rounded-full ${
                  tab === t.id ? 'bg-paper' : ''
                }`}>
                <Text
                  className={`font-body-extrabold text-[12px] uppercase tracking-[1px] ${
                    tab === t.id ? 'text-forest' : 'text-paper/60'
                  }`}>
                  {t.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="-mt-5 flex-row items-end gap-2 px-4">
          {second ? <PodiumCard entry={second} /> : null}
          {first ? <PodiumCard entry={first} tall /> : null}
          {third ? <PodiumCard entry={third} /> : null}
        </View>

        <View className="mt-5 gap-2.5 px-4">
          {rest.map((entry) => (
            <View
              key={`${tab}-${entry.name}`}
              accessibilityLabel={`Rank ${entry.rank}, ${entry.name}, ${entry.xp} XP${entry.me ? ', you' : ''}`}
              className={`flex-row items-center gap-3 rounded-[20px] p-3.5 ${
                entry.me ? 'border-2 border-primary bg-mint' : 'bg-mint/60'
              }`}>
              <Text className="w-8 text-center font-display-bold text-[17px] text-forest">
                {entry.rank}
              </Text>
              <View className="h-11 w-11 items-center justify-center rounded-full bg-paper">
                <Text className="font-body-extrabold text-[13px] text-forest">{entry.initials}</Text>
              </View>
              <View className="flex-1">
                <Text className="font-body-extrabold text-[14px] text-forest">
                  {entry.flag} {entry.name}
                  {entry.me ? ' · You' : ''}
                </Text>
                <Text className="font-body-semibold text-[12px] text-forest/55">
                  {entry.me ? `Level ${level.level} · ${level.title} · this week` : 'Explorer'}
                </Text>
              </View>
              <Text className="font-body-extrabold text-[14px] text-forest">
                {entry.xp.toLocaleString()} XP
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
