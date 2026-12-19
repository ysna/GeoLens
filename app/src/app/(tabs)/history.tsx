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
        <Ionicons name="journal-outline" size={48} color={colors.brand} />
        <T variant="h2">No specimens yet</T>
        <T muted style={{ textAlign: 'center' }}>
          Identified specimens appear here.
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
  const meta = [formatDate(item.createdAt), item.testsUsed > 0 ? plural(item.testsUsed, 'test') : null]
    .filter(Boolean)
    .join(' · ');
  const place = item.locality || (item.hasCoords ? 'Location saved' : '');
  const extra = (item.photoCount ?? 1) - 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${meta}${place ? `, ${place}` : ''}${item.verdict ? `, ${VERDICT_LABEL[item.verdict]}` : ''}`}
      onPress={() => router.push({ pathname: '/record/[id]', params: { id: item.id } })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={[styles.photo, { backgroundColor: colors.surfaceAlt }]}>
        {item.thumbnail ? (
          <Image source={{ uri: item.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Ionicons name="image-outline" size={40} color={colors.textMuted} />
        )}
        {extra > 0 && (
          <View style={styles.count}>
            <Ionicons name="images" size={14} color="#fff" />
            <T variant="small" style={{ color: '#fff', fontWeight: '700' }}>
              +{extra}
            </T>
          </View>
        )}
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <T variant="h2" numberOfLines={1} style={{ flex: 1 }}>
            {item.title}
          </T>
          {item.isMineral && item.finalTop && <ConfidenceTag confidence={item.confidence} />}
        </View>
        {!!place && (
          <View style={styles.metaRow}>
            <Ionicons name="location" size={14} color={colors.teal} />
            <T variant="small" numberOfLines={1} style={{ flex: 1, fontWeight: '600' }}>
              {place}
            </T>
          </View>
        )}
        <T variant="small" muted numberOfLines={1}>
          {meta}
          {item.verdict
            ? ` · ${VERDICT_LABEL[item.verdict]}${item.verdict === 'corrected' && item.verdictLabel ? `: ${item.verdictLabel}` : ''}`
            : ''}
        </T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  card: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  photo: { height: 180, alignItems: 'center', justifyContent: 'center' },
  count: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(34,48,74,0.75)',
    borderRadius: 999,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  body: { padding: Spacing.md, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
