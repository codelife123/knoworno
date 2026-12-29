import { router } from 'expo-router';
import { Coins, Flame, Lock, Play, Zap } from 'lucide-react-native';
import { Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Hearts, LoadingScreen, Pill, ProgressBar, SectionTitle } from '@/components/ui';
import { COLORS } from '@/constants/colors';
import { useAuth } from '@/lib/auth-context';
import { countryName, flagEmoji } from '@/lib/countries';
import { useGame } from '@/lib/game-context';
import { formatCountdown, msUntilNextHeart } from '@/lib/game-engine';
import { COUNTRY_PACKS, MOCK_FACES } from '@/lib/mock-data';
import { useEffect, useState } from 'react';

const MODES = [
  { id: 'tour', title: 'World Tour', sub: '10 countries • 100 faces', icon: '🌍', locked: false },
  { id: 'daily', title: 'Daily Quiz', sub: 'New challenge every day', icon: '⚡️', locked: false },
  { id: 'flag', title: 'Flag Master', sub: 'Guess by flag & silhouette', icon: '🚩', locked: true },
  { id: 'streak', title: 'Streak Rush', sub: '60 sec speed run', icon: '🔥', locked: true },
] as const;

export default function HomeScreen() {
  const { ready, state, level, refresh } = useGame();
  const auth = useAuth();
  const [nowMs, setNowMs] = useState(() => Date.now());
  // Tick once a second only while a heart refill countdown is visible.
  const nextHeartMs = ready ? msUntilNextHeart(state, nowMs) : null;
  useEffect(() => {
    if (nextHeartMs === null) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
      refresh();
    }, 1000);
    return () => clearInterval(id);
  }, [nextHeartMs === null, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) return <LoadingScreen />;
  const p = state;
  const play = (mode: 'tour' | 'daily' | 'country', country?: string) =>
    router.navigate({
      pathname: '/(tabs)/play',
      params: { mode, country: country ?? '', session: String(Date.now()) },
    });
  // Pack progress from unique seen faces in that country (mock deck);
  // packs without mock faces keep their labelled mock progress.
  const packProgress = (code: string, fallback: number) => {
    const facesInPack = MOCK_FACES.filter((f) => f.countryCode === code);
    if (facesInPack.length === 0) return fallback;
    const seen = facesInPack.filter((f) => state.seenFaceIds.includes(f.id)).length;
    return seen / facesInPack.length;
  };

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
              {nextHeartMs !== null ? (
                <Text className="font-body-bold text-[11px] text-paper/60">
                  Next heart in {formatCountdown(nextHeartMs)}
                </Text>
              ) : null}
            </View>
          </View>

          <View className="mt-6 rounded-[24px] bg-paper/10 p-4">
            <View className="flex-row items-center justify-between">
              <Text className="font-body-extrabold text-[13px] text-paper">
                Level {level.level} · {level.title}
              </Text>
              <Text className="font-body-bold text-[12px] text-paper/60">
                {level.xpIntoLevel.toLocaleString()} / {level.xpForNextLevel.toLocaleString()} XP
              </Text>
            </View>
            <View className="mt-3">
              <ProgressBar value={level.progress} trackClassName="bg-paper/15" />
            </View>
            <View className="mt-4 flex-row items-center justify-between">
              <View className="flex-row items-center gap-1.5">
                <Coins size={16} color={COLORS.primary} />
                <Text className="font-body-extrabold text-[14px] text-paper">
                  {p.coins.toLocaleString()} coins
                </Text>
              </View>
              <Text className="font-body-bold text-[12px] text-paper/60">
                🇱🇰 Sri Lanka{p.ageGroup ? ` · ${p.ageGroup}` : ''}
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue playing"
            onPress={() => play('country', 'LK')}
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
              onPress={() => play(mode.id === 'daily' ? 'daily' : 'tour')}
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
            <Text className="font-body-bold text-[12px] text-forest/50">Seen faces</Text>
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
                  : `Play ${pack.name} pack, ${Math.round(packProgress(pack.code, pack.progress) * 100)} percent explored`
              }
              accessibilityState={{ disabled: !!pack.locked }}
              disabled={pack.locked}
              onPress={() => play('country', pack.code)}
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
                  {pack.faces} faces · {Math.round(packProgress(pack.code, pack.progress) * 100)}% explored
                </Text>
                <View className="mt-2.5">
                  <ProgressBar
                    value={packProgress(pack.code, pack.progress)}
                    trackClassName={pack.home ? 'bg-paper/15' : 'bg-paper'}
                    height={6}
                  />
                </View>
              </View>
            </Pressable>
          ))}
        </View>

        {/* Account (Phase 4A: identity only; gameplay sync lands in 4B) */}
        <SectionTitle>Account</SectionTitle>
        <View className="mx-4 rounded-[24px] bg-mint p-4">
          {auth.configured && auth.profile ? (
            <>
              <View className="flex-row items-center gap-3">
                {auth.profile.avatarUrl ? (
                  <Image
                    source={{ uri: auth.profile.avatarUrl }}
                    accessibilityLabel="Your avatar"
                    className="h-12 w-12 rounded-full bg-paper"
                  />
                ) : (
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-forest">
                    <Text className="font-body-extrabold text-[15px] text-primary">
                      {(auth.profile.username ?? '?').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View className="flex-1">
                  <Text className="font-display-bold text-[17px] text-forest">
                    @{auth.profile.username ?? 'explorer'}
                  </Text>
                  <Text className="font-body-semibold text-[12px] text-forest/60">
                    {flagEmoji(auth.profile.countryCode ?? 'LK')}{' '}
                    {countryName(auth.profile.countryCode)}
                    {auth.profile.ageGroup ? ` · ${auth.profile.ageGroup}` : ''}
                  </Text>
                </View>
              </View>
              <Text className="mt-3 font-body-semibold text-[12px] leading-[17px] text-forest/60">
                Signed in. Gameplay still uses your local profile until server
                sync lands in Phase 4B.
              </Text>
              <View className="mt-4 flex-row gap-3">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sign out"
                  onPress={() => auth.signOut()}
                  className="min-h-[48px] flex-1 items-center justify-center rounded-full bg-forest active:opacity-80">
                  <Text className="font-body-extrabold text-[14px] text-paper">Sign out</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete account"
                  onPress={() =>
                    Alert.alert(
                      'Delete account?',
                      'This permanently deletes your KnowOrNo account and server data. Local demo progress on this device stays.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: async () => {
                            const { error } = await auth.deleteAccount();
                            if (error) Alert.alert('Could not delete account', error);
                          },
                        },
                      ],
                    )
                  }
                  className="min-h-[48px] flex-1 items-center justify-center rounded-full bg-paper active:opacity-80">
                  <Text className="font-body-extrabold text-[14px] text-forest">Delete account</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <Text className="font-body-semibold text-[13px] leading-[19px] text-forest/70">
              {auth.configured
                ? 'Local demo mode. Sign in from a fresh launch to use your server profile.'
                : 'Local demo mode — add Supabase values to .env to enable sign-in. See docs/phase4a-setup.md.'}
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
