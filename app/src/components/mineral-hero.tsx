import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette, Radius, Spacing } from '@/constants/theme';
import { capitalize, colorHex, formatFormula, isDark } from '@/lib/formula';
import { useTheme } from '@/lib/use-theme';

import { T } from './ui';

const HERO_H = 210;

/**
 * Illustrated hero for an encyclopedia entry (no photos in the dataset): a tile tinted from the
 * mineral's first color, crossed by translucent crystal facets, with the formula set large.
 */
export function CrystalHero({
  formula,
  color,
  label,
  compact,
}: {
  formula: string;
  color?: string;
  label: string;
  /** Small tile (look-alike pairs side by side). */
  compact?: boolean;
}) {
  const base = colorHex(color);
  const dark = isDark(base);
  const ink = dark ? '#ffffff' : Palette.light.text;
  const f = formatFormula(formula);
  const full = f.length <= 6 ? 54 : f.length <= 10 ? 42 : f.length <= 18 ? 30 : 22;
  const size = compact ? Math.round(full * 0.55) : full;
  return (
    <View
      style={[styles.hero, { backgroundColor: base }, compact && styles.compact]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}>
      <View style={[styles.facet, { width: 300, height: 300, right: -120, top: -150, backgroundColor: 'rgba(255,255,255,0.28)' }]} />
      <View style={[styles.facet, { width: 220, height: 220, left: -110, bottom: -130, backgroundColor: 'rgba(255,255,255,0.18)' }]} />
      <View style={[styles.facet, { width: 160, height: 160, right: 30, bottom: -110, backgroundColor: 'rgba(34,48,74,0.08)' }]} />
      <View style={[styles.facet, { width: 90, height: 90, left: 40, top: -50, backgroundColor: 'rgba(255,111,127,0.22)' }]} />
      {!compact && (
        <View style={[styles.gem, { borderColor: dark ? 'rgba(255,255,255,0.55)' : 'rgba(34,48,74,0.18)' }]}>
          <Ionicons name="diamond-outline" size={22} color={ink} style={{ opacity: 0.7 }} />
        </View>
      )}
      <Text style={[styles.formula, { color: ink, fontSize: size, lineHeight: size * 1.2 }]} numberOfLines={2}>
        {f || '—'}
      </Text>
    </View>
  );
}

/** The user's own specimen photo as the hero. */
export function PhotoHero({ uri, children }: { uri: string; children?: ReactNode }) {
  return (
    <View style={styles.hero}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Specimen photo" />
      {children && <View style={styles.overlay}>{children}</View>}
    </View>
  );
}

/** Big name + one line under it. */
export function TitleBlock({ name, line, right }: { name: string; line?: string; right?: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.titleRow}>
        <T selectable style={styles.name}>
          {name}
        </T>
        {right}
      </View>
      {!!line && (
        <T muted numberOfLines={2}>
          {line}
        </T>
      )}
    </View>
  );
}

export type Fact = { label: string; value: string; icon: keyof typeof Ionicons.glyphMap; suffix?: string };

/** 2×2 grid of key facts. */
export function FactGrid({ facts }: { facts: Fact[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.grid}>
      {facts.map((f) => (
        <View
          key={f.label}
          accessible
          accessibilityLabel={`${f.label}: ${f.value || 'unknown'}${f.suffix ?? ''}`}
          style={[styles.cell, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cellHead}>
            <Ionicons name={f.icon} size={16} color={colors.accent} />
            <T variant="small" muted numberOfLines={1} style={{ flex: 1 }}>
              {f.label}
            </T>
          </View>
          <Text style={[styles.value, { color: colors.text }]} numberOfLines={2} selectable>
            {f.value || '—'}
            {!!f.value && !!f.suffix && <Text style={{ color: colors.textMuted, fontWeight: '600', fontSize: 15 }}>{f.suffix}</Text>}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: HERO_H,
    borderRadius: Radius.lg + 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  compact: { height: 104, borderRadius: Radius.lg, padding: Spacing.sm },
  facet: { position: 'absolute', transform: [{ rotate: '45deg' }], borderRadius: 18 },
  gem: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formula: { fontWeight: '800', textAlign: 'center', letterSpacing: 0.5 },
  overlay: {
    position: 'absolute',
    left: Spacing.md,
    bottom: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  name: { flex: 1, fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  cell: {
    width: '48.5%',
    flexGrow: 1,
    flexBasis: '45%',
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 6,
    minHeight: 84,
  },
  cellHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { fontSize: 19, fontWeight: '800' },
});

/** Formula, hardness, crystal system and class; `fallback` fills gaps (e.g. server values). */
export function keyFacts(
  m: { formula?: string; mohs?: string; crystal_system?: string; class?: string },
): Fact[] {
  const mohs = (m.mohs ?? '').replace(/\s*\/\s*10$/, '');
  return [
    { label: 'Chemical formula', value: formatFormula(m.formula ?? ''), icon: 'flask-outline' },
    { label: 'Mohs hardness', value: mohs, suffix: ' / 10', icon: 'diamond-outline' },
    { label: 'Crystal system', value: capitalize(m.crystal_system ?? ''), icon: 'cube-outline' },
    { label: 'Mineral class', value: capitalize(m.class ?? ''), icon: 'layers-outline' },
  ];
}
