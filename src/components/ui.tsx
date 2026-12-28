import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Heart } from 'lucide-react-native';

import { COLORS } from '@/constants/colors';

export function Pill({
  children,
  tone = 'dark',
}: {
  children: ReactNode;
  tone?: 'dark' | 'mint' | 'primary';
}) {
  const bg = tone === 'mint' ? 'bg-mint' : tone === 'primary' ? 'bg-primary' : 'bg-paper/10';
  return (
    <View className={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${bg}`}>{children}</View>
  );
}

export function ProgressBar({
  value,
  trackClassName = 'bg-mint',
  height = 8,
}: {
  value: number; // 0-1
  trackClassName?: string;
  height?: number;
}) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      className={`w-full overflow-hidden rounded-full ${trackClassName}`}
      style={{ height }}>
      <View className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-[52px] items-center justify-center rounded-full px-6 py-3.5 ${
        disabled ? 'bg-mint' : 'bg-primary active:opacity-80'
      }`}>
      <Text className="font-body-extrabold text-[15px] text-forest">{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View className="mb-3 mt-7 flex-row items-end justify-between px-4">
      <Text className="font-display text-[20px] text-forest">{children}</Text>
      {action}
    </View>
  );
}

export function Hearts({ hearts, max = 3, size = 20 }: { hearts: number; max?: number; size?: number }) {
  return (
    <View
      accessibilityLabel={`${hearts} of ${max} hearts`}
      className="flex-row items-center gap-1">
      {Array.from({ length: max }).map((_, i) => (
        <Heart
          key={i}
          size={size}
          color={i < hearts ? COLORS.primary : 'rgba(243,241,231,0.25)'}
          fill={i < hearts ? COLORS.primary : 'transparent'}
        />
      ))}
    </View>
  );
}

export function LoadingScreen({ label = 'Loading your explorer…' }: { label?: string }) {
  return (
    <View className="flex-1 items-center justify-center bg-paper px-6">
      <Text className="font-display text-[28px] text-forest">KnowOrNo</Text>
      <Text className="mt-2 font-body-semibold text-[13px] text-forest/60">{label}</Text>
    </View>
  );
}
