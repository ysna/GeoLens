import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, TapTarget } from '@/constants/theme';
import type { Confidence, NextTest } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import { Card, T } from './ui';

/**
 * The guided "Next best test": one cheap home test that best separates the top candidates.
 * Tapping an answer appends it to the specimen's tests and re-runs identification.
 */
export function NextTestCard({
  next,
  confidence,
  busy,
  pendingAnswer,
  error,
  onAnswer,
}: {
  next: NextTest | null;
  confidence: Confidence;
  busy: boolean;
  pendingAnswer: string | null;
  error: string | null;
  onAnswer: (answer: string) => void;
}) {
  const { colors } = useTheme();

  if (!next) {
    return (
      <Card>
        <View style={styles.titleRow}>
          <Ionicons name="flask-outline" size={20} color={colors.textMuted} />
          <T variant="label" style={{ color: colors.textMuted }}>
            Next best test
          </T>
        </View>
        <T muted>
          {confidence === 'high'
            ? 'Confident enough — no more tests needed. Mark your answer below.'
            : 'No simple home test would separate these candidates further. Mark your answer below, or show the specimen to a local geology club or museum.'}
        </T>
      </Card>
    );
  }

  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.accent }]}
      accessibilityLabel="Next best test">
      <View style={styles.titleRow}>
        <Ionicons name="flask" size={20} color={colors.accent} />
        <T variant="label">Next best test</T>
      </View>
      <T variant="h2" selectable>
        {next.question}
      </T>
      {!!next.how && (
        <View style={[styles.how, { backgroundColor: colors.surfaceAlt }]}>
          <T variant="small" muted>
            How to do it
          </T>
          <T selectable>{next.how}</T>
        </View>
      )}
      <View style={{ gap: Spacing.sm }} accessibilityRole="radiogroup" accessibilityLabel={next.question}>
        {next.options.map((o) => {
          const pending = busy && pendingAnswer === o;
          return (
            <Pressable
              key={o}
              accessibilityRole="button"
              accessibilityLabel={o}
              accessibilityState={{ disabled: busy, busy: pending }}
              disabled={busy}
              onPress={() => onAnswer(o)}
              style={({ pressed }) => [
                styles.option,
                {
                  borderColor: pending ? colors.accent : colors.border,
                  backgroundColor: pending ? `${colors.accent}33` : colors.background,
                  opacity: busy && !pending ? 0.5 : pressed ? 0.8 : 1,
                },
              ]}>
              <T style={{ flex: 1, fontWeight: '600' }}>{o}</T>
              {pending ? (
                <ActivityIndicator color={colors.accent} />
              ) : (
                <Ionicons name="arrow-forward" size={18} color={colors.textMuted} />
              )}
            </Pressable>
          );
        })}
      </View>
      {busy ? (
        <T variant="small" muted accessibilityLiveRegion="polite">
          Re-checking with your answer…
        </T>
      ) : error ? (
        <T variant="small" style={{ color: colors.danger }} accessibilityLiveRegion="polite">
          {error} Tap an answer to try again.
        </T>
      ) : (
        <T variant="small" muted>
          Your answer is added to this specimen and the identification runs again with the same photos.
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, borderWidth: 2, padding: Spacing.lg, gap: Spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  how: { borderRadius: Radius.md, padding: Spacing.md, gap: 2 },
  option: {
    minHeight: TapTarget,
    borderWidth: 1.5,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
});
