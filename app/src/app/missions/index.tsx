import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { MISSIONS, PHOTO_ONLY } from '@/lib/missions';
import { useMissionsDone } from '@/lib/use-missions';
import { useTheme } from '@/lib/use-theme';

/** Field missions: short outdoor tasks, observation and photos only. */
export default function MissionsScreen() {
  const { colors } = useTheme();
  const [done] = useMissionsDone();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Field missions' }} />
      <View style={[styles.note, { backgroundColor: colors.tealSoft }]}>
        <Ionicons name="camera-outline" size={20} color={colors.teal} />
        <T variant="small" style={{ flex: 1, color: colors.teal, fontWeight: '700' }}>
          {PHOTO_ONLY}
        </T>
      </View>
      {MISSIONS.map((m) => {
        const isDone = done.includes(m.id);
        return (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            accessibilityLabel={`${m.title}. ${m.goal}${isDone ? '. Done' : ''}`}
            onPress={() => router.push({ pathname: '/missions/[id]', params: { id: m.id } })}
            style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 }]}>
            <View style={[styles.icon, { backgroundColor: isDone ? colors.tealSoft : colors.brandSoft }]}>
              <Ionicons
                name={(isDone ? 'checkmark' : m.icon) as keyof typeof Ionicons.glyphMap}
                size={22}
                color={isDone ? colors.teal : colors.accent}
              />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h2">{m.title}</T>
              <T variant="small" muted numberOfLines={2}>
                {isDone ? 'Done · ' : ''}
                {m.goal}
              </T>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.sm, paddingBottom: Spacing.xxl * 2 },
  note: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md, marginBottom: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1, minHeight: 72 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
