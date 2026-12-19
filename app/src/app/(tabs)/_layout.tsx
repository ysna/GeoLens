import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BrandTitle } from '@/components/ui';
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
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleAlign: 'left',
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
          headerTitle: () => <BrandTitle />,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name={focused ? 'camera' : 'camera-outline'} color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Notebook',
          headerTitle: () => <BrandTitle title="Field notebook" />,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name={focused ? 'albums' : 'albums-outline'} color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="encyclopedia"
        options={{
          title: 'Minerals',
          headerTitle: () => <BrandTitle title="Encyclopedia" />,
          headerRight: () => (
            <View style={styles.headerBtns}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Look-alikes"
              onPress={() => router.push('/lookalikes')}
              style={({ pressed }) => [
                styles.quizBtn,
                { backgroundColor: colors.brandSoft, opacity: pressed ? 0.7 : 1, marginRight: 0, paddingHorizontal: 0 },
              ]}>
              <Ionicons name="git-compare-outline" size={22} color={colors.accent} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mineral quiz"
              onPress={() => router.push('/quiz')}
              style={({ pressed }) => [
                styles.quizBtn,
                { backgroundColor: colors.brandSoft, opacity: pressed ? 0.7 : 1 },
              ]}>
              <Ionicons name="school-outline" size={20} color={colors.accent} />
              <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 16 }}>Quiz</Text>
            </Pressable>
            </View>
          ),
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name={focused ? 'book' : 'book-outline'} color={focused ? colors.accent : colors.textMuted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="study"
        options={{
          title: 'Study',
          headerTitle: () => <BrandTitle title="Study" />,
          // Hidden unless "Study mode (validation)" is on in Settings.
          href: studyOn ? undefined : null,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name={focused ? 'flask' : 'flask-outline'} color={focused ? colors.accent : colors.textMuted} size={size} />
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

const styles = StyleSheet.create({
  headerBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quizBtn: {
    minHeight: 52,
    minWidth: 52,
    marginRight: 12,
    paddingHorizontal: 14,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
