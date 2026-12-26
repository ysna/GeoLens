import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { OBSERVATION_GROUPS, ObservationChips } from '@/components/observation-groups';
import { Button, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { EMPTY_OBSERVATIONS, hasAnyObservation } from '@/lib/observations';
import { useSession } from '@/lib/session';
import type { Observations } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

export default function ObserveScreen() {
  const { colors } = useTheme();
  const { observations, setObservations, photos } = useSession();

  const set = (key: keyof Observations, value: string | null) =>
    setObservations({ ...observations, [key]: value });

  const any = hasAnyObservation(observations);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <T muted>Optional — tap only what you know.</T>

        {OBSERVATION_GROUPS.map((g) => (
          <ObservationChips key={g.key} group={g} value={observations[g.key]} onChange={(v) => set(g.key, v)} />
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
  memo: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    fontSize: 16,
    textAlignVertical: 'top',
  },
});
