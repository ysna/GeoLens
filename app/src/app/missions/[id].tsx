import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, Card, LinkRow, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { getMission, KIND_INFO, missionRule } from '@/lib/missions';
import { useMissionsDone } from '@/lib/use-missions';
import { useTheme } from '@/lib/use-theme';

/** One field mission: goal, 3-4 steps, what to record, the photo-only or lab rule, and safety. */
export default function MissionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const m = getMission(String(id));
  const [done, setDone] = useMissionsDone();

  if (!m) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Field missions' }} />
        <T>This mission isn&apos;t available.</T>
      </View>
    );
  }
  const isDone = done.includes(m.id);

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Mission' }} />

      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: colors.brandSoft }]}>
          <Ionicons name={m.icon as keyof typeof Ionicons.glyphMap} size={28} color={colors.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="label">{KIND_INFO[m.kind].title}</T>
          <T variant="title">{m.title}</T>
          <T muted>{m.goal}</T>
        </View>
      </View>

      <Card style={{ gap: Spacing.sm }}>
        <T variant="label">Steps</T>
        {m.steps.map((s, i) => (
          <View key={s} style={styles.step}>
            <View style={[styles.num, { backgroundColor: colors.brandSoft }]}>
              <T variant="small" style={{ fontWeight: '800', color: colors.accent }}>
                {i + 1}
              </T>
            </View>
            <T style={{ flex: 1 }}>{s}</T>
          </View>
        ))}
      </Card>

      <Card style={{ gap: Spacing.xs }}>
        <T variant="label">Record</T>
        <T>{m.record.join(' · ')}</T>
      </Card>

      <View style={[styles.line, { backgroundColor: colors.tealSoft }]}>
        <Ionicons name={m.kind === 'lab' ? 'flask-outline' : 'camera-outline'} size={20} color={colors.teal} />
        <T variant="small" style={{ flex: 1, color: colors.teal, fontWeight: '700' }}>
          {missionRule(m)}
        </T>
      </View>
      {!!m.safety && (
        <View style={[styles.line, { backgroundColor: colors.dangerBg }]}>
          <Ionicons name="warning-outline" size={20} color={colors.danger} />
          <T variant="small" style={{ flex: 1, color: colors.danger, fontWeight: '700' }}>
            {m.safety}
          </T>
        </View>
      )}

      {m.link && <LinkRow title={m.link.label} icon="arrow-forward-circle-outline" onPress={() => router.push(m.link!.href as Href)} />}

      <Button
        title={isDone ? 'Done · tap to undo' : 'Mark as done'}
        variant={isDone ? 'secondary' : 'primary'}
        icon={<Ionicons name={isDone ? 'checkmark-circle' : 'checkmark-circle-outline'} size={20} color={isDone ? colors.teal : colors.accentText} />}
        onPress={() => setDone(m.id, !isDone)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  icon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md },
});
