import { Check, Coins, Crown } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingScreen, Pill, SectionTitle } from '@/components/ui';
import { COLORS } from '@/constants/colors';
import { useAuth } from '@/lib/auth-context';
import { useGame } from '@/lib/game-context';
import { COIN_PACKS } from '@/lib/mock-data';

const PRO_BENEFITS = [
  'Unlimited hearts & no ads',
  'Unlock all country packs',
  'Exclusive packs & early access',
];

export default function ShopScreen() {
  const { ready, state } = useGame();
  const auth = useAuth();
  if (!auth.serverMode && !ready) return <LoadingScreen />;
  const coins = auth.serverMode ? (auth.profile?.coins ?? 0) : state.coins;
  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <ScrollView contentContainerClassName="pb-28" showsVerticalScrollIndicator={false}>
        <View className="rounded-b-[28px] bg-forest px-5 pb-7 pt-4">
          <View className="flex-row items-start justify-between">
            <View>
              <Text className="font-display text-[28px] text-paper">Shop</Text>
              <Text className="mt-1.5 font-body-semibold text-[13px] text-paper/60">
                Placeholder — purchases land in Phase 5
              </Text>
            </View>
            <Pill>
              <Coins size={14} color={COLORS.primary} />
              <Text className="font-body-extrabold text-[13px] text-paper">
                {coins.toLocaleString()}
              </Text>
            </Pill>
          </View>
        </View>

        {/* Pro card */}
        <View className="px-4 pt-5">
          <View className="rounded-[28px] bg-forest p-5">
            <View className="flex-row items-center justify-between">
              <View className="rounded-full bg-primary px-3 py-1">
                <Text className="font-body-extrabold text-[10px] uppercase tracking-[1.5px] text-forest">
                  Most popular
                </Text>
              </View>
              <Crown size={20} color={COLORS.primary} fill={COLORS.primary} />
            </View>
            <Text className="mt-3 font-display text-[24px] text-paper">Go Pro Explorer</Text>
            <Text className="mt-1.5 font-body-semibold text-[13px] leading-[19px] text-paper/60">
              Unlimited hearts, ad-free, exclusive packs & early access.
            </Text>
            <View className="mt-4 gap-2.5">
              {PRO_BENEFITS.map((benefit) => (
                <View key={benefit} className="flex-row items-center gap-2.5">
                  <View className="h-5 w-5 items-center justify-center rounded-full bg-mint">
                    <Check size={12} color={COLORS.forest} />
                  </View>
                  <Text className="font-body-semibold text-[13px] text-paper">{benefit}</Text>
                </View>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Upgrade to Pro for 4 dollars 99 per month, coming soon"
              accessibilityState={{ disabled: true }}
              disabled
              className="mt-5 min-h-[52px] flex-row items-center justify-center gap-2 rounded-full bg-primary opacity-70">
              <Text className="font-body-extrabold text-[14px] text-forest">
                Upgrade for $4.99 / month
              </Text>
              <View className="rounded-full bg-forest px-2 py-0.5">
                <Text className="font-body-extrabold text-[10px] text-primary">COMING SOON</Text>
              </View>
            </Pressable>
            <Text className="mt-2.5 text-center font-body-semibold text-[10px] tracking-wide text-paper/40">
              Cancel anytime · 7 day free trial
            </Text>
          </View>
        </View>

        {/* Coin packs */}
        <SectionTitle>Coin packs</SectionTitle>
        <View className="flex-row flex-wrap gap-3 px-4">
          {COIN_PACKS.map((pack) => (
            <View
              key={pack.coins}
              accessibilityLabel={`${pack.coins} coins for ${pack.price}, coming soon`}
              className="w-[48%] rounded-[22px] border border-mint bg-paper p-4">
              {pack.best ? (
                <View className="absolute -top-2.5 self-center rounded-full bg-primary px-2.5 py-1">
                  <Text className="font-body-extrabold text-[9px] uppercase tracking-[1px] text-forest">
                    Best value
                  </Text>
                </View>
              ) : null}
              <View className="mb-3 mt-1 h-10 w-10 items-center justify-center rounded-full bg-mint">
                <Coins size={18} color={COLORS.forest} />
              </View>
              <Text className="font-display-bold text-[18px] text-forest">
                {pack.coins.toLocaleString()} coins
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Buy ${pack.coins} coins for ${pack.price}, coming soon`}
                accessibilityState={{ disabled: true }}
                disabled
                className="mt-3 min-h-[44px] items-center justify-center rounded-full bg-mint opacity-70">
                <Text className="font-body-extrabold text-[13px] text-forest">{pack.price} · Soon</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
