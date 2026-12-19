import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button, Chip, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  ACID_OPTIONS,
  EMPTY_OBSERVATIONS,
  HARDNESS_OPTIONS,
  MAGNETIC_OPTIONS,
  STREAK_OPTIONS,
  STREAK_SWATCH,
  WEIGHT_OPTIONS,
  hasAnyObservation,
  optionLabel,
} from '@/lib/observations';
import { useSession } from '@/lib/session';
import type { Observations } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

type Field = Exclude<keyof Observations, 'memo'>;

const GROUPS: {
  key: Field;
  label: string;
  hint: string;
  icon: keyof typeof Ionicons.glyphMap;
  options: readonly string[];
}[] = [
  { key: 'streak', label: 'Streak', hint: 'Powder color on a tile', icon: 'color-palette', options: STREAK_OPTIONS },
  { key: 'hardness', label: 'Hardness', hint: 'What scratches it?', icon: 'diamond', options: HARDNESS_OPTIONS },
  { key: 'magnetic', label: 'Magnet', hint: 'Fridge magnet', icon: 'magnet', options: MAGNETIC_OPTIONS },
  { key: 'weight', label: 'Weight', hint: 'vs. a normal rock', icon: 'barbell', options: WEIGHT_OPTIONS },
  { key: 'acid', label: 'Vinegar', hint: 'Does it fizz?', icon: 'water', options: ACID_OPTIONS },
];

export default function ObserveScreen() {
  const { colors } = useTheme();
  const { observations, setObservations, photos } = useSession();

  const set = (key: keyof Observations, value: string | null) =>
    setObservations({ ...observations, [key]: value });

  const toggle = (key: Field, value: string) =>
    set(key, observations[key] === value ? null : value);

  const any = hasAnyObservation(observations);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <T muted>Optional — tap only what you know.</T>

        {GROUPS.map((g) => (
          <View
            key={g.key}
            style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.head}>
              <View style={[styles.icon, { backgroundColor: colors.brandSoft }]}>
                <Ionicons name={g.icon} size={18} color={colors.brand} />
              </View>
              <T style={styles.title}>{g.label}</T>
              <T variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
                {g.hint}
              </T>
            </View>
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={g.label}>
              {g.options.map((o) => (
                <Chip
                  key={o}
                  label={optionLabel(o)}
                  swatch={g.key === 'streak' ? STREAK_SWATCH[o] : undefined}
                  selected={observations[g.key] === o}
                  onPress={() => toggle(g.key, o)}
                />
              ))}
            </View>
          </View>
        ))}

        <TextInput
          value={observations.memo ?? ''}
          onChangeText={(t) => set('memo', t)}
          placeholder="Notes (optional)"
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={500}
          accessibilityLabel="Notes"
          style={[styles.memo, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
        />

        <View style={{ gap: Spacing.sm }}>
          <Button
            title={any ? 'Identify' : 'Skip & identify'}
            disabled={photos.length === 0}
            icon={<Ionicons name="search" size={20} color={colors.accentText} />}
            onPress={() => router.push('/result')}
          />
          {any && (
            <Button title="Clear all" variant="ghost" onPress={() => setObservations(EMPTY_OBSERVATIONS)} />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  group: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  memo: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    fontSize: 16,
    textAlignVertical: 'top',
  },
});
