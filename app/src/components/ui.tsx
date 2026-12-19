import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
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

import { APP_NAME } from '@/constants/app-info';
import { Fonts, Radius, Spacing, TapTarget } from '@/constants/theme';
import { useTheme } from '@/lib/use-theme';

export function T({
  children,
  style,
  muted,
  variant = 'body',
  numberOfLines,
  selectable,
  accessibilityLiveRegion,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  muted?: boolean;
  variant?: 'title' | 'h2' | 'body' | 'small' | 'label' | 'mono';
  numberOfLines?: number;
  selectable?: boolean;
  accessibilityLiveRegion?: 'none' | 'polite' | 'assertive';
}) {
  const { colors } = useTheme();
  return (
    <Text
      accessibilityLiveRegion={accessibilityLiveRegion}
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
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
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
      ? colors.primary
      : variant === 'danger'
        ? colors.danger
        : variant === 'secondary'
          ? colors.surfaceAlt
          : 'transparent';
  // Disabled buttons stay readable (textMuted on surfaceAlt ≥ 4.5:1) instead of fading the fill.
  const off = !!disabled && (variant === 'primary' || variant === 'danger');
  const fill = off ? colors.surfaceAlt : bg;
  const fg = off
    ? colors.textMuted
    : variant === 'primary'
      ? colors.accentText
      : variant === 'danger'
        ? '#fff'
        : colors.text;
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
          backgroundColor: fill,
          borderColor: variant === 'ghost' || off ? colors.border : fill,
          opacity: disabled ? (off ? 1 : 0.6) : pressed ? 0.8 : 1,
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
  swatch,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Optional color dot (e.g. streak color). */
  swatch?: string;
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
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      {!!swatch && <View style={[styles.swatch, { backgroundColor: swatch, borderColor: colors.border }]} />}
      <Text style={{ color: selected ? colors.accentText : colors.text, fontSize: 15, fontWeight: selected ? '700' : '600' }}>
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

/** Candidate score bar (0–100). Scores rank candidates; they are not probabilities (see score-info.tsx). */
export function ScoreBar({ value }: { value: number }) {
  const { colors } = useTheme();
  const v = Math.max(0, Math.min(100, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Candidate score ${v} out of 100`}
      accessibilityValue={{ min: 0, max: 100, now: v }}
      style={[styles.barTrack, { backgroundColor: colors.surfaceAlt }]}>
      <View style={[styles.barFill, { width: `${v}%`, backgroundColor: colors.brand }]} />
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
          <T selectable style={{ fontWeight: '600' }}>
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

export function SafetyBanner({ text, onGuide }: { text: string; onGuide?: () => void }) {
  const { colors } = useTheme();
  if (!text) return null;
  return (
    <View
      accessibilityRole="alert"
      style={[styles.safety, { backgroundColor: colors.dangerBg, borderColor: colors.danger }]}>
      <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 16 }}>⚠ Safety</Text>
      <Text style={{ color: colors.text, fontSize: 16, lineHeight: 24 }}>{text}</Text>
      {onGuide && <GuideLink onPress={onGuide} />}
    </View>
  );
}

/** "Safety guide ›" link used inside safety cards. */
export function GuideLink({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Open the safety guide"
      onPress={onPress}
      style={({ pressed }) => [styles.guideLink, { opacity: pressed ? 0.7 : 1 }]}>
      <Ionicons name="shield-outline" size={18} color={colors.danger} />
      <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 15 }}>Safety guide</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.danger} />
    </Pressable>
  );
}

export function Disclaimer() {
  return (
    <T variant="small" muted style={{ textAlign: 'center' }}>
      Photos can&apos;t confirm a mineral — test to be sure.
    </T>
  );
}

/** App logo + name (or a screen title) for the top header. */
export function BrandTitle({ title = APP_NAME }: { title?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.brand} accessibilityRole="header" accessibilityLabel={title}>
      <Image source={require('../../assets/images/logo.png')} style={styles.logo} contentFit="cover" />
      <Text style={[styles.brandText, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

/** Coral gradient background (matches the app icon). Put it first inside a `overflow: hidden` view. */
export function CoralGradient() {
  return (
    <Image
      source={require('../../assets/images/coral-gradient.png')}
      style={StyleSheet.absoluteFill}
      contentFit="fill"
      accessible={false}
    />
  );
}

/** Collapsible section: one tappable row, details hidden until opened. */
export function Expandable({
  title,
  icon,
  summary,
  initiallyOpen = false,
  tone,
  children,
}: {
  title: string;
  icon?: keyof typeof Ionicons.glyphMap;
  summary?: string;
  initiallyOpen?: boolean;
  /** "danger": red icon and summary (safety). */
  tone?: 'danger';
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(initiallyOpen);
  const iconColor = tone === 'danger' ? colors.danger : colors.accent;
  return (
    <View style={[styles.exp, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}. ${open ? 'Hide' : 'Show'}`}
        onPress={() => setOpen((v) => !v)}
        style={({ pressed }) => [styles.expHeader, { opacity: pressed ? 0.7 : 1 }]}>
        {icon && (
          <View style={[styles.expIcon, { backgroundColor: tone === 'danger' ? colors.dangerBg : colors.brandSoft }]}>
            <Ionicons name={icon} size={18} color={iconColor} />
          </View>
        )}
        <Text style={[styles.expTitle, { color: colors.text }]}>{title}</Text>
        {!!summary && !open && (
          <Text
            style={{ color: tone === 'danger' ? colors.danger : colors.textMuted, fontSize: 14, fontWeight: tone ? '700' : '400' }}
            numberOfLines={1}>
            {summary}
          </Text>
        )}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
      </Pressable>
      {open && <View style={styles.expBody}>{children}</View>}
    </View>
  );
}

/** A row that looks like a collapsed Expandable but navigates (chevron right). */
export function LinkRow({
  title,
  icon,
  summary,
  onPress,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  summary?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={summary ? `${title}. ${summary}` : title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.exp,
        styles.expHeader,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}>
      <View style={[styles.expIcon, { backgroundColor: colors.brandSoft }]}>
        <Ionicons name={icon} size={18} color={colors.accent} />
      </View>
      <Text style={[styles.expTitle, { color: colors.text }]}>{title}</Text>
      {!!summary && (
        <Text style={{ color: colors.textMuted, fontSize: 14 }} numberOfLines={1}>
          {summary}
        </Text>
      )}
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

/** Small non-interactive chip: "Streak · white". */
export function InfoChip({ label, value, icon }: { label?: string; value: string; icon?: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.info, { backgroundColor: colors.surfaceAlt }]}>
      {icon && <Ionicons name={icon} size={14} color={colors.accent} />}
      <Text style={{ color: colors.text, fontSize: 14 }} numberOfLines={1}>
        {label ? <Text style={{ color: colors.textMuted }}>{label} · </Text> : null}
        <Text style={{ fontWeight: '700' }}>{value}</Text>
      </Text>
    </View>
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
    minHeight: 46,
    paddingHorizontal: Spacing.lg,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 1 },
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
  guideLink: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: TapTarget, alignSelf: 'flex-start' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 32, height: 32, borderRadius: 9 },
  brandText: { fontSize: 21, fontWeight: '800', letterSpacing: -0.3 },
  exp: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  expHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TapTarget,
    paddingHorizontal: Spacing.lg,
  },
  expTitle: { flex: 1, fontSize: 16, fontWeight: '700' },
  expIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  expBody: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg, gap: Spacing.md },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    maxWidth: '100%',
  },
});

/** Small rounded status tag (confidence, photo agreement, verdict). */
export function Tag({
  label,
  color,
  icon,
  accessibilityLabel,
  background,
}: {
  label: string;
  color: string;
  icon?: ReactNode;
  accessibilityLabel?: string;
  /** Solid background (e.g. white on the lavender hero). Default: a tint of `color`. */
  background?: string;
}) {
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      style={[tagStyles.tag, { borderColor: color, backgroundColor: background ?? `${color}14` }]}>
      {icon}
      <Text style={[tagStyles.text, { color }]}>{label}</Text>
    </View>
  );
}

const tagStyles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  text: { fontSize: 14, fontWeight: '800', letterSpacing: 0.2 },
});
