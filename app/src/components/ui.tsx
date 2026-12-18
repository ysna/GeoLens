import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Fonts, Radius, Spacing, TapTarget } from '@/constants/theme';
import { useTheme } from '@/lib/use-theme';

export function T({
  children,
  style,
  muted,
  variant = 'body',
  numberOfLines,
  selectable,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  muted?: boolean;
  variant?: 'title' | 'h2' | 'body' | 'small' | 'label' | 'mono';
  numberOfLines?: number;
  selectable?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[
        textStyles[variant],
        { color: muted ? colors.textMuted : colors.text },
        variant === 'label' && { color: colors.accent },
        style,
      ]}>
      {children}
    </Text>
  );
}

const textStyles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '700', fontFamily: Fonts.serif, letterSpacing: -0.3 },
  h2: { fontSize: 19, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
  small: { fontSize: 13, lineHeight: 19 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    fontFamily: Fonts.mono,
  },
  mono: { fontSize: 15, fontFamily: Fonts.mono },
});

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
  style,
  accessibilityHint,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}) {
  const { colors } = useTheme();
  const bg =
    variant === 'primary'
      ? colors.accent
      : variant === 'danger'
        ? colors.danger
        : variant === 'secondary'
          ? colors.surfaceAlt
          : 'transparent';
  const fg = variant === 'primary' ? colors.accentText : variant === 'danger' ? '#fff' : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor: variant === 'ghost' ? colors.border : bg,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <Text style={{ color: selected ? colors.accentText : colors.text, fontSize: 15, fontWeight: selected ? '700' : '500' }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

export function ProbabilityBar({ value }: { value: number }) {
  const { colors } = useTheme();
  const v = Math.max(0, Math.min(100, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`가능성 ${v}%`}
      accessibilityValue={{ min: 0, max: 100, now: v }}
      style={[styles.barTrack, { backgroundColor: colors.surfaceAlt }]}>
      <View style={[styles.barFill, { width: `${v}%`, backgroundColor: colors.accent }]} />
    </View>
  );
}

export function PropertyGrid({ items }: { items: { label: string; value: string }[] }) {
  const { colors } = useTheme();
  const shown = items.filter((i) => i.value);
  if (!shown.length) return null;
  return (
    <View style={styles.grid}>
      {shown.map((i) => (
        <View key={i.label} style={[styles.gridCell, { borderColor: colors.border }]}>
          <T variant="small" muted>
            {i.label}
          </T>
          <T variant="mono" selectable>
            {i.value}
          </T>
        </View>
      ))}
    </View>
  );
}

export function BulletList({ items }: { items: string[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: Spacing.xs }}>
      {items.map((x, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: Spacing.sm }}>
          <Text style={{ color: colors.accent, fontSize: 16, lineHeight: 24 }}>•</Text>
          <T style={{ flex: 1 }}>{x}</T>
        </View>
      ))}
    </View>
  );
}

export function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: Spacing.sm }}>
      <T variant="label">{label}</T>
      {children}
    </View>
  );
}

export function SafetyBanner({ text }: { text: string }) {
  const { colors } = useTheme();
  if (!text) return null;
  return (
    <View
      accessibilityRole="alert"
      style={[styles.safety, { backgroundColor: colors.dangerBg, borderColor: colors.danger }]}>
      <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 16 }}>⚠ 안전 주의</Text>
      <Text style={{ color: colors.text, fontSize: 16, lineHeight: 24 }}>{text}</Text>
    </View>
  );
}

export function Disclaimer() {
  return (
    <T variant="small" muted style={{ textAlign: 'center' }}>
      사진만으로는 광물을 확정할 수 없어요. 결과는 참고용이며, 정확한 감정은 확인 시험이나 전문 기관을
      이용해 주세요.
    </T>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TapTarget,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  buttonText: { fontSize: 17, fontWeight: '700' },
  chip: {
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
  },
  card: { borderRadius: Radius.lg, borderWidth: 1, padding: Spacing.lg, gap: Spacing.md },
  barTrack: { height: 10, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Spacing.xs },
  gridCell: {
    width: '50%',
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  safety: { borderWidth: 2, borderRadius: Radius.md, padding: Spacing.lg, gap: Spacing.xs },
});
