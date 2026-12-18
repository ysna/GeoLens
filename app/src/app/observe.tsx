import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button, Chip, Section, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  ACID_OPTIONS,
  EMPTY_OBSERVATIONS,
  HARDNESS_OPTIONS,
  MAGNETIC_OPTIONS,
  STREAK_OPTIONS,
  WEIGHT_OPTIONS,
  hasAnyObservation,
} from '@/lib/observations';
import { useSession } from '@/lib/session';
import type { Observations } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

type Field = Exclude<keyof Observations, 'memo'>;

const GROUPS: { key: Field; label: string; hint: string; options: readonly string[] }[] = [
  {
    key: 'streak',
    label: 'Streak',
    hint: 'Rub the specimen on the unglazed back of a white tile. What color is the powder?',
    options: STREAK_OPTIONS,
  },
  {
    key: 'hardness',
    label: 'Hardness',
    hint: 'What scratches it — or what does it scratch?',
    options: HARDNESS_OPTIONS,
  },
  { key: 'magnetic', label: 'Magnet', hint: 'Hold a fridge magnet next to it.', options: MAGNETIC_OPTIONS },
  { key: 'weight', label: 'Weight', hint: 'Compared with an ordinary rock of the same size.', options: WEIGHT_OPTIONS },
  {
    key: 'acid',
    label: 'Acid',
    hint: 'A drop of vinegar (wear eye protection and gloves; ask an adult for anything stronger).',
    options: ACID_OPTIONS,
  },
];

export default function ObserveScreen() {
  const { colors } = useTheme();
  const { observations, setObservations, photos } = useSession();

  const set = (key: keyof Observations, value: string | null) =>
    setObservations({ ...observations, [key]: value });

  const toggle = (key: Field, value: string) =>
    set(key, observations[key] === value ? null : value);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <T muted>
          All optional — pick only what you already know. Skip this and the app will suggest the single
          most useful test after the first result. Tap again to unselect.
        </T>

        {GROUPS.map((g) => (
          <Section key={g.key} label={g.label}>
            <T variant="small" muted>
              {g.hint}
            </T>
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={g.label}>
              {g.options.map((o) => (
                <Chip key={o} label={o} selected={observations[g.key] === o} onPress={() => toggle(g.key, o)} />
              ))}
            </View>
          </Section>
        ))}

        <Section label="Notes">
          <TextInput
            value={observations.memo ?? ''}
            onChangeText={(t) => set('memo', t)}
            placeholder="e.g. found in a river bed, leaves marks on fingers"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={500}
            accessibilityLabel="Notes"
            style={[
              styles.memo,
              { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          />
        </Section>

        <View style={{ gap: Spacing.sm }}>
          <Button
            title={hasAnyObservation(observations) ? 'Identify' : 'Skip and identify'}
            disabled={photos.length === 0}
            onPress={() => router.push('/result')}
          />
          {hasAnyObservation(observations) && (
            <Button
              title="Clear all"
              variant="ghost"
              onPress={() => setObservations(EMPTY_OBSERVATIONS)}
            />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.xl, paddingBottom: Spacing.xxl * 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  memo: {
    minHeight: 96,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: 16,
    textAlignVertical: 'top',
  },
});
