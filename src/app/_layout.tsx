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
import { router, Stack, ThemeProvider, usePathname, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { LoadingScreen } from '@/components/ui';
import { COLORS } from '@/constants/colors';
import { AuthProvider, useAuth } from '@/lib/auth-context';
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

const AUTH_ROUTES = ['/login', '/onboarding', '/setup', '/auth-callback'];

function RouteGuard() {
  const { configured, loading, session, profile, setupRequired, localDemo } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    const onAuthRoute = AUTH_ROUTES.includes(pathname);
    if (!configured || localDemo) {
      // Local demo: no login gate.
      if (onAuthRoute) router.replace('/');
      return;
    }
    if (!session) {
      if (pathname !== '/login' && pathname !== '/auth-callback') router.replace('/login');
      return;
    }
    if (setupRequired) {
      if (pathname !== '/setup' && pathname !== '/auth-callback') router.replace('/setup');
      return;
    }
    if (!profile?.onboardedAt) {
      if (pathname !== '/onboarding' && pathname !== '/auth-callback') {
        router.replace('/onboarding');
      }
      return;
    }
    if (onAuthRoute) router.replace('/');
  }, [configured, loading, session, profile, setupRequired, localDemo, pathname]);

  if (loading) return <LoadingScreen label="Checking your explorer…" />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.paper } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="result" options={{ presentation: 'card', gestureEnabled: false }} />
      <Stack.Screen name="login" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="auth-callback" />
      <Stack.Screen name="setup" />
    </Stack>
  );
}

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
      <AuthProvider>
        <GameProvider>
          <RouteGuard />
        </GameProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
