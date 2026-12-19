import Ionicons from '@expo/vector-icons/Ionicons';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/lib/use-theme';

import { Chip, Section, T } from './ui';

export function ChipGroup<V extends string>({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string;
  options: readonly V[];
  value: V | null;
  onChange: (v: V) => void;
  hint?: string;
}) {
  return (
    <Section label={label}>
      {!!hint && (
        <T variant="small" muted>
          {hint}
        </T>
      )}
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => (
          <Chip key={o} label={o} selected={value === o} onPress={() => onChange(o)} />
        ))}
      </View>
    </Section>
  );
}

/** ✓ / ✗ marker for a correct / wrong answer. */
export function Mark({ ok, label }: { ok: boolean | null; label?: string }) {
  const { colors } = useTheme();
  if (ok == null) return <T variant="small" muted>{label ?? '–'}</T>;
  return (
    <View style={styles.mark} accessible accessibilityLabel={`${label ?? ''} ${ok ? 'correct' : 'wrong'}`}>
      <Ionicons name={ok ? 'checkmark-circle' : 'close-circle'} size={16} color={ok ? colors.confHigh : colors.danger} />
      {!!label && <T variant="small">{label}</T>}
    </View>
  );
}

/** Confirm a destructive action (window.confirm on web, where Alert has no buttons). */
export function confirmAction(title: string, message: string, okText: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    const c = (globalThis as { confirm?: (m: string) => boolean }).confirm;
    if (!c || c(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: okText, style: 'destructive', onPress: onOk },
  ]);
}

export function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    const a = (globalThis as { alert?: (m: string) => void }).alert;
    a?.(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
