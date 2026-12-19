/**
 * "Found in the USA" row on mineral pages, the "Minerals near you" entry rows and mineral rows.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { EntryRow } from '@/lib/discovery-ui';
import { isWidespread } from '@/lib/near-me';
import type { Mineral } from '@/lib/types';
import { stateName } from '@/lib/us-states';
import { useTheme } from '@/lib/use-theme';

import { T, Tag } from './ui';

export function openNear(state?: string) {
  router.push(state ? { pathname: '/near', params: { state } } : '/near');
}

/** Minerals tab / Identify home: one row into "Minerals near you". */
export function NearEntry() {
  return <EntryRow title="Minerals near you" sub="What's found in your state" icon="navigate-outline" onPress={() => openNear()} />;
}

/** Mineral page: notable US localities as state chips. Renders nothing when there is nothing to show. */
export function FoundInUsaRow({ mineral }: { mineral: Mineral }) {
  const { colors } = useTheme();
  const wide = isWidespread(mineral);
  const commonStates = mineral.us_states_common.filter((c) => c !== '*');
  if (!mineral.us_localities.length && !wide && !commonStates.length) return null;
  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.head}>
        <View style={[styles.smallIcon, { backgroundColor: colors.tealSoft }]}>
          <Ionicons name="location-outline" size={18} color={colors.teal} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Found in the USA</Text>
      </View>
      {mineral.us_localities.length > 0 && (
        <View style={styles.chips}>
          {mineral.us_localities.map((l) => (
            <Pressable
              key={`${l.state}|${l.place}`}
              accessibilityRole="button"
              accessibilityLabel={`${l.place}, ${stateName(l.state) ?? l.state}. Show minerals in this state`}
              hitSlop={4}
              onPress={() => openNear(l.state)}
              style={({ pressed }) => [styles.chip, { backgroundColor: colors.surfaceAlt, opacity: pressed ? 0.7 : 1 }]}>
              <Text style={[styles.code, { color: colors.teal, backgroundColor: colors.tealSoft }]}>{l.state}</Text>
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
                {l.place}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {wide ? (
        <T variant="small" muted>
          Widespread across the US
        </T>
      ) : (
        commonStates.length > 0 && (
          <T variant="small" muted>
            Common in rocks of {commonStates.join(', ')}
          </T>
        )
      )}
    </View>
  );
}

/** A tappable mineral row: name, a short second line and a hazard tag when relevant. */
export function MineralRow({ mineral, sub }: { mineral: Mineral; sub?: string }) {
  const { colors } = useTheme();
  const tag = mineral.hazard === 'asbestos' ? 'Asbestos' : mineral.hazard === 'radioactive' ? 'Radioactive' : mineral.hazard === 'toxic' ? 'Toxic' : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[mineral.name, sub, tag].filter(Boolean).join('. ')}
      onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: mineral.id } })}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}>
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: '700' }}>{mineral.name}</T>
        {!!sub && (
          <T variant="small" muted numberOfLines={2}>
            {sub}
          </T>
        )}
      </View>
      {!!tag && <Tag label={tag} color={colors.danger} />}
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  smallIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: TapTarget - 8,
    paddingLeft: 6,
    paddingRight: Spacing.md,
    borderRadius: 999,
    maxWidth: '100%',
  },
  code: { fontSize: 12, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    minHeight: TapTarget,
  },
});
