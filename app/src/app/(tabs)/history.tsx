import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ConfidenceTag } from '@/components/result-view';
import { T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { formatDate, plural } from '@/lib/format';
import { history, type HistorySummary } from '@/lib/history';
import { VERDICT_LABEL } from '@/lib/labels';
import { useTheme } from '@/lib/use-theme';

export default function HistoryScreen() {
  const { colors } = useTheme();
  const [items, setItems] = useState<HistorySummary[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      history
        .list()
        .then((l) => alive && setItems(l))
        .catch(() => alive && setItems([]));
      return () => {
        alive = false;
      };
    }, [])
  );

  if (items && items.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.background }]}>
        <Ionicons name="journal-outline" size={48} color={colors.textMuted} />
        <T variant="h2">Your field notebook is empty</T>
        <T muted style={{ textAlign: 'center' }}>
          Every specimen you identify is saved here — on this device only — with the tests you did and
          your final answer.
        </T>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.md }}
      data={items ?? []}
      keyExtractor={(i) => i.id}
      renderItem={({ item }) => <Row item={item} />}
    />
  );
}

function Row({ item }: { item: HistorySummary }) {
  const { colors } = useTheme();
  const changed =
    item.testsUsed > 0 && item.photosOnlyTop && item.finalTop && item.photosOnlyTop !== item.finalTop;
  const meta = [
    formatDate(item.createdAt),
    item.testsUsed > 0 ? plural(item.testsUsed, 'test') : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${meta}${item.verdict ? `, ${VERDICT_LABEL[item.verdict]}` : ''}`}
      onPress={() => router.push({ pathname: '/record/[id]', params: { id: item.id } })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
      ]}>
      {item.thumbnail ? (
        <Image source={{ uri: item.thumbnail }} style={styles.thumb} contentFit="cover" />
      ) : (
        <View style={[styles.thumb, { backgroundColor: colors.surfaceAlt }]} />
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <T variant="h2" numberOfLines={1}>
          {item.title}
        </T>
        <T variant="small" muted numberOfLines={1}>
          {meta}
        </T>
        {changed && (
          <T variant="small" muted numberOfLines={1}>
            Photos only: {item.photosOnlyTop}
          </T>
        )}
        <View style={styles.tags}>
          {item.isMineral && item.finalTop && <ConfidenceTag confidence={item.confidence} />}
          {item.verdict && (
            <T variant="small" style={{ color: colors.accent, fontWeight: '700' }} numberOfLines={1}>
              {VERDICT_LABEL[item.verdict]}
              {item.verdict === 'corrected' && item.verdictLabel ? `: ${item.verdictLabel}` : ''}
            </T>
          )}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    minHeight: 96,
  },
  thumb: { width: 72, height: 72, borderRadius: Radius.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
});
