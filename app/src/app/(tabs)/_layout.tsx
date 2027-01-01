import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';

import { BrandTitle } from '@/components/ui';
import { useTheme } from '@/lib/use-theme';

/** Five tabs, in this order: Identify | Near you | Learn | Notebook | About. Everything else opens on top of them. */
export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleAlign: 'left',
        headerTitleStyle: { fontWeight: '700' },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, minHeight: 60 },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Identify',
          headerTitle: () => <BrandTitle />,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name={focused ? 'camera' : 'camera-outline'} color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="near"
        options={{
          title: 'Near you',
          headerTitle: () => <BrandTitle title="Near you" />,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name={focused ? 'map' : 'map-outline'} color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: 'Learn',
          headerTitle: () => <BrandTitle title="Learn" />,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name={focused ? 'book' : 'book-outline'} color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Notebook',
          headerTitle: () => <BrandTitle title="Notebook" />,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name={focused ? 'albums' : 'albums-outline'} color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'About',
          headerTitle: () => <BrandTitle title="About" />,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name={focused ? 'information-circle' : 'information-circle-outline'} color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
