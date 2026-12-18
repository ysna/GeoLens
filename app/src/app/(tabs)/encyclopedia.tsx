import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { T } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { formatRange, MINERALS, searchMinerals } from '@/lib/minerals';
import { useTheme } from '@/lib/use-theme';

export default function EncyclopediaScreen() {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const results = useMemo(() => searchMinerals(q), [q]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="search" size={20} color={colors.textMuted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="광물 이름 검색 (예: 석영, quartz)"
          placeholderTextColor={colors.textMuted}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          accessibilityLabel="광물 검색"
          style={[styles.input, { color: colors.text }]}
        />
      </View>
      <T variant="small" muted style={{ paddingHorizontal: Spacing.lg }}>
        {q ? `${results.length}개 결과` : `광물 ${MINERALS.length}종 · 인터넷 없이 볼 수 있어요`}
      </T>
      <FlatList
        data={results}
        keyExtractor={(m) => m.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.sm }}
        ListEmptyComponent={
          <T muted style={{ textAlign: 'center', marginTop: Spacing.xl }}>
            찾는 광물이 없어요.
          </T>
        }
        renderItem={({ item: m }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${m.name_ko} ${m.name_en}`}
            onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: m.id } })}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
            ]}>
            <View style={{ flex: 1 }}>
              <T variant="h2">{m.name_ko}</T>
              <T variant="small" muted>
                {m.name_en} · <T variant="small" style={{ fontFamily: Fonts.mono }} muted>{m.formula}</T>
              </T>
            </View>
            <T variant="small" muted>
              경도 {formatRange(m.mohs_min, m.mohs_max)}
            </T>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    margin: Spacing.lg,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    minHeight: 52,
  },
  input: { flex: 1, fontSize: 17, paddingVertical: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    minHeight: 72,
  },
});
