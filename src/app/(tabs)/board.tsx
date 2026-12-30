import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingScreen } from '@/components/ui';
import { COLORS } from '@/constants/colors';
import { useAuth } from '@/lib/auth-context';
import { countryName, flagEmoji } from '@/lib/countries';
import { useGame } from '@/lib/game-context';
import { LEADERBOARDS } from '@/lib/mock-data';
import { fetchLeaderboard, type LeaderboardRow } from '@/lib/server-game';

type BoardTab = 'weekly' | 'friends' | 'country';
const TABS: { id: BoardTab; label: string }[] = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'friends', label: 'Friends' },
  { id: 'country', label: 'Country' },
];

interface DisplayEntry {
  key: string;
  rank: number | null;
  name: string;
  xp: number;
  flag: string;
  initials: string;
  me?: boolean;
}

function initials(name: string): string {
  return name.replace('@', '').slice(0, 2).toUpperCase();
}

function PodiumCard({ entry, tall }: { entry: DisplayEntry; tall?: boolean }) {
  return (
    <View
      className={`flex-1 items-center rounded-[24px] p-3 ${tall ? 'bg-primary pb-5 pt-6' : 'bg-mint pt-5'}`}>
      <View className="h-14 w-14 items-center justify-center rounded-full border-2 border-forest/10 bg-paper">
        <Text className="font-body-extrabold text-[15px] text-forest">{entry.initials}</Text>
      </View>
      <Text className="mt-2 font-display-bold text-[22px] text-forest">#{entry.rank ?? '—'}</Text>
      <Text className="font-body-extrabold text-[13px] text-forest" numberOfLines={1}>
        {entry.flag} {entry.name}
      </Text>
      <Text className="font-body-bold text-[12px] text-forest/60">{entry.xp.toLocaleString()} XP</Text>
    </View>
  );
}

export default function BoardScreen() {
  const { ready, state, level } = useGame();
  const auth = useAuth();
  const [tab, setTab] = useState<BoardTab>('weekly');
  const [serverRows, setServerRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const serverMode = auth.serverMode;

  const load = useCallback(async () => {
    if (!serverMode || tab === 'friends') return;
    setLoading(true);
    setError(null);
    try {
      setServerRows(await fetchLeaderboard(tab));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [serverMode, tab]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!serverMode && !ready) return <LoadingScreen />;

  const entries: DisplayEntry[] = serverMode
    ? tab === 'friends'
      ? []
      : serverRows.map((row) => ({
          key: `${row.username}-${row.rank ?? 'me'}`,
          rank: row.rank,
          name: `@${row.username}`,
          xp: row.weeklyXp,
          flag: flagEmoji(row.countryCode ?? 'LK'),
          initials: initials(row.username),
          me: row.isMe,
        }))
    : LEADERBOARDS[tab]
        .map((e) => (e.me ? { ...e, xp: state.weeklyXp, flag: '🇱🇰' } : e))
        .sort((a, b) => b.xp - a.xp)
        .map((e, i) => ({
          key: `${tab}-${e.name}`,
          rank: i + 1,
          name: e.name,
          xp: e.xp,
          flag: e.flag,
          initials: e.initials,
          me: e.me,
        }));
  const ranked = entries.filter((e) => e.rank !== null);
  const [first, second, third] = ranked;
  const rest = entries.filter((e) => e !== first && e !== second && e !== third);
  const countryLabel = countryName(auth.profile?.countryCode);

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <ScrollView contentContainerClassName="pb-28" showsVerticalScrollIndicator={false}>
        <View className="rounded-b-[28px] bg-forest px-5 pb-8 pt-4">
          <Text className="font-display text-[28px] text-paper">Leaderboard</Text>
          <Text className="mt-1.5 font-body-semibold text-[13px] text-paper/60">
            {serverMode
              ? tab === 'weekly'
                ? 'Weekly board · resets Monday 00:00 UTC'
                : tab === 'friends'
                  ? 'Friends board coming soon'
                  : `${countryLabel} · resets Monday 00:00 UTC`
              : tab === 'weekly'
                ? 'Weekly board · resets Monday · local demo, rivals mock'
                : tab === 'friends'
                  ? 'Your friends this week · local demo, rivals mock'
                  : 'Sri Lanka · resets Monday · local demo, rivals mock'}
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

        {serverMode && tab === 'friends' ? (
          <View className="mx-4 mt-6 rounded-[24px] bg-mint p-5">
            <Text className="font-display-bold text-[18px] text-forest">Friends coming soon</Text>
            <Text className="mt-1.5 font-body-semibold text-[13px] leading-[19px] text-forest/60">
              Weekly and Country boards are live. Friends arrive with the social phase — no mock
              rivals here.
            </Text>
          </View>
        ) : loading && entries.length === 0 ? (
          <View className="mt-10 items-center gap-2">
            <ActivityIndicator color={COLORS.forest} />
            <Text className="font-body-bold text-[13px] text-forest/60">Loading board…</Text>
          </View>
        ) : error ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry loading leaderboard"
            onPress={() => void load()}
            className="mx-4 mt-6 rounded-[24px] bg-mint p-5 active:opacity-80">
            <Text className="font-body-semibold text-[13px] leading-[19px] text-forest/70">
              {error} Tap to retry.
            </Text>
          </Pressable>
        ) : entries.length === 0 ? (
          <View className="mx-4 mt-6 rounded-[24px] bg-mint p-5">
            <Text className="font-display-bold text-[18px] text-forest">No XP yet this week</Text>
            <Text className="mt-1.5 font-body-semibold text-[13px] leading-[19px] text-forest/60">
              Play a round and name a face to claim the first spot.
            </Text>
          </View>
        ) : (
          <>
            <View className="-mt-5 flex-row items-end gap-2 px-4">
              {second ? <PodiumCard entry={second} /> : null}
              {first ? <PodiumCard entry={first} tall /> : null}
              {third ? <PodiumCard entry={third} /> : null}
            </View>

            <View className="mt-5 gap-2.5 px-4">
              {rest.map((entry) => (
                <View
                  key={entry.key}
                  accessibilityLabel={`Rank ${entry.rank ?? 'unranked'}, ${entry.name}, ${entry.xp} XP${entry.me ? ', you' : ''}`}
                  className={`flex-row items-center gap-3 rounded-[20px] p-3.5 ${
                    entry.me ? 'border-2 border-primary bg-mint' : 'bg-mint/60'
                  }`}>
                  <Text className="w-8 text-center font-display-bold text-[17px] text-forest">
                    {entry.rank ?? '—'}
                  </Text>
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-paper">
                    <Text className="font-body-extrabold text-[13px] text-forest">
                      {entry.initials}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="font-body-extrabold text-[14px] text-forest">
                      {entry.flag} {entry.name}
                      {entry.me ? ' · You' : ''}
                    </Text>
                    <Text className="font-body-semibold text-[12px] text-forest/55">
                      {entry.me && !serverMode
                        ? `Level ${level.level} · ${level.title} · this week`
                        : entry.me
                          ? 'Your weekly XP'
                          : 'Explorer'}
                    </Text>
                  </View>
                  <Text className="font-body-extrabold text-[14px] text-forest">
                    {entry.xp.toLocaleString()} XP
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
