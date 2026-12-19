/**
 * Mineral page extras, both collapsed: "Related minerals" (polymorphs, varieties, weathering and
 * alteration products, minerals found together) and "Questions to explore" (open inquiry questions).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { questionsFor, type Question } from '@/lib/questions';
import { relatedTo, varietiesOf } from '@/lib/relationships';
import type { Mineral } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import { Expandable, T } from './ui';

export function RelatedMinerals({ mineral }: { mineral: Mineral }) {
  const { colors } = useTheme();
  const rows = relatedTo(mineral.id);
  const varieties = varietiesOf(mineral.id);
  if (rows.length === 0 && varieties.length === 0) return null;
  const names = [...new Set(rows.map((r) => r.other.name))];
  const summary = names.length ? names.slice(0, 2).join(', ') + (names.length > 2 ? ` +${names.length - 2}` : '') : `${varieties.length} varieties`;
  return (
    <Expandable title="Related minerals" icon="git-network-outline" summary={summary}>
      {varieties.length > 0 && (
        <T variant="small" muted>
          <Text style={{ fontWeight: '700', color: colors.text }}>Varieties: </Text>
          {varieties.join(', ')}
        </T>
      )}
      {rows.map((r, i) => (
        <View key={`${r.type}-${r.other.id}-${i}`} style={[styles.row, i > 0 || varieties.length ? { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth } : null]}>
          <View style={styles.head}>
            <T variant="small" muted style={{ fontWeight: '700' }}>
              {r.label}
            </T>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`${r.label} ${r.other.name}. Open in the encyclopedia`}
              hitSlop={8}
              onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: r.other.id } })}
              style={({ pressed }) => [styles.chip, { backgroundColor: colors.tealSoft, opacity: pressed ? 0.7 : 1 }]}>
              <Text style={[styles.chipText, { color: colors.teal }]}>{r.other.name}</Text>
            </Pressable>
          </View>
          <T variant="small" selectable>
            {r.text}
          </T>
        </View>
      ))}
    </Expandable>
  );
}

export function QuestionsToExplore({ mineral }: { mineral: Mineral }) {
  const qs = questionsFor(mineral);
  if (qs.length === 0) return null;
  return (
    <Expandable title="Questions to explore" icon="bulb-outline" summary={`${qs.length} questions`}>
      {qs.map((q, i) => (
        <QuestionRow key={q.q} q={q} n={i + 1} />
      ))}
    </Expandable>
  );
}

function QuestionRow({ q, n }: { q: Question; n: number }) {
  const { colors } = useTheme();
  const [hint, setHint] = useState(false);
  return (
    <View style={styles.q}>
      <View style={[styles.num, { backgroundColor: colors.brandSoft }]}>
        <T variant="small" style={{ fontWeight: '800', color: colors.accent }}>
          {n}
        </T>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T selectable>{q.q}</T>
        {!!q.hint &&
          (hint ? (
            <T variant="small" muted selectable>
              Hint: {q.hint}
            </T>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel="Show hint" hitSlop={8} onPress={() => setHint(true)}>
              <T variant="small" style={{ color: colors.accent, fontWeight: '700' }}>
                Show hint
              </T>
            </Pressable>
          ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 4, paddingTop: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  chipText: { fontSize: 14, fontWeight: '700' },
  q: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
});
