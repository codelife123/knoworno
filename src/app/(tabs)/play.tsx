import { router, useLocalSearchParams } from 'expo-router';
import { Check, Coins, Lightbulb, Scissors, Sparkles, Type, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ServerRoundScreen } from '@/components/server-round';
import { Hearts, LoadingScreen, Pill, PrimaryButton, ProgressBar } from '@/components/ui';
import { COLORS } from '@/constants/colors';
import { GAME } from '@/constants/game';
import { useAuth } from '@/lib/auth-context';
import { useGame } from '@/lib/game-context';
import {
  buildDeck,
  formatCountdown,
  localDateKey,
  msUntilNextHeart,
  pickRemovedOption,
  seededRng,
  shuffledOptions,
  type PlayMode,
} from '@/lib/game-engine';
import { MOCK_FACES } from '@/lib/mock-data';
import type { AttemptOutcome } from '@/types';

type Stage = 'ask' | 'names' | 'reveal';

const CATEGORY_LABEL: Record<string, string> = {
  sport: 'Sport',
  cinema: 'Cinema',
  music: 'Music',
  creators: 'Creator',
  'public-life': 'Public life',
  other: 'Icon',
};

const MODE_LABEL: Record<PlayMode, string> = {
  tour: 'World Tour',
  daily: 'Daily Quiz',
  country: 'Country pack',
};

export default function PlayScreen() {
  const params = useLocalSearchParams<{ mode?: string; country?: string; pack?: string; session?: string }>();
  const mode: PlayMode = params.mode === 'daily' || params.mode === 'country' ? params.mode : 'tour';
  const sessionSeed = params.session ?? 'first-session';
  const auth = useAuth();
  if (auth.serverMode) {
    return (
      <ServerRoundScreen
        key={`${mode}-${sessionSeed}`}
        mode={mode}
        packId={params.pack ?? params.country}
      />
    );
  }
  // New session param = fresh round; same session resumes where you left off
  // (rewards were already applied per answer, so resuming can't double-pay).
  return <Round key={`${mode}-${sessionSeed}`} mode={mode} sessionSeed={sessionSeed} />;
}

function Round({ mode, sessionSeed }: { mode: PlayMode; sessionSeed: string }) {
  const { ready, state, answer, buyHint, mockAdHeart, finishRound, refresh } = useGame();
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>('ask');
  const [outcome, setOutcome] = useState<AttemptOutcome | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [leveledUp, setLeveledUp] = useState(false);
  const [score, setScore] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [coinsEarned, setCoinsEarned] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [recognized, setRecognized] = useState(0);
  const [showCategory, setShowCategory] = useState(false);
  const [removedOption, setRemovedOption] = useState<string | null>(null);
  const [showFirstLetter, setShowFirstLetter] = useState(false);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [outOfHearts, setOutOfHearts] = useState(false);
  const answeredRef = useRef<Set<number>>(new Set());
  const finishedRef = useRef(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [heartsModalDismissed, setHeartsModalDismissed] = useState(false);

  const deck = useMemo(() => {
    const ids = buildDeck(MOCK_FACES.map((f) => f.id), mode, sessionSeed, new Date());
    return ids.map((id) => MOCK_FACES.find((f) => f.id === id)!).filter(Boolean);
  }, [mode, sessionSeed]);
  const face = deck[index];
  const isLast = index === deck.length - 1;
  const optionSeed = mode === 'daily' ? `daily-${localDateKey(new Date())}` : sessionSeed;
  const options = useMemo(
    () => (face ? shuffledOptions(face.name, face.distractors, `${optionSeed}-${face.id}`) : []),
    [face, optionSeed],
  );

  const nextHeartMs = ready ? msUntilNextHeart(state, nowMs) : null;

  // Countdown + refill recalculation while hearts are below full.
  useEffect(() => {
    if (!ready || state.hearts >= GAME.hearts.max) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
      refresh();
    }, 1000);
    return () => clearInterval(id);
  }, [ready, state.hearts, refresh]);

  // Modal shows at round start with 0 hearts, or right after a wrong pick
  // empties hearts; it hides automatically once a heart refills/is granted.
  const showOutOfHearts =
    ready && state.hearts <= 0 && !heartsModalDismissed && (stage !== 'reveal' || outOfHearts);

  if (!ready || !face) return <LoadingScreen />;

  const applyOutcome = (claimedKnow: boolean, name: string | null) => {
    if (answeredRef.current.has(index) || stage === 'reveal') return; // no double-pay
    if (state.hearts <= 0) {
      setOutOfHearts(true);
      return;
    }
    answeredRef.current.add(index);
    const result = answer({
      faceId: face.id,
      claimedKnow,
      pickedName: name,
      correctName: face.name,
    });
    setOutcome(result.outcome);
    setPicked(name);
    setLeveledUp(result.leveledUp);
    setScore((s) => s + result.scoreDelta);
    setXpEarned((x) => x + result.xpDelta);
    setCoinsEarned((c) => c + result.coinsDelta);
    if (result.outcome === 'yes-correct') setCorrect((c) => c + 1);
    if (result.outcome !== 'no') setRecognized((r) => r + 1);
    setStage('reveal');
    if (result.state.hearts <= 0) { setHeartsModalDismissed(false); setOutOfHearts(true); }
  };

  const handlePaidHint = (hint: 'remove-one' | 'first-letter') => {
    if (stage !== 'names') return;
    if (hint === 'remove-one' && removedOption) return;
    if (hint === 'first-letter' && showFirstLetter) return;
    if (!buyHint(hint)) {
      setHintMessage(`Need 50 coins for that hint — you have ${state.coins}.`);
      return;
    }
    setHintMessage(null);
    if (hint === 'remove-one') {
      setRemovedOption(
        pickRemovedOption(options, face.name, seededRng(`${optionSeed}-${face.id}-remove`)),
      );
    } else {
      setShowFirstLetter(true);
    }
  };

  const next = () => {
    if (isLast) {
      if (!finishedRef.current) {
        finishedRef.current = true;
        finishRound();
      }
      router.push({
        pathname: '/result',
        params: {
          mode,
          score: String(score),
          correct: String(correct),
          total: String(deck.length),
          xp: String(xpEarned),
          coins: String(coinsEarned),
          recognized: String(recognized),
        },
      });
      return;
    }
    setIndex((i) => i + 1);
    setStage('ask');
    setOutcome(null);
    setPicked(null);
    setLeveledUp(false);
    setShowCategory(false);
    setRemovedOption(null);
    setShowFirstLetter(false);
    setHintMessage(null);
  };

  const pct = (rate: number) => `${Math.round(rate * 100)}%`;
  const removeUsed = removedOption !== null;
  const canAffordHint = state.coins >= GAME.hintCosts.removeOneWrongName;

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <ScrollView contentContainerClassName="pb-28" showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View className="rounded-b-[28px] bg-forest px-5 pb-5 pt-4">
          <View className="flex-row items-center justify-between">
            <View>
              <Hearts hearts={state.hearts} />
              {nextHeartMs !== null ? (
                <Text className="mt-1 font-body-bold text-[11px] text-paper/60">
                  Next heart in {formatCountdown(nextHeartMs)}
                </Text>
              ) : null}
            </View>
            <View className="flex-row items-center gap-2">
              <Pill>
                <Coins size={14} color={COLORS.primary} />
                <Text className="font-body-extrabold text-[13px] text-paper">
                  {state.coins.toLocaleString()}
                </Text>
              </Pill>
              <Pill tone="primary">
                <Text className="font-body-extrabold text-[13px] text-forest">{score} pts</Text>
              </Pill>
            </View>
          </View>
          <View className="mt-4 flex-row items-center justify-between">
            <Text className="font-body-extrabold text-[12px] uppercase tracking-[2px] text-paper/60">
              {MODE_LABEL[mode]} · Face {index + 1} / {deck.length}
            </Text>
            <Pill tone="mint">
              <Text className="font-body-extrabold text-[11px] uppercase tracking-[1px] text-forest">
                {face.flag} {face.countryName}
              </Text>
            </Pill>
          </View>
          <View className="mt-3">
            <ProgressBar value={(index + 1) / deck.length} trackClassName="bg-paper/15" height={6} />
          </View>
        </View>

        {/* Face card — initials placeholder until licensed photos land */}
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
                {stage === 'reveal' ? face.name : 'Guess the icon'}
              </Text>
              <Text className="mt-1 font-display-bold text-[22px] text-paper">
                {stage === 'ask'
                  ? 'Know them?'
                  : stage === 'names'
                    ? "What's their name?"
                    : outcome === 'yes-correct'
                      ? 'You knew them!'
                      : outcome === 'yes-wrong'
                        ? 'Face known, name missed'
                        : 'Now you know'}
              </Text>
              {showCategory && stage !== 'reveal' ? (
                <Text className="mt-1.5 font-body-bold text-[13px] text-primary">
                  {CATEGORY_LABEL[face.category]} from {face.countryName}
                </Text>
              ) : null}
              {showFirstLetter && stage === 'names' ? (
                <Text className="mt-1.5 font-body-bold text-[13px] text-primary">
                  Their name starts with “{face.name.charAt(0)}”
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* Hints — category free; paid hints enforced in Phase 3 */}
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
                accessibilityLabel={
                  removeUsed
                    ? 'Remove one wrong name hint already used'
                    : `Remove one wrong name hint, 50 coins${stage !== 'names' ? ', available after you say Yes' : ''}`
                }
                accessibilityState={{ disabled: stage !== 'names' || removeUsed || !canAffordHint }}
                disabled={stage !== 'names' || removeUsed || !canAffordHint}
                onPress={() => handlePaidHint('remove-one')}
                className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-2 ${
                  stage === 'names' && !removeUsed && canAffordHint
                    ? 'bg-mint active:opacity-80'
                    : 'bg-mint/60'
                }`}>
                <Scissors size={14} color={COLORS.forest} />
                <Text
                  className={`font-body-extrabold text-[12px] ${
                    stage === 'names' && !removeUsed && canAffordHint ? 'text-forest' : 'text-forest/60'
                  }`}>
                  {removeUsed ? 'Removed ✓' : 'Remove one · 50'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  showFirstLetter
                    ? 'First letter hint already used'
                    : `First letter hint, 50 coins${stage !== 'names' ? ', available after you say Yes' : ''}`
                }
                accessibilityState={{ disabled: stage !== 'names' || showFirstLetter || !canAffordHint }}
                disabled={stage !== 'names' || showFirstLetter || !canAffordHint}
                onPress={() => handlePaidHint('first-letter')}
                className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-2 ${
                  stage === 'names' && !showFirstLetter && canAffordHint
                    ? 'bg-mint active:opacity-80'
                    : 'bg-mint/60'
                }`}>
                <Type size={14} color={COLORS.forest} />
                <Text
                  className={`font-body-extrabold text-[12px] ${
                    stage === 'names' && !showFirstLetter && canAffordHint
                      ? 'text-forest'
                      : 'text-forest/60'
                  }`}>
                  {showFirstLetter ? `Starts “${face.name.charAt(0)}”` : 'First letter · 50'}
                </Text>
              </Pressable>
            </View>
            {stage === 'names' && !canAffordHint && !removeUsed && !showFirstLetter ? (
              <Text className="mt-2 text-center font-body-semibold text-[11px] text-forest/50">
                Paid hints need 50 coins — you have {state.coins}. Correct answers earn 10.
              </Text>
            ) : null}
            {hintMessage ? (
              <Text className="mt-2 text-center font-body-semibold text-[11px] text-forest/60">
                {hintMessage}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Stage actions */}
        {stage === 'ask' ? (
          <View className="mt-5 flex-row gap-3 px-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Yes, I know them"
              onPress={() => (state.hearts <= 0 ? setOutOfHearts(true) : setStage('names'))}
              className="min-h-[60px] flex-1 items-center justify-center rounded-full bg-primary active:opacity-80">
              <Text className="font-body-extrabold text-[17px] text-forest">Yes, I know</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="No, I don't know them"
              onPress={() => applyOutcome(false, null)}
              className="min-h-[60px] flex-1 items-center justify-center rounded-full border-2 border-forest bg-paper active:opacity-80">
              <Text className="font-body-extrabold text-[17px] text-forest">No</Text>
            </Pressable>
          </View>
        ) : null}

        {stage === 'names' ? (
          <View className="mt-5 gap-2.5 px-4">
            {options.map((option, i) => {
              const removed = option === removedOption;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={removed ? `${option}, removed by hint` : `Pick ${option}`}
                  accessibilityState={{ disabled: removed }}
                  disabled={removed}
                  onPress={() => applyOutcome(true, option)}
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
              Wrong pick costs 1 heart
            </Text>
          </View>
        ) : null}

        {stage === 'reveal' ? (
          <View className="px-4 pt-5">
            <View className="rounded-[24px] bg-mint p-5">
              <View className="flex-row items-center gap-2">
                {outcome === 'yes-correct' ? (
                  <Check size={18} color={COLORS.forest} />
                ) : outcome === 'yes-wrong' ? (
                  <X size={18} color={COLORS.forest} />
                ) : (
                  <Sparkles size={18} color={COLORS.forest} />
                )}
                <Text className="flex-1 font-display-bold text-[18px] text-forest">
                  {outcome === 'yes-correct'
                    ? `+100 pts · +50 XP · +10 coins${leveledUp ? ' · Level up!' : ''}`
                    : outcome === 'yes-wrong'
                      ? `You picked ${picked}. That was ${face.name} — −1 heart`
                      : `Honest No · +10 pts. That was ${face.name}`}
                </Text>
              </View>
              <Text className="mt-2 font-body-semibold text-[13px] leading-[19px] text-forest/70">
                {face.hint}. {pct(face.stats.recognitionRate)} recognize this face, only{' '}
                {pct(face.stats.nameRate)} can name them
                {outcome === 'yes-correct'
                  ? ` — you're in the ${pct(face.stats.nameRate)}.`
                  : outcome === 'yes-wrong'
                    ? ` — you're in the ${pct(face.stats.faceOnlyRate)} who know the face only.`
                    : '.'}
              </Text>
              <View className="mt-4 gap-2.5">
                <View>
                  <View className="mb-1 flex-row justify-between">
                    <Text className="font-body-extrabold text-[11px] uppercase tracking-[1px] text-forest/60">
                      Recognize by picture
                    </Text>
                    <Text className="font-body-extrabold text-[12px] text-forest">
                      {pct(face.stats.recognitionRate)}
                    </Text>
                  </View>
                  <ProgressBar value={face.stats.recognitionRate} trackClassName="bg-paper" height={8} />
                </View>
                <View>
                  <View className="mb-1 flex-row justify-between">
                    <Text className="font-body-extrabold text-[11px] uppercase tracking-[1px] text-forest/60">
                      Know the name
                    </Text>
                    <Text className="font-body-extrabold text-[12px] text-forest">
                      {pct(face.stats.nameRate)}
                    </Text>
                  </View>
                  <ProgressBar value={face.stats.nameRate} trackClassName="bg-paper" height={8} />
                </View>
              </View>
              <Text className="mt-3 font-body-bold text-[10px] uppercase tracking-[1.5px] text-forest/40">
                Sample stats · local demo · rewards saved locally
              </Text>
            </View>
            <View className="mt-4">
              <PrimaryButton label={isLast ? 'See result' : 'Next face'} onPress={next} />
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Out of hearts */}
      <Modal
        visible={showOutOfHearts}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (state.hearts > 0) setOutOfHearts(false);
        }}>
        <View className="flex-1 items-center justify-center bg-forest/70 px-5">
          <View className="w-full rounded-[32px] bg-paper p-6">
            <Text className="text-center text-[44px]">😵‍💫</Text>
            <Text className="mt-2 text-center font-display text-[30px] leading-[32px] text-forest">
              Out of{'\n'}Hearts!
            </Text>
            <Text className="mx-auto mt-3 max-w-[260px] text-center font-body-semibold text-[14px] leading-[20px] text-forest/60">
              Every legend stumbled before shining. Hearts refill 1 every 30 minutes — your
              progress is saved.
            </Text>
            <View className="mt-5 flex-row gap-3">
              <View className="flex-1 rounded-[20px] bg-mint p-4">
                <Text className="font-body-extrabold text-[10px] uppercase tracking-[1.5px] text-forest/50">
                  Progress saved
                </Text>
                <Text className="mt-1 font-display-bold text-[22px] text-forest">
                  {index + 1}/{deck.length}
                </Text>
                <Text className="font-body-semibold text-[11px] text-forest/60">faces seen</Text>
              </View>
              <View className="flex-1 rounded-[20px] bg-mint p-4">
                <Text className="font-body-extrabold text-[10px] uppercase tracking-[1.5px] text-forest/50">
                  Next heart
                </Text>
                <Text className="mt-1 font-display-bold text-[22px] text-forest">
                  {nextHeartMs !== null ? formatCountdown(nextHeartMs) : '—'}
                </Text>
                <Text className="font-body-semibold text-[11px] text-forest/60">
                  local demo timer
                </Text>
              </View>
            </View>
            <View className="mt-5 gap-2.5">
              <PrimaryButton
                label="Watch ad for +1 heart (mock)"
                onPress={() => {
                  mockAdHeart();
                  setOutOfHearts(false);
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go Pro for unlimited hearts"
                onPress={() => {
                  setOutOfHearts(false);
                  setHeartsModalDismissed(true);
                  router.navigate('/(tabs)/shop');
                }}
                className="min-h-[52px] items-center justify-center rounded-full bg-forest active:opacity-80">
                <Text className="font-body-extrabold text-[15px] text-paper">Go Pro — unlimited hearts</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to home"
                onPress={() => {
                  setOutOfHearts(false);
                  setHeartsModalDismissed(true);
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
