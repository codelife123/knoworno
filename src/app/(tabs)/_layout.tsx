import { Tabs } from 'expo-router';
import { Home, Play, ShoppingBag, Trophy } from 'lucide-react-native';

import { COLORS } from '@/constants/colors';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: 'rgba(243,241,231,0.55)',
        tabBarLabelStyle: {
          fontFamily: 'PlusJakartaSans_800ExtraBold',
          fontSize: 10,
          letterSpacing: 1.2,
          textTransform: 'uppercase',
        },
        tabBarStyle: {
          backgroundColor: COLORS.forest,
          borderTopWidth: 0,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          height: 84,
          paddingTop: 10,
          paddingBottom: 14,
          position: 'absolute',
        },
        sceneStyle: { backgroundColor: COLORS.paper },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="play"
        options={{
          title: 'Play',
          tabBarIcon: ({ color, size, focused }) => (
            <Play color={color} size={size} fill={focused ? color : 'transparent'} />
          ),
        }}
      />
      <Tabs.Screen
        name="board"
        options={{
          title: 'Board',
          tabBarIcon: ({ color, size }) => <Trophy color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="shop"
        options={{
          title: 'Shop',
          tabBarIcon: ({ color, size }) => <ShoppingBag color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
