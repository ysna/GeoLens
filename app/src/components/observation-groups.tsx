import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import type { FieldKey } from '@/lib/field-match';
import {
  ACID_OPTIONS,
  HARDNESS_OPTIONS,
  MAGNETIC_OPTIONS,
  optionLabel,
  STREAK_OPTIONS,
  STREAK_SWATCH,
  WEIGHT_OPTIONS,
} from '@/lib/observations';
import { useTheme } from '@/lib/use-theme';

import { Chip, T } from './ui';

type Icon = keyof typeof Ionicons.glyphMap;

export type ObservationGroup = {
  key: Exclude<FieldKey, 'luster'>;
  label: string;
  hint: string;
  icon: Icon;
  options: readonly string[];
};

/** The five tests whose answers are sent with the photos. */
export const OBSERVATION_GROUPS: ObservationGroup[] = [
  { key: 'streak', label: 'Streak', hint: 'Powder color on a tile', icon: 'color-palette', options: STREAK_OPTIONS },
  { key: 'hardness', label: 'Hardness', hint: 'What scratches it?', icon: 'diamond', options: HARDNESS_OPTIONS },
  { key: 'magnetic', label: 'Magnet', hint: 'Fridge magnet', icon: 'magnet', options: MAGNETIC_OPTIONS },
  { key: 'weight', label: 'Weight', hint: 'vs. a normal rock', icon: 'barbell', options: WEIGHT_OPTIONS },
  { key: 'acid', label: 'Vinegar', hint: 'Does it fizz?', icon: 'water', options: ACID_OPTIONS },
];

/** One question with tappable answers. Tapping the selected answer again clears it. */
export function ChipGroup({
  label,
  hint,
  icon,
  options,
  value,
  onChange,
  labelOf = optionLabel,
  swatches,
  suggested,
}: {
  label: string;
  hint: string;
  icon: Icon;
  options: readonly string[];
  value: string | null;
  onChange: (v: string | null) => void;
  labelOf?: (v: string) => string;
  swatches?: Record<string, string>;
  /** Marks the most useful test to do next. */
  suggested?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.group,
        { backgroundColor: colors.surface, borderColor: suggested ? colors.accent : colors.border },
        suggested && { borderWidth: 2 },
      ]}>
      {suggested && <T variant="label">Best test next</T>}
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: colors.brandSoft }]}>
          <Ionicons name={icon} size={18} color={colors.brand} />
        </View>
        <T style={styles.title}>{label}</T>
        <T variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
          {hint}
        </T>
      </View>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => (
          <Chip
            key={o}
            label={labelOf(o)}
            swatch={swatches?.[o]}
            selected={value === o}
            onPress={() => onChange(value === o ? null : o)}
          />
        ))}
      </View>
    </View>
  );
}

export function ObservationChips({
  group,
  value,
  onChange,
  suggested,
}: {
  group: ObservationGroup;
  value: string | null;
  onChange: (v: string | null) => void;
  suggested?: boolean;
}) {
  const { key, ...rest } = group;
  return (
    <ChipGroup
      {...rest}
      value={value}
      onChange={onChange}
      suggested={suggested}
      swatches={key === 'streak' ? STREAK_SWATCH : undefined}
    />
  );
}

const styles = StyleSheet.create({
  group: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
