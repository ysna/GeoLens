import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { HazardCard } from '@/components/hazard-card';
import { LookalikeTiles } from '@/components/lookalike-tiles';
import { Card, T, Tag } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { getSet, setRows, TEST_LABEL, type LookalikeTest } from '@/lib/lookalikes';
import { getMineral } from '@/lib/minerals';
import type { Mineral } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

const TEST_ICON: Record<LookalikeTest, keyof typeof Ionicons.glyphMap> = {
  streak: 'brush-outline',
  hardness: 'hammer-outline',
  acid: 'flask-outline',
  magnet: 'magnet-outline',
  heft: 'barbell-outline',
  uv: 'flashlight-outline',
  visual: 'eye-outline',
};

export default function LookalikeSetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const set = getSet(String(id));

  if (!set) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Look-alikes' }} />
        <T>This look-alike set isn&apos;t available.</T>
      </View>
    );
  }

  const minerals = set.minerals.map((x) => getMineral(x)).filter((m): m is Mineral => !!m);
  const rows = setRows(set);

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: set.title }} />

      <LookalikeTiles ids={set.minerals} linked />

      <View style={{ gap: Spacing.sm }}>
        {set.polymorph && <Tag label="Polymorph lesson" color={colors.teal} />}
        <T style={{ fontWeight: '600' }}>{set.lesson}</T>
      </View>

      <HazardCard minerals={minerals} />

      <View
        style={[styles.table, { borderColor: colors.border, backgroundColor: colors.surface }]}
        accessibilityLabel="Comparison">
        <View style={[styles.row, styles.headRow, { borderColor: colors.border }]}>
          <View style={styles.labelCell} />
          {minerals.map((m) => (
            <T key={m.id} variant="small" style={[styles.cell, { fontWeight: '800' }]} numberOfLines={1}>
              {m.name}
            </T>
          ))}
        </View>
        {rows.map((r, i) => (
          <View
            key={r.key}
            accessible
            accessibilityLabel={`${r.label}${r.decisive ? ', key difference' : ''}: ${minerals.map((m, j) => `${m.name} ${r.values[j]}`).join('; ')}`}
            style={[
              styles.row,
              { borderColor: colors.border, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth },
              r.decisive && { backgroundColor: colors.brandSoft },
            ]}>
            <View style={styles.labelCell}>
              <T variant="small" style={{ fontWeight: '700', color: r.decisive ? colors.accent : colors.textMuted }}>
                {r.label}
              </T>
              {r.decisive && (
                <View style={styles.key}>
                  <Ionicons name="key" size={12} color={colors.accent} />
                  <T variant="small" style={{ color: colors.accent, fontWeight: '800', fontSize: 11 }}>
                    KEY
                  </T>
                </View>
              )}
            </View>
            {r.values.map((v, j) => (
              <T key={j} variant="small" style={[styles.cell, r.decisive && { fontWeight: '700', color: colors.text }]}>
                {v}
              </T>
            ))}
          </View>
        ))}
      </View>

      <Card style={{ gap: Spacing.sm, borderColor: colors.brand, borderWidth: 2 }}>
        <T variant="label">How to tell them apart</T>
        <T selectable>{set.tell_apart}</T>
        <View style={[styles.best, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name={TEST_ICON[set.best_test.test]} size={22} color={colors.accent} />
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontWeight: '800' }}>Best home test: {TEST_LABEL[set.best_test.test]}</T>
            <T variant="small" selectable>
              {set.best_test.text}
            </T>
          </View>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
  table: { borderWidth: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, gap: Spacing.sm },
  headRow: { borderBottomWidth: 1 },
  labelCell: { width: 92, gap: 2 },
  cell: { flex: 1 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  best: { flexDirection: 'row', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, alignItems: 'flex-start' },
});
