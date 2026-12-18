import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { formatDate } from '@/lib/format';
import { history, type HistorySummary } from '@/lib/history';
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
        <T variant="h2">아직 기록이 없어요</T>
        <T muted style={{ textAlign: 'center' }}>
          감별 결과는 이 기기에 자동으로 저장돼요.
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
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.title}, ${formatDate(item.createdAt)}`}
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
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h2" numberOfLines={1}>
              {item.title}
            </T>
            <T variant="small" muted>
              {formatDate(item.createdAt)}
              {item.probability != null ? ` · 가능성 ${item.probability}%` : ''}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>
      )}
    />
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
    minHeight: 84,
  },
  thumb: { width: 60, height: 60, borderRadius: Radius.sm },
});
