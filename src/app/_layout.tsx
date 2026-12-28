import '@/global.css';

import {
  Fraunces_800ExtraBold,
  Fraunces_900Black,
} from '@expo-google-fonts/fraunces';
import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { COLORS } from '@/constants/colors';
import { GameProvider } from '@/lib/game-context';

SplashScreen.preventAutoHideAsync().catch(() => {});

const KnowOrNoTheme: Theme = {
  dark: false,
  colors: {
    primary: COLORS.primary,
    background: COLORS.paper,
    card: COLORS.forest,
    text: COLORS.forest,
    border: COLORS.mint,
    notification: COLORS.primary,
  },
  fonts: {
    regular: { fontFamily: 'PlusJakartaSans_500Medium', fontWeight: '500' },
    medium: { fontFamily: 'PlusJakartaSans_600SemiBold', fontWeight: '600' },
    bold: { fontFamily: 'PlusJakartaSans_700Bold', fontWeight: '700' },
    heavy: { fontFamily: 'PlusJakartaSans_800ExtraBold', fontWeight: '800' },
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_800ExtraBold,
    Fraunces_900Black,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    // Never hang on splash: proceed with system fonts if loading fails.
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={KnowOrNoTheme}>
      <GameProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.paper } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="result" options={{ presentation: 'card', gestureEnabled: false }} />
      </Stack>
      </GameProvider>
    </ThemeProvider>
  );
}
