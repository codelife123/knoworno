import { router } from 'expo-router';
import { Check, Coins, Lightbulb, Scissors, Sparkles, Type, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Hearts, LoadingScreen, Pill, PrimaryButton, ProgressBar } from '@/components/ui';
import { COLORS } from '@/constants/colors';
import { GAME } from '@/constants/game';
import { useAuth } from '@/lib/auth-context';
import { countryName, flagEmoji } from '@/lib/countries';
import { formatCountdown, levelInfo } from '@/lib/game-engine';
import {
  applyServerAnswer,
  finishServerRound,
  formatRate,
  grantMockAdHeart,
  newAttemptKey,
  purchaseServerHint,
  startServerRound,
  type AnswerSnapshot,
  type ServerPlayMode,
  type ServerRound,
} from '@/lib/server-game';

type Stage = 'ask' | 'names' | 'reveal';

const CATEGORY_LABEL: Record<string, string> = {
  sport: 'Sport',
  cinema: 'Cinema',
  music: 'Music',
  creators: 'Creator',
  'public-life': 'Public life',
  other: 'Icon',
};

const MODE_LABEL: Record<ServerPlayMode, string> = {
  tour: 'World Tour',
  daily: 'Daily Quiz',
  country: 'Country pack',
};

/**
 * Phase 4B server round: deck, answers, hints, hearts and stats all come
 * from Supabase RPCs. Answers apply server-side before reveal; retries
 * reuse the same idempotency key so rewards never double-apply.
 */
export function ServerRoundScreen({
  mode,
  packId,
}: {
  mode: ServerPlayMode;
  packId?: string;
}) {
  const auth = useAuth();
  const [round, setRound] = useState<ServerRound | null>(null);
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>('ask');
  const [snapshot, setSnapshot] = useState<AnswerSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingAnswer, setPendingAnswer] = useState<{
    claimedKnow: boolean;
    pickedName: string | null;
    key: string;
  } | null>(null);
  const [showCategory, setShowCategory] = useState(false);
  const [removedOption, setRemovedOption] = useState<string | null>(null);
  const [firstLetter, setFirstLetter] = useState<string | null>(null);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [outOfHearts, setOutOfHearts] = useState(false);
  const [heartsDismissed, setHeartsDismissed] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const startedRef = useRef(false);
  const profile = auth.profile;

  const start = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const { round: next, profile: nextProfile } = await startServerRound(mode, packId);
      auth.applyServerProfile(nextProfile);
      setRound(next);
      const firstOpen = next.faces.findIndex((f) => !f.answered);
      setIndex(firstOpen === -1 ? Math.max(0, next.faces.length - 1) : firstOpen);
      setStage('ask');
      setSnapshot(null);
      if (!next.isPractice && (nextProfile?.hearts ?? profile?.hearts ?? 3) <= 0) {
        setOutOfHearts(true);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not start the round.';
      setError(message);
      if (message.includes('Out of hearts')) setOutOfHearts(true);
    } finally {
      setBusy(false);
    }
    // profile.hearts only for the initial gate; start once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, packId]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void start();
  }, [start]);

  const nextRefillMs = profile?.nextRefillAt
    ? Math.max(0, new Date(profile.nextRefillAt).getTime() - nowMs)
    : null;
  useEffect(() => {
    if (!profile || profile.hearts >= GAME.hearts.max) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
      if (profile.nextRefillAt && Date.now() >= new Date(profile.nextRefillAt).getTime()) {
        void auth.refreshProfile();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [auth, profile]);

  if (!round) {
    if (error) {
      return (
        <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
          <View className="flex-1 items-center justify-center px-6">
            <Text className="text-center font-display text-[26px] text-forest">
              Round unavailable
            </Text>
            <Text className="mt-3 text-center font-body-semibold text-[14px] leading-[20px] text-forest/60">
              {error}
            </Text>
            <View className="mt-6 w-full gap-3">
              {outOfHearts ? (
                <PrimaryButton
                  label={busy ? 'Granting…' : 'Watch ad for +1 heart (mock)'}
                  onPress={() => {
                    if (busy) return;
                    setBusy(true);
                    grantMockAdHeart()
                      .then((nextProfile) => {
                        auth.applyServerProfile(nextProfile);
                        setOutOfHearts(false);
                        setError(null);
                        return start();
                      })
                      .catch((e) =>
                        setError(e instanceof Error ? e.message : 'Mock ad failed.'),
                      )
                      .finally(() => setBusy(false));
                  }}
                />
              ) : null}
              <PrimaryButton label="Retry" onPress={() => void start()} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to home"
                onPress={() => router.navigate('/(tabs)')}
                className="min-h-[48px] items-center justify-center rounded-full active:opacity-70">
                <Text className="font-body-extrabold text-[14px] text-forest/60">Back home</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      );
    }
    return <LoadingScreen label="Dealing your faces…" />;
  }

  const face = round.faces[index];
  if (!face || !profile) return <LoadingScreen />;
  const isLast = index === round.faces.length - 1;
  const showOutOfHearts =
    !round.isPractice && profile.hearts <= 0 && !heartsDismissed && (stage !== 'reveal' || outOfHearts);
  const canAffordHint = profile.coins >= GAME.hintCosts.removeOneWrongName;

  const submitAnswer = async (claimedKnow: boolean, pickedName: string | null, key?: string) => {
    if (busy || stage === 'reveal') return;
    if (!round.isPractice && profile.hearts <= 0) {
      setOutOfHearts(true);
      setHeartsDismissed(false);
      return;
    }
    const attemptKey = key ?? newAttemptKey(round.sessionId, face.personId);
    setPendingAnswer({ claimedKnow, pickedName, key: attemptKey });
    setBusy(true);
    setError(null);
    try {
      const result = await applyServerAnswer({
        sessionId: round.sessionId,
        personId: face.personId,
        claimedKnow,
        pickedName,
        idempotencyKey: attemptKey,
      });
      auth.applyServerProfile(result.profile);
      if (result.round) setRound(result.round);
      setSnapshot(result);
      setPendingAnswer(null);
      setStage('reveal');
      if (!result.isPractice && (result.profile?.hearts ?? 3) <= 0) {
        setHeartsDismissed(false);
        setOutOfHearts(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Answer not saved. Retry.');
    } finally {
      setBusy(false);
    }
  };

  const handleHint = async (hint: 'remove-one' | 'first-letter') => {
    if (busy || stage !== 'names' || round.isPractice) return;
    if (hint === 'remove-one' && removedOption) return;
    if (hint === 'first-letter' && firstLetter) return;
    setBusy(true);
    setHintMessage(null);
    try {
      const result = await purchaseServerHint({
        sessionId: round.sessionId,
        personId: face.personId,
        hintType: hint,
        idempotencyKey: newAttemptKey(round.sessionId, `${face.personId}-${hint}`),
      });
      auth.applyServerProfile(result.profile);
      if (hint === 'remove-one') setRemovedOption(result.removedOption);
      else setFirstLetter(result.firstLetter);
    } catch (e) {
      setHintMessage(e instanceof Error ? e.message : 'Hint failed.');
    } finally {
      setBusy(false);
    }
  };

  const next = async () => {
    if (busy) return;
    if (isLast) {
      setBusy(true);
      setError(null);
      try {
        const { round: finished, profile: nextProfile } = await finishServerRound(round.sessionId);
        auth.applyServerProfile(nextProfile);
        router.push({
          pathname: '/result',
          params: {
            mode,
            server: '1',
            practice: finished.isPractice ? '1' : '',
            score: String(finished.score),
            correct: String(finished.correctCount),
            total: String(finished.totalFaces),
            xp: String(finished.xpEarned),
            coins: String(finished.coinsEarned),
            recognized: String(finished.recognizedCount),
          },
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not finish the round.');
      } finally {
        setBusy(false);
      }
      return;
    }
    setIndex((i) => i + 1);
    setStage('ask');
    setSnapshot(null);
    setShowCategory(false);
    setRemovedOption(null);
    setFirstLetter(null);
    setHintMessage(null);
    setError(null);
  };

  const stats = snapshot?.stats;
  const globalReady = !!stats && stats.global.sampleSize >= stats.minSampleSize;
  const countryReady = !!stats && stats.country.sampleSize >= stats.minSampleSize;
  const leveledUp =
    !!snapshot &&
    snapshot.xpDelta > 0 &&
    !!snapshot.profile &&
    levelInfo(snapshot.profile.xp).level > levelInfo(snapshot.profile.xp - snapshot.xpDelta).level;

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <ScrollView contentContainerClassName="pb-28" showsVerticalScrollIndicator={false}>
        <View className="rounded-b-[28px] bg-forest px-5 pb-5 pt-4">
          <View className="flex-row items-center justify-between">
            <View>
              <Hearts hearts={profile.hearts} />
              {nextRefillMs !== null && profile.hearts < GAME.hearts.max ? (
                <Text className="mt-1 font-body-bold text-[11px] text-paper/60">
                  Next heart in {formatCountdown(nextRefillMs)}
                </Text>
              ) : null}
            </View>
            <View className="flex-row items-center gap-2">
              <Pill>
                <Coins size={14} color={COLORS.primary} />
                <Text className="font-body-extrabold text-[13px] text-paper">
                  {profile.coins.toLocaleString()}
                </Text>
              </Pill>
              <Pill tone="primary">
                <Text className="font-body-extrabold text-[13px] text-forest">
                  {round.score} pts
                </Text>
              </Pill>
            </View>
          </View>
          <View className="mt-4 flex-row items-center justify-between">
            <Text className="font-body-extrabold text-[12px] uppercase tracking-[2px] text-paper/60">
              {MODE_LABEL[mode]}
              {round.isPractice ? ' · Practice' : ''} · Face {index + 1} / {round.faces.length}
            </Text>
            <Pill tone="mint">
              <Text className="font-body-extrabold text-[11px] uppercase tracking-[1px] text-forest">
                {flagEmoji(face.countryCode)} {face.countryName}
              </Text>
            </Pill>
          </View>
          <View className="mt-3">
            <ProgressBar value={(index + 1) / round.faces.length} trackClassName="bg-paper/15" height={6} />
          </View>
        </View>

        <View className="px-4 pt-5">
          <View className="h-[300px] overflow-hidden rounded-[32px] bg-forest">
            <View className="absolute left-8 top-8 h-2 w-2 rounded-full bg-primary/60" />
            <View className="absolute right-16 top-20 h-3 w-3 rounded-full bg-mint/40" />
            <View className="absolute bottom-24 left-16 h-2 w-2 rounded-full bg-primary/40" />
            <View className="flex-1 items-center justify-center">
              <View className="h-[160px] w-[160px] items-center justify-center rounded-full bg-mint/10">
                <View className="h-[120px] w-[120px] items-center justify-center rounded-full bg-mint/20">
                  <Text className="font-display text-[44px] text-mint">{face.initials}</Text>
                </View>
              </View>
              <Text className="mt-3 font-body-bold text-[11px] uppercase tracking-[2px] text-paper/40">
                Photo placeholder
              </Text>
            </View>
            <View className="absolute inset-x-0 bottom-0 p-5">
              <Text className="font-body-extrabold text-[11px] uppercase tracking-[2px] text-paper/50">
                {stage === 'reveal' && snapshot ? snapshot.correctName : 'Guess the icon'}
              </Text>
              <Text className="mt-1 font-display-bold text-[22px] text-paper">
                {stage === 'ask'
                  ? 'Know them?'
                  : stage === 'names'
                    ? "What's their name?"
                    : snapshot?.outcome === 'yes-correct'
                      ? 'You knew them!'
                      : snapshot?.outcome === 'yes-wrong'
                        ? 'Face known, name missed'
                        : 'Now you know'}
              </Text>
              {showCategory && stage !== 'reveal' ? (
                <Text className="mt-1.5 font-body-bold text-[13px] text-primary">
                  {CATEGORY_LABEL[face.category]} from {face.countryName}
                </Text>
              ) : null}
              {firstLetter && stage === 'names' ? (
                <Text className="mt-1.5 font-body-bold text-[13px] text-primary">
                  Their name starts with “{firstLetter}”
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {stage !== 'reveal' ? (
          <View className="mt-4 px-4">
            <View className="flex-row gap-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Free hint: category and country. ${CATEGORY_LABEL[face.category]} from ${face.countryName}`}
                accessibilityState={{ disabled: showCategory }}
                disabled={showCategory}
                onPress={() => setShowCategory(true)}
                className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-2 ${
                  showCategory ? 'bg-mint/60' : 'bg-mint active:opacity-80'
                }`}>
                <Lightbulb size={14} color={COLORS.forest} />
                <Text className="font-body-extrabold text-[12px] text-forest">
                  {showCategory ? 'Hint shown' : `${CATEGORY_LABEL[face.category]} · Free`}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove one wrong name hint, 50 coins"
                accessibilityState={{
                  disabled: stage !== 'names' || !!removedOption || !canAffordHint || round.isPractice || busy,
                }}
                disabled={stage !== 'names' || !!removedOption || !canAffordHint || round.isPractice || busy}
                onPress={() => void handleHint('remove-one')}
                className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-2 ${
                  stage === 'names' && !removedOption && canAffordHint && !round.isPractice
                    ? 'bg-mint active:opacity-80'
                    : 'bg-mint/60'
                }`}>
                <Scissors size={14} color={COLORS.forest} />
                <Text className="font-body-extrabold text-[12px] text-forest">
                  {removedOption ? 'Removed ✓' : 'Remove one · 50'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="First letter hint, 50 coins"
                accessibilityState={{
                  disabled: stage !== 'names' || !!firstLetter || !canAffordHint || round.isPractice || busy,
                }}
                disabled={stage !== 'names' || !!firstLetter || !canAffordHint || round.isPractice || busy}
                onPress={() => void handleHint('first-letter')}
                className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-2 ${
                  stage === 'names' && !firstLetter && canAffordHint && !round.isPractice
                    ? 'bg-mint active:opacity-80'
                    : 'bg-mint/60'
                }`}>
                <Type size={14} color={COLORS.forest} />
                <Text className="font-body-extrabold text-[12px] text-forest">
                  {firstLetter ? `Starts “${firstLetter}”` : 'First letter · 50'}
                </Text>
              </Pressable>
            </View>
            {round.isPractice ? (
              <Text className="mt-2 text-center font-body-semibold text-[11px] text-forest/50">
                Practice replay — no XP, coins, heart loss or paid hints.
              </Text>
            ) : stage === 'names' && !canAffordHint && !removedOption && !firstLetter ? (
              <Text className="mt-2 text-center font-body-semibold text-[11px] text-forest/50">
                Paid hints need 50 coins — you have {profile.coins}. Correct answers earn 10.
              </Text>
            ) : null}
            {hintMessage ? (
              <Text className="mt-2 text-center font-body-semibold text-[11px] text-forest/60">
                {hintMessage}
              </Text>
            ) : null}
          </View>
        ) : null}

        {error ? (
          <View className="mx-4 mt-4 rounded-[20px] bg-mint p-4">
            <Text className="font-body-semibold text-[13px] leading-[19px] text-forest/70">
              {error}
            </Text>
            {pendingAnswer ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retry saving answer"
                disabled={busy}
                onPress={() =>
                  void submitAnswer(pendingAnswer.claimedKnow, pendingAnswer.pickedName, pendingAnswer.key)
                }
                className="mt-3 min-h-[44px] items-center justify-center rounded-full bg-primary active:opacity-80">
                <Text className="font-body-extrabold text-[14px] text-forest">Retry answer</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {busy ? (
          <View className="mt-5 flex-row items-center justify-center gap-2">
            <ActivityIndicator color={COLORS.forest} />
            <Text className="font-body-bold text-[13px] text-forest/60">Saving to server…</Text>
          </View>
        ) : null}

        {stage === 'ask' ? (
          <View className="mt-5 flex-row gap-3 px-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Yes, I know them"
              disabled={busy}
              onPress={() =>
                !round.isPractice && profile.hearts <= 0
                  ? (setHeartsDismissed(false), setOutOfHearts(true))
                  : setStage('names')
              }
              className="min-h-[60px] flex-1 items-center justify-center rounded-full bg-primary active:opacity-80">
              <Text className="font-body-extrabold text-[17px] text-forest">Yes, I know</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="No, I don't know them"
              disabled={busy}
              onPress={() => void submitAnswer(false, null)}
              className="min-h-[60px] flex-1 items-center justify-center rounded-full border-2 border-forest bg-paper active:opacity-80">
              <Text className="font-body-extrabold text-[17px] text-forest">No</Text>
            </Pressable>
          </View>
        ) : null}

        {stage === 'names' ? (
          <View className="mt-5 gap-2.5 px-4">
            {face.options.map((option, i) => {
              const removed = option === removedOption;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={removed ? `${option}, removed by hint` : `Pick ${option}`}
                  accessibilityState={{ disabled: removed || busy }}
                  disabled={removed || busy}
                  onPress={() => void submitAnswer(true, option)}
                  className={`min-h-[60px] flex-row items-center gap-3 rounded-[18px] border px-5 py-4 ${
                    removed ? 'border-mint bg-mint/50 opacity-60' : 'border-mint bg-paper active:bg-mint'
                  }`}>
                  <View className="h-8 w-8 items-center justify-center rounded-full border border-mint bg-paper">
                    <Text className="font-body-extrabold text-[12px] text-forest/60">
                      {String.fromCharCode(65 + i)}
                    </Text>
                  </View>
                  <Text
                    className={`font-body-extrabold text-[15px] text-forest ${
                      removed ? 'line-through' : ''
                    }`}>
                    {option}
                  </Text>
                  {removed ? (
                    <Text className="ml-auto font-body-bold text-[11px] uppercase tracking-[1px] text-forest/50">
                      Removed
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
            <Text className="mt-1 text-center font-body-semibold text-[11px] text-forest/40">
              {round.isPractice ? 'Practice — wrong picks cost nothing' : 'Wrong pick costs 1 heart'}
            </Text>
          </View>
        ) : null}

        {stage === 'reveal' && snapshot ? (
          <View className="px-4 pt-5">
            <View className="rounded-[24px] bg-mint p-5">
              <View className="flex-row items-center gap-2">
                {snapshot.outcome === 'yes-correct' ? (
                  <Check size={18} color={COLORS.forest} />
                ) : snapshot.outcome === 'yes-wrong' ? (
                  <X size={18} color={COLORS.forest} />
                ) : (
                  <Sparkles size={18} color={COLORS.forest} />
                )}
                <Text className="flex-1 font-display-bold text-[18px] text-forest">
                  {snapshot.isPractice
                    ? snapshot.outcome === 'yes-correct'
                      ? 'Correct — practice, no rewards'
                      : snapshot.outcome === 'yes-wrong'
                        ? `You picked ${snapshot.pickedName}. That was ${snapshot.correctName}`
                        : `Honest No. That was ${snapshot.correctName}`
                    : snapshot.outcome === 'yes-correct'
                      ? `+100 pts · +50 XP · +10 coins${leveledUp ? ' · Level up!' : ''}`
                      : snapshot.outcome === 'yes-wrong'
                        ? `You picked ${snapshot.pickedName}. That was ${snapshot.correctName} — −1 heart`
                        : `Honest No · +10 pts. That was ${snapshot.correctName}`}
                </Text>
              </View>
              <Text className="mt-2 font-body-semibold text-[13px] leading-[19px] text-forest/70">
                {snapshot.hint}.
                {globalReady && stats
                  ? ` ${formatRate(stats.global.recognitionRate)} recognize this face, only ${formatRate(stats.global.nameRate)} can name them${
                      snapshot.outcome === 'yes-correct'
                        ? ` — you're in the ${formatRate(stats.global.nameRate)}.`
                        : snapshot.outcome === 'yes-wrong'
                          ? ` — you're in the ${formatRate(stats.global.faceOnlyRate)} who know the face only.`
                          : '.'
                    }`
                  : ' New face — stats coming once 30 players have tried it.'}
                {countryReady && stats
                  ? ` In ${countryName(stats.country.countryCode)}, ${formatRate(stats.country.nameRate)} know the name.`
                  : ''}
              </Text>
              {globalReady && stats ? (
                <View className="mt-4 gap-2.5">
                  <View>
                    <View className="mb-1 flex-row justify-between">
                      <Text className="font-body-extrabold text-[11px] uppercase tracking-[1px] text-forest/60">
                        Recognize by picture
                      </Text>
                      <Text className="font-body-extrabold text-[12px] text-forest">
                        {formatRate(stats.global.recognitionRate)}
                      </Text>
                    </View>
                    <ProgressBar
                      value={stats.global.recognitionRate ?? 0}
                      trackClassName="bg-paper"
                      height={8}
                    />
                  </View>
                  <View>
                    <View className="mb-1 flex-row justify-between">
                      <Text className="font-body-extrabold text-[11px] uppercase tracking-[1px] text-forest/60">
                        Know the name
                      </Text>
                      <Text className="font-body-extrabold text-[12px] text-forest">
                        {formatRate(stats.global.nameRate)}
                      </Text>
                    </View>
                    <ProgressBar value={stats.global.nameRate ?? 0} trackClassName="bg-paper" height={8} />
                  </View>
                </View>
              ) : null}
              <Text className="mt-3 font-body-bold text-[10px] uppercase tracking-[1.5px] text-forest/40">
                {globalReady
                  ? `Real stats · ${stats?.global.sampleSize} first attempts`
                  : `Stats unlock at 30 first attempts · ${stats?.global.sampleSize ?? 0} so far`}
                {snapshot.isFirstAttempt ? ' · your first try counts' : ''}
              </Text>
            </View>
            <View className="mt-4">
              <PrimaryButton
                label={busy ? 'Saving…' : isLast ? 'See result' : 'Next face'}
                onPress={() => void next()}
              />
            </View>
          </View>
        ) : null}
      </ScrollView>

      <Modal
        visible={showOutOfHearts}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (profile.hearts > 0) setOutOfHearts(false);
        }}>
        <View className="flex-1 items-center justify-center bg-forest/70 px-5">
          <View className="w-full rounded-[32px] bg-paper p-6">
            <Text className="text-center text-[44px]">😵‍💫</Text>
            <Text className="mt-2 text-center font-display text-[30px] leading-[32px] text-forest">
              Out of{'\n'}Hearts!
            </Text>
            <Text className="mx-auto mt-3 max-w-[260px] text-center font-body-semibold text-[14px] leading-[20px] text-forest/60">
              Every legend stumbled before shining. Hearts refill 1 every 30 minutes on server
              time — your progress is saved.
            </Text>
            <View className="mt-5 flex-row gap-3">
              <View className="flex-1 rounded-[20px] bg-mint p-4">
                <Text className="font-body-extrabold text-[10px] uppercase tracking-[1.5px] text-forest/50">
                  Progress saved
                </Text>
                <Text className="mt-1 font-display-bold text-[22px] text-forest">
                  {round.answeredCount}/{round.faces.length}
                </Text>
                <Text className="font-body-semibold text-[11px] text-forest/60">faces answered</Text>
              </View>
              <View className="flex-1 rounded-[20px] bg-mint p-4">
                <Text className="font-body-extrabold text-[10px] uppercase tracking-[1.5px] text-forest/50">
                  Next heart
                </Text>
                <Text className="mt-1 font-display-bold text-[22px] text-forest">
                  {nextRefillMs !== null ? formatCountdown(nextRefillMs) : '—'}
                </Text>
                <Text className="font-body-semibold text-[11px] text-forest/60">server timer</Text>
              </View>
            </View>
            {error ? (
              <Text className="mt-3 text-center font-body-semibold text-[12px] text-forest/60">
                {error}
              </Text>
            ) : null}
            <View className="mt-5 gap-2.5">
              <PrimaryButton
                label={busy ? 'Granting…' : 'Watch ad for +1 heart (mock)'}
                onPress={() => {
                  if (busy) return;
                  setBusy(true);
                  setError(null);
                  grantMockAdHeart()
                    .then((nextProfile) => {
                      auth.applyServerProfile(nextProfile);
                      setOutOfHearts(false);
                      if (!round) void start();
                    })
                    .catch((e) => setError(e instanceof Error ? e.message : 'Mock ad failed.'))
                    .finally(() => setBusy(false));
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go Pro for unlimited hearts"
                onPress={() => {
                  setOutOfHearts(false);
                  setHeartsDismissed(true);
                  router.navigate('/(tabs)/shop');
                }}
                className="min-h-[52px] items-center justify-center rounded-full bg-forest active:opacity-80">
                <Text className="font-body-extrabold text-[15px] text-paper">
                  Go Pro — unlimited hearts
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to home"
                onPress={() => {
                  setOutOfHearts(false);
                  setHeartsDismissed(true);
                  router.navigate('/(tabs)');
                }}
                className="min-h-[48px] items-center justify-center rounded-full active:opacity-70">
                <Text className="font-body-extrabold text-[14px] text-forest/60">Back home</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
