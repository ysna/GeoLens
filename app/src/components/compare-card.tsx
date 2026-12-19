import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { buildComparison } from '@/lib/compare';
import type { Candidate, NextTest } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import { Card, T } from './ui';

/**
 * "Compare" — the top candidates side by side. Rows where they differ are highlighted; the row the
 * suggested next best test checks is marked, so the user sees why that test separates them.
 */
export function CompareCard({ candidates, nextTest }: { candidates: Candidate[]; nextTest: NextTest | null }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const cmp = useMemo(() => buildComparison(candidates, nextTest?.test), [candidates, nextTest?.test]);
  const nDiffer = cmp.rows.filter((r) => r.differs).length;
  const testedRow = cmp.rows.find((r) => r.tested);

  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Compare the top ${cmp.columns.length} candidates. ${open ? 'Hide' : 'Show'}`}
        onPress={() => setOpen((v) => !v)}
        style={styles.header}>
        <Ionicons name="git-compare-outline" size={20} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <T variant="label">Compare candidates</T>
          <T variant="small" muted>
            {nDiffer > 0
              ? `${nDiffer} ${nDiffer === 1 ? 'property differs' : 'properties differ'}${testedRow ? ` · the next test checks ${testedRow.label.toLowerCase()}` : ''}`
              : 'Side by side from the encyclopedia'}
          </T>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
      </Pressable>

      {open && (
        <View style={{ gap: Spacing.sm }}>
          <View style={styles.row}>
            {cmp.columns.map((c, i) => (
              <View key={`${c.name}-${i}`} style={styles.cell}>
                <T variant="small" style={{ fontWeight: '800', color: i === 0 ? colors.accent : colors.text }}>
                  {c.name}
                </T>
              </View>
            ))}
          </View>
          {cmp.rows.map((r) => {
            const bg = r.tested ? `${colors.accent}2e` : r.differs ? colors.surfaceAlt : 'transparent';
            return (
              <View
                key={r.key}
                accessible
                accessibilityLabel={`${r.label}: ${r.values.map((v, i) => `${cmp.columns[i].name} ${v || 'unknown'}`).join('; ')}${r.differs ? '. Differs' : ''}${r.tested ? '. Checked by the next test' : ''}`}
                style={[
                  styles.prop,
                  { backgroundColor: bg, borderColor: r.tested ? colors.accent : colors.border },
                ]}>
                <View style={styles.labelRow}>
                  <T variant="small" muted style={{ flex: 1, fontWeight: r.differs ? '700' : '400' }}>
                    {r.label}
                  </T>
                  {r.tested ? (
                    <T variant="small" style={{ color: colors.accent, fontWeight: '800' }}>
                      ⚑ Next test
                    </T>
                  ) : r.differs ? (
                    <T variant="small" style={{ color: colors.confMedium, fontWeight: '700' }}>
                      Differs
                    </T>
                  ) : null}
                </View>
                <View style={styles.row}>
                  {r.values.map((v, i) => (
                    <View key={i} style={styles.cell}>
                      <T variant="small" selectable style={{ color: v ? colors.text : colors.textMuted }}>
                        {v || '—'}
                      </T>
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
          <T variant="small" muted>
            {cmp.columns.some((c) => !c.fromEncyclopedia)
              ? 'Values come from the offline encyclopedia where the mineral is listed, otherwise from the result.'
              : 'Values come from the offline encyclopedia.'}{' '}
            Highlighted rows are where the candidates differ — the cheapest of those to check is your best test.
          </T>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: TapTarget },
  row: { flexDirection: 'row', gap: Spacing.sm },
  cell: { flex: 1 },
  prop: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.sm, padding: Spacing.sm, gap: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
