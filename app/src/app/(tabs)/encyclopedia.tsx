import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { NearEntry } from '@/components/near-ui';
import { T } from '@/components/ui';
import { UsesEntry } from '@/components/uses-ui';
import { Radius, Spacing } from '@/constants/theme';
import { MysteryEntry } from '@/lib/discovery-ui';
import { formatFormula } from '@/lib/formula';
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
          placeholder="Search minerals (e.g. quartz, lodestone)"
          placeholderTextColor={colors.textMuted}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          accessibilityLabel="Search minerals"
          style={[styles.input, { color: colors.text }]}
        />
      </View>
      {!q && (
        <View style={{ paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm, gap: Spacing.sm }}>
          <MysteryEntry />
          <UsesEntry />
          <NearEntry />
        </View>
      )}
      <T variant="small" muted style={{ paddingHorizontal: Spacing.lg }}>
        {q
          ? `${results.length} ${results.length === 1 ? 'result' : 'results'}`
          : `${MINERALS.length} minerals · works offline`}
      </T>
      <FlatList
        data={results}
        keyExtractor={(m) => m.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.sm }}
        ListEmptyComponent={
          <T muted style={{ textAlign: 'center', marginTop: Spacing.xl }}>
            No minerals match that search.
          </T>
        }
        renderItem={({ item: m }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${m.name}, ${m.formula}`}
            onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: m.id } })}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
            ]}>
            <View style={{ flex: 1 }}>
              <T variant="h2">{m.name}</T>
              <T variant="small" muted numberOfLines={1}>
                <T variant="small" style={{ fontWeight: '700' }} muted>
                  {formatFormula(m.formula)}
                </T>
                {m.aliases.length ? ` · ${m.aliases.slice(0, 3).join(', ')}` : ''}
              </T>
            </View>
            <T variant="small" muted>
              H {formatRange(m.mohs_min, m.mohs_max)}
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
