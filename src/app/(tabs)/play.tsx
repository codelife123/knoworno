import { router, useLocalSearchParams } from 'expo-router';
import { Check, Coins, Lightbulb, Scissors, Sparkles, Type, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Hearts, Pill, PrimaryButton, ProgressBar } from '@/components/ui';
import { COLORS } from '@/constants/colors';
import { GAME } from '@/constants/game';
import { MOCK_FACES, MOCK_PROFILE } from '@/lib/mock-data';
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

export default function PlayScreen() {
  const { session } = useLocalSearchParams<{ session?: string }>();
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>('ask');
  const [outcome, setOutcome] = useState<AttemptOutcome | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [hearts, setHearts] = useState<number>(MOCK_PROFILE.hearts);
  const [score, setScore] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [coinsEarned, setCoinsEarned] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [recognized, setRecognized] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [outOfHearts, setOutOfHearts] = useState(false);
  const firstRender = useRef(true);

  const reset = useCallback(() => {
    setIndex(0);
    setStage('ask');
    setOutcome(null);
    setPicked(null);
    setHearts(MOCK_PROFILE.hearts);
    setScore(0);
    setXpEarned(0);
    setCoinsEarned(0);
    setCorrect(0);
    setRecognized(0);
    setShowHint(false);
    setOutOfHearts(false);
  }, []);

  // Replay from Result passes a new session param to reset the round.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    reset();
  }, [session, reset]);

  const face = MOCK_FACES[index];
  const isLast = index === MOCK_FACES.length - 1;

  const applyOutcome = (result: AttemptOutcome, name: string | null) => {
    const delta =
      result === 'yes-correct'
        ? GAME.scoring.yesCorrect
        : result === 'yes-wrong'
          ? GAME.scoring.yesWrong
          : GAME.scoring.no;
    setOutcome(result);
    setPicked(name);
    setScore((s) => s + delta.score);
    setXpEarned((x) => x + delta.xp);
    setCoinsEarned((c) => c + delta.coins);
    if (result === 'yes-correct') setCorrect((c) => c + 1);
    if (result !== 'no') setRecognized((r) => r + 1);
    const nextHearts = hearts + delta.heartsDelta;
    setHearts(nextHearts);
    setStage('reveal');
    if (nextHearts <= 0) setOutOfHearts(true);
  };

  const next = () => {
    if (isLast) {
      router.push({
        pathname: '/result',
        params: {
          score: String(score),
          correct: String(correct),
          total: String(MOCK_FACES.length),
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
    setShowHint(false);
  };

  const pct = (rate: number) => `${Math.round(rate * 100)}%`;

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <ScrollView contentContainerClassName="pb-28" showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View className="rounded-b-[28px] bg-forest px-5 pb-5 pt-4">
          <View className="flex-row items-center justify-between">
            <Hearts hearts={hearts} />
            <View className="flex-row items-center gap-2">
              <Pill>
                <Coins size={14} color={COLORS.primary} />
                <Text className="font-body-extrabold text-[13px] text-paper">
                  {(MOCK_PROFILE.coins + coinsEarned).toLocaleString()}
                </Text>
              </Pill>
              <Pill tone="primary">
                <Text className="font-body-extrabold text-[13px] text-forest">{score} pts</Text>
              </Pill>
            </View>
          </View>
          <View className="mt-4 flex-row items-center justify-between">
            <Text className="font-body-extrabold text-[12px] uppercase tracking-[2px] text-paper/60">
              Face {index + 1} / {MOCK_FACES.length}
            </Text>
            <Pill tone="mint">
              <Text className="font-body-extrabold text-[11px] uppercase tracking-[1px] text-forest">
                {face.flag} {face.countryName}
              </Text>
            </Pill>
          </View>
          <View className="mt-3">
            <ProgressBar value={(index + 1) / MOCK_FACES.length} trackClassName="bg-paper/15" height={6} />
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
              {showHint && stage !== 'reveal' ? (
                <Text className="mt-1.5 font-body-bold text-[13px] text-primary">{face.hint}</Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* Hints — visual only in Phase 2 */}
        {stage !== 'reveal' ? (
          <View className="mt-4 flex-row gap-2 px-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Free hint: category and country. ${CATEGORY_LABEL[face.category]} from ${face.countryName}`}
              onPress={() => setShowHint(true)}
              className="min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-mint px-2 active:opacity-80">
              <Lightbulb size={14} color={COLORS.forest} />
              <Text className="font-body-extrabold text-[12px] text-forest">
                {`${CATEGORY_LABEL[face.category]} · Free`}
              </Text>
            </Pressable>
            <View
              accessibilityLabel="Remove one wrong name hint, 50 coins, coming in Phase 3"
              className="min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-mint/60 px-2">
              <Scissors size={14} color={COLORS.forest} />
              <Text className="font-body-extrabold text-[12px] text-forest/60">Remove one · 50</Text>
            </View>
            <View
              accessibilityLabel="First letter hint, 50 coins, coming in Phase 3"
              className="min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-mint/60 px-2">
              <Type size={14} color={COLORS.forest} />
              <Text className="font-body-extrabold text-[12px] text-forest/60">First letter · 50</Text>
            </View>
          </View>
        ) : null}

        {/* Stage actions */}
        {stage === 'ask' ? (
          <View className="mt-5 flex-row gap-3 px-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Yes, I know them"
              onPress={() => setStage('names')}
              className="min-h-[60px] flex-1 items-center justify-center rounded-full bg-primary active:opacity-80">
              <Text className="font-body-extrabold text-[17px] text-forest">Yes, I know</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="No, I don't know them"
              onPress={() => applyOutcome('no', null)}
              className="min-h-[60px] flex-1 items-center justify-center rounded-full border-2 border-forest bg-paper active:opacity-80">
              <Text className="font-body-extrabold text-[17px] text-forest">No</Text>
            </Pressable>
          </View>
        ) : null}

        {stage === 'names' ? (
          <View className="mt-5 gap-2.5 px-4">
            {face.options.map((option, i) => (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityLabel={`Pick ${option}`}
                onPress={() =>
                  applyOutcome(option === face.name ? 'yes-correct' : 'yes-wrong', option)
                }
                className="min-h-[60px] flex-row items-center gap-3 rounded-[18px] border border-mint bg-paper px-5 py-4 active:bg-mint">
                <View className="h-8 w-8 items-center justify-center rounded-full border border-mint bg-paper">
                  <Text className="font-body-extrabold text-[12px] text-forest/60">
                    {String.fromCharCode(65 + i)}
                  </Text>
                </View>
                <Text className="font-body-extrabold text-[15px] text-forest">{option}</Text>
              </Pressable>
            ))}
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
                <Text className="font-display-bold text-[18px] text-forest">
                  {outcome === 'yes-correct'
                    ? `+100 pts · +50 XP · +10 coins`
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
                Sample stats · mock data
              </Text>
            </View>
            <View className="mt-4">
              <PrimaryButton label={isLast ? 'See result' : 'Next face'} onPress={next} />
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Out of hearts */}
      <Modal visible={outOfHearts} transparent animationType="fade" onRequestClose={() => setOutOfHearts(false)}>
        <View className="flex-1 items-center justify-center bg-forest/70 px-5">
          <View className="w-full rounded-[32px] bg-paper p-6">
            <Text className="text-center text-[44px]">😵‍💫</Text>
            <Text className="mt-2 text-center font-display text-[30px] leading-[32px] text-forest">
              Out of{'\n'}Hearts!
            </Text>
            <Text className="mx-auto mt-3 max-w-[260px] text-center font-body-semibold text-[14px] leading-[20px] text-forest/60">
              Every legend stumbled before shining. Hearts refill 1 every 30 minutes.
            </Text>
            <View className="mt-5 flex-row gap-3">
              <View className="flex-1 rounded-[20px] bg-mint p-4">
                <Text className="font-body-extrabold text-[10px] uppercase tracking-[1.5px] text-forest/50">
                  Progress saved
                </Text>
                <Text className="mt-1 font-display-bold text-[22px] text-forest">
                  {index + 1}/{MOCK_FACES.length}
                </Text>
                <Text className="font-body-semibold text-[11px] text-forest/60">faces seen</Text>
              </View>
              <View className="flex-1 rounded-[20px] bg-mint p-4">
                <Text className="font-body-extrabold text-[10px] uppercase tracking-[1.5px] text-forest/50">
                  Next heart
                </Text>
                <Text className="mt-1 font-display-bold text-[22px] text-forest">30:00</Text>
                <Text className="font-body-semibold text-[11px] text-forest/60">mock timer</Text>
              </View>
            </View>
            <View className="mt-5 gap-2.5">
              <PrimaryButton
                label="Watch ad for +1 heart (placeholder)"
                onPress={() => {
                  setHearts(1);
                  setOutOfHearts(false);
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go Pro for unlimited hearts"
                onPress={() => {
                  setOutOfHearts(false);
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
                  reset();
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
