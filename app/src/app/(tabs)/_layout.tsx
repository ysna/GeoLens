import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';

import { APP_NAME } from '@/constants/app-info';
import { useSettings } from '@/lib/use-settings';
import { useTheme } from '@/lib/use-theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  const [settings] = useSettings();
  const studyOn = settings?.studyMode === true;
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
          title: 'Identify',
          headerTitle: APP_NAME,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="camera-outline" color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Notebook',
          headerTitle: 'Field notebook',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="time-outline" color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="encyclopedia"
        options={{
          title: 'Encyclopedia',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="book-outline" color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="study"
        options={{
          title: 'Study',
          headerTitle: 'Validation study',
          // Hidden unless "Study mode (validation)" is on in Settings.
          href: studyOn ? undefined : null,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="flask-outline" color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'About',
          headerTitle: 'Settings & About',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="settings-outline" color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
