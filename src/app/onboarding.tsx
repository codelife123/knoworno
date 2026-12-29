import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLORS } from '@/constants/colors';
import { AGE_GROUPS, suggestUsername, validateOnboarding } from '@/lib/auth-helpers';
import { useAuth } from '@/lib/auth-context';
import { flagEmoji, searchCountries } from '@/lib/countries';
import type { AgeGroup } from '@/types';

export default function OnboardingScreen() {
  const { user, profile, completeOnboarding } = useAuth();
  const [username, setUsername] = useState(() =>
    suggestUsername(
      profile?.displayName ??
        (user?.user_metadata?.full_name as string | undefined) ??
        user?.email,
    ),
  );
  const [countryCode, setCountryCode] = useState(profile?.countryCode ?? 'LK');
  const [countryQuery, setCountryQuery] = useState('');
  const [showCountries, setShowCountries] = useState(false);
  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(profile?.ageGroup ?? null);
  const [confirmed13, setConfirmed13] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const countries = useMemo(() => searchCountries(countryQuery).slice(0, 12), [countryQuery]);
  const selected = searchCountries('').find((c) => c.code === countryCode);

  const submit = async () => {
    const v = validateOnboarding({ username, countryCode, ageGroup, confirmed13Plus: confirmed13 });
    if (!v.ok) {
      setError(v.error);
      return;
    }
    setBusy(true);
    setError(null);
    const { error: e } = await completeOnboarding({
      username: v.username,
      countryCode: v.countryCode,
      ageGroup: v.ageGroup,
    });
    if (e) setError(e);
    setBusy(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-paper">
      <ScrollView contentContainerClassName="px-6 pb-10 pt-6" keyboardShouldPersistTaps="handled">
        <Text className="font-display text-[30px] leading-[32px] text-forest">
          Set up your{'\n'}explorer profile
        </Text>
        <Text className="mt-2 font-body-semibold text-[13px] leading-[19px] text-forest/60">
          Google can’t tell us your country or age, and both power the stats —
          “78% in Sri Lanka know this face.” One minute, once.
        </Text>

        <Text className="mb-2 mt-7 font-body-extrabold text-[12px] uppercase tracking-[2px] text-forest/60">
          Username
        </Text>
        <TextInput
          accessibilityLabel="Username"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="your_username"
          placeholderTextColor="rgba(9,34,36,0.4)"
          value={username}
          onChangeText={setUsername}
          className="min-h-[56px] rounded-full border border-mint bg-paper px-5 font-body-semibold text-[15px] text-forest"
        />
        <Text className="mt-1.5 font-body-semibold text-[12px] text-forest/50">
          3–20 characters, lowercase letters, numbers, underscore. Shown on leaderboards.
        </Text>

        <Text className="mb-2 mt-6 font-body-extrabold text-[12px] uppercase tracking-[2px] text-forest/60">
          Country
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Country, ${selected?.name ?? countryCode}. Tap to change`}
          onPress={() => setShowCountries((s) => !s)}
          className="min-h-[56px] flex-row items-center justify-between rounded-full border border-mint bg-mint px-5 active:opacity-80">
          <Text className="font-body-extrabold text-[15px] text-forest">
            {flagEmoji(countryCode)} {selected?.name ?? countryCode}
          </Text>
          <Text className="font-body-bold text-[13px] text-forest/60">{showCountries ? 'Close' : 'Change'}</Text>
        </Pressable>
        {showCountries ? (
          <View className="mt-3 rounded-[24px] border border-mint p-3">
            <TextInput
              accessibilityLabel="Search countries"
              autoCapitalize="none"
              placeholder="Search country…"
              placeholderTextColor="rgba(9,34,36,0.4)"
              value={countryQuery}
              onChangeText={setCountryQuery}
              className="min-h-[48px] rounded-full bg-mint px-4 font-body-semibold text-[14px] text-forest"
            />
            {countries.map((c) => (
              <Pressable
                key={c.code}
                accessibilityRole="button"
                accessibilityLabel={`Select ${c.name}`}
                onPress={() => {
                  setCountryCode(c.code);
                  setShowCountries(false);
                  setCountryQuery('');
                }}
                className="min-h-[48px] flex-row items-center gap-3 rounded-2xl px-3 active:bg-mint">
                <Text className="text-[20px]">{flagEmoji(c.code)}</Text>
                <Text className="font-body-bold text-[15px] text-forest">{c.name}</Text>
                <Text className="font-body-semibold text-[12px] text-forest/50">{c.code}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Text className="mb-2 mt-6 font-body-extrabold text-[12px] uppercase tracking-[2px] text-forest/60">
          Age group
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {AGE_GROUPS.map((g) => (
            <Pressable
              key={g}
              accessibilityRole="button"
              accessibilityLabel={`Age group ${g}`}
              accessibilityState={{ selected: ageGroup === g }}
              onPress={() => setAgeGroup(g)}
              className={`min-h-[48px] items-center justify-center rounded-full px-5 ${
                ageGroup === g ? 'bg-forest' : 'bg-mint active:opacity-80'
              }`}>
              <Text
                className={`font-body-extrabold text-[14px] ${
                  ageGroup === g ? 'text-primary' : 'text-forest'
                }`}>
                {g}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel="I confirm I am 13 or older"
          accessibilityState={{ checked: confirmed13 }}
          onPress={() => setConfirmed13((c) => !c)}
          className="mt-6 min-h-[52px] flex-row items-center gap-3 rounded-[24px] bg-mint px-4 active:opacity-80">
          <View
            className={`h-6 w-6 items-center justify-center rounded-full ${
              confirmed13 ? 'bg-primary' : 'bg-paper'
            }`}>
            <Text className="font-body-extrabold text-[13px] text-forest">{confirmed13 ? '✓' : ''}</Text>
          </View>
          <Text className="flex-1 font-body-bold text-[14px] text-forest">
            I confirm I’m 13 or older
          </Text>
        </Pressable>

        {error ? (
          <Text accessibilityRole="alert" className="mt-4 font-body-bold text-[13px] leading-[18px] text-forest">
            {error}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start exploring"
          disabled={busy}
          onPress={submit}
          className="mt-6 min-h-[56px] flex-row items-center justify-center rounded-full bg-primary active:opacity-80">
          {busy ? (
            <ActivityIndicator color={COLORS.forest} />
          ) : (
            <Text className="font-body-extrabold text-[16px] text-forest">Start exploring</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
