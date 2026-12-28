import '@/global.css';

import { ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { COLORS } from '@/constants/colors';

SplashScreen.preventAutoHideAsync();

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
    regular: { fontFamily: 'System', fontWeight: '400' },
    medium: { fontFamily: 'System', fontWeight: '500' },
    bold: { fontFamily: 'System', fontWeight: '700' },
    heavy: { fontFamily: 'System', fontWeight: '800' },
  },
};

export default function TabLayout() {
  return (
    <ThemeProvider value={KnowOrNoTheme}>
      <AnimatedSplashOverlay />
      <AppTabs />
    </ThemeProvider>
  );
}
