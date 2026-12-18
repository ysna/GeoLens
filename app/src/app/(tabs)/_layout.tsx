import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';

import { useTheme } from '@/lib/use-theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, minHeight: 60 },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: '촬영',
          headerTitle: '광물 감별기',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="camera-outline" color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: '기록',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="time-outline" color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="encyclopedia"
        options={{
          title: '도감',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="book-outline" color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
