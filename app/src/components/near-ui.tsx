/**
 * "Found in the USA" row on mineral pages and mineral rows.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { isWidespread, type StateMineral } from '@/lib/near-me';
import type { Mineral } from '@/lib/types';
import { stateName } from '@/lib/us-states';
import { useTheme } from '@/lib/use-theme';
import { whyHere } from '@/lib/why-here';

import { T, Tag } from './ui';

export function openNear(state?: string) {
  router.push(state ? { pathname: '/minerals-near', params: { state } } : '/minerals-near');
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
      <Pressable
        accessibilityRole="link"
        accessibilityHint="Opens Minerals near you with US collecting rules"
        hitSlop={6}
        onPress={() => openNear()}
        style={({ pressed }) => [styles.inline, { opacity: pressed ? 0.7 : 1 }]}>
        <Ionicons name="hand-left-outline" size={16} color={colors.accent} />
        <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '700' }}>Can I collect there? Rules by land type</Text>
      </Pressable>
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

/** A "recorded in this state" row: the mineral row plus a tap-to-expand "Why here?" line. */
export function StateMineralRow({ item, state, stateLabel }: { item: StateMineral; state: string; stateLabel: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const why = whyHere(item.mineral, state);
  const sub = item.places.length ? item.places.join(' · ') : `Common in rocks of ${stateLabel}`;
  return (
    <View style={{ gap: 4 }}>
      <MineralRow mineral={item.mineral} sub={sub} />
      {why && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`Why ${item.mineral.name} here?`}
          hitSlop={4}
          onPress={() => setOpen((o) => !o)}
          style={({ pressed }) => [styles.why, { opacity: pressed ? 0.7 : 1 }]}>
          <View style={styles.inline}>
            <Ionicons name={open ? 'chevron-up' : 'help-circle-outline'} size={16} color={colors.teal} />
            <Text style={{ color: colors.teal, fontSize: 14, fontWeight: '700' }}>Why here?</Text>
          </View>
          {open && (
            <T variant="small" selectable>
              {why.local ? why.text : `In general: ${why.text}`}
            </T>
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  why: { paddingHorizontal: Spacing.md, gap: 2 },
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
