/**
 * Discovery mode building blocks (shared by the src/app/discovery screens and the two entry points).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Palette, Radius, Spacing, TapTarget } from '@/constants/theme';
import { T } from '@/components/ui';

import { formatMysteryNumber, mysteryNumber, type Fit } from './discovery';
import { colorHex, formatFormula, isDark } from './formula';
import { searchMinerals } from './minerals';
import type { Mineral } from './types';
import { useTheme } from './use-theme';

export const HYPOTHESIS_LINE = 'A first guess is a hypothesis. Evidence decides.';

/** The illustrated tile with no name or formula: a "?" instead. Neutral until color is observed. */
export function MysteryHero({ number, color }: { number: number; color?: string }) {
  const base = color ? colorHex(color) : '#e9dcdc';
  const dark = isDark(base);
  const ink = dark ? '#ffffff' : Palette.light.text;
  return (
    <View
      style={[styles.hero, { backgroundColor: base }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Mystery Mineral ${formatMysteryNumber(number)}`}>
      <View style={[styles.facet, { width: 280, height: 280, right: -120, top: -140, backgroundColor: 'rgba(255,255,255,0.28)' }]} />
      <View style={[styles.facet, { width: 200, height: 200, left: -100, bottom: -120, backgroundColor: 'rgba(255,255,255,0.18)' }]} />
      <View style={[styles.facet, { width: 150, height: 150, right: 30, bottom: -100, backgroundColor: 'rgba(34,48,74,0.08)' }]} />
      <View style={[styles.facet, { width: 80, height: 80, left: 40, top: -44, backgroundColor: 'rgba(255,111,127,0.22)' }]} />
      <Text style={[styles.heroNum, { color: ink }]}>MYSTERY {formatMysteryNumber(number)}</Text>
      <Text style={[styles.heroQ, { color: ink }]}>?</Text>
    </View>
  );
}

/** ✓ / ✗ / ? mark for one evidence check. */
export function FitMark({ fit, size = 22 }: { fit: Fit | null; size?: number }) {
  const { colors } = useTheme();
  if (fit === null) return <T muted>—</T>;
  const name = fit === 'yes' ? 'checkmark-circle' : fit === 'no' ? 'close-circle' : 'help-circle';
  const color = fit === 'yes' ? colors.ok : fit === 'no' ? colors.danger : colors.confLow;
  const label = fit === 'yes' ? 'Fits' : fit === 'no' ? "Doesn't fit" : 'Unclear';
  return <Ionicons name={name} size={size} color={color} accessibilityLabel={label} />;
}

/** One row of an evidence table: label + observed value, then marks in fixed-width columns. */
export function EvidenceRowView({ label, value, marks, weak }: { label: string; value: string; marks: ReactNode[]; weak?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.evRow, { borderTopColor: colors.border }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="small" muted>
          {label}
          {weak ? ' · weak clue' : ''}
        </T>
        <T style={{ fontWeight: '600' }}>{value}</T>
      </View>
      {marks.map((m, i) => (
        <View key={i} style={styles.evCol}>
          {m}
        </View>
      ))}
    </View>
  );
}

export function EvidenceHeader({ columns }: { columns: string[] }) {
  return (
    <View style={styles.evRow}>
      <T variant="small" muted style={{ flex: 1, fontWeight: '700' }}>
        Evidence
      </T>
      {columns.map((c) => (
        <T key={c} variant="small" muted numberOfLines={2} style={[styles.evCol, { fontWeight: '700', textAlign: 'center' }]}>
          {c}
        </T>
      ))}
    </View>
  );
}

/** Pick a hypothesis: a short list of candidates, or search the whole encyclopedia. */
export function MineralPicker({
  options,
  selected,
  onSelect,
}: {
  options?: Mineral[];
  selected: string | null;
  onSelect: (m: Mineral) => void;
}) {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(!options?.length);
  const list = useMemo(() => (searching ? searchMinerals(q).slice(0, q ? 8 : 6) : (options ?? [])), [searching, q, options]);
  return (
    <View style={{ gap: Spacing.sm }}>
      {searching && (
        <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search minerals"
            placeholderTextColor={colors.textMuted}
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel="Search minerals"
            style={[styles.input, { color: colors.text }]}
          />
        </View>
      )}
      <View accessibilityRole="radiogroup" style={{ gap: Spacing.sm }}>
        {list.map((m) => {
          const on = m.id === selected;
          return (
            <Pressable
              key={m.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={m.name}
              onPress={() => onSelect(m)}
              style={({ pressed }) => [
                styles.option,
                {
                  borderColor: on ? colors.primary : colors.border,
                  backgroundColor: on ? colors.brandSoft : colors.surface,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.accent : colors.textMuted} />
              <Text style={[styles.optionText, { color: colors.text }]}>{m.name}</Text>
              {searching && (
                <T variant="small" muted>
                  {formatFormula(m.formula)}
                </T>
              )}
            </Pressable>
          );
        })}
        {searching && !list.length && <T muted>No minerals match.</T>}
      </View>
      {!!options?.length && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setSearching((v) => !v)}
          style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons name={searching ? 'list' : 'search'} size={18} color={colors.accent} />
          <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 16 }}>
            {searching ? 'Show suggestions' : 'Search all minerals'}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/** One-line reason input. */
export function ReasonInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { colors } = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder="Why? One line (optional)"
      placeholderTextColor={colors.textMuted}
      maxLength={120}
      accessibilityLabel="Your reason"
      style={[styles.reason, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
    />
  );
}

export function EntryRow({ title, sub, icon, onPress }: { title: string; sub: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      onPress={onPress}
      style={({ pressed }) => [styles.entry, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}>
      <View style={[styles.entryIcon, { backgroundColor: colors.brandSoft }]}>
        <Ionicons name={icon} size={20} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: '800' }}>{title}</T>
        <T variant="small" muted numberOfLines={1}>
          {sub}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

/** Identify home entry: guess first, then check with GeoLens. */
export function DiscoveryEntry() {
  return <EntryRow title="Discovery: guess first" sub="Your hypothesis, then the evidence" icon="bulb-outline" onPress={() => router.push('/discovery/specimen')} />;
}

/** Minerals tab entry: today's Mystery Mineral. */
export function MysteryEntry() {
  const n = mysteryNumber();
  return (
    <EntryRow
      title={`Mystery Mineral ${formatMysteryNumber(n)}`}
      sub="Don't reveal the answer. Discover it."
      icon="help-circle-outline"
      onPress={() => router.push('/discovery')}
    />
  );
}

export const discoveryStyles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});

const styles = StyleSheet.create({
  hero: {
    height: 180,
    borderRadius: Radius.lg + 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  facet: { position: 'absolute', transform: [{ rotate: '45deg' }], borderRadius: 18 },
  heroNum: { position: 'absolute', top: Spacing.md, left: Spacing.lg, fontWeight: '800', letterSpacing: 1.2, fontSize: 13 },
  heroQ: { fontSize: 96, fontWeight: '800', lineHeight: 110 },
  evRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'transparent' },
  evCol: { width: 72, alignItems: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    minHeight: TapTarget,
  },
  input: { flex: 1, fontSize: 17, paddingVertical: Spacing.sm },
  option: {
    minHeight: TapTarget,
    borderWidth: 1.5,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  optionText: { flex: 1, fontSize: 17, fontWeight: '700' },
  link: { minHeight: TapTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  reason: { minHeight: TapTarget, borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, fontSize: 16 },
  entry: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  entryIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
