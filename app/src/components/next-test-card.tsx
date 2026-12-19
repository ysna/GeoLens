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
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.md }}>
        <Ionicons
          name={confidence === 'high' ? 'checkmark-circle' : 'flask-outline'}
          size={22}
          color={confidence === 'high' ? colors.confHigh : colors.textMuted}
        />
        <T style={{ flex: 1 }}>
          {confidence === 'high' ? 'No more tests needed.' : 'No easy home test left — ask a geology club.'}
        </T>
      </Card>
    );
  }

  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.brand }]}
      accessibilityLabel="Next best test">
      <View style={styles.titleRow}>
        <View style={[styles.badge, { backgroundColor: colors.brand }]}>
          <Ionicons name="flask" size={16} color="#22304a" />
        </View>
        <T variant="label">Next best test</T>
      </View>
      <T variant="h2" selectable>
        {next.question}
      </T>
      {!!next.how && (
        <T variant="small" muted selectable>
          {next.how}
        </T>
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
                  borderColor: pending ? colors.brand : colors.border,
                  backgroundColor: pending ? colors.brandSoft : colors.background,
                  opacity: busy && !pending ? 0.5 : pressed ? 0.8 : 1,
                },
              ]}>
              <T style={{ flex: 1, fontWeight: '700' }}>{o}</T>
              {pending ? (
                <ActivityIndicator color={colors.accent} />
              ) : (
                <Ionicons name="arrow-forward" size={18} color={colors.accent} />
              )}
            </Pressable>
          );
        })}
      </View>
      {busy ? (
        <T variant="small" muted accessibilityLiveRegion="polite">
          Checking…
        </T>
      ) : error ? (
        <T variant="small" style={{ color: colors.danger }} accessibilityLiveRegion="polite">
          {error} Tap an answer to try again.
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, borderWidth: 2, padding: Spacing.lg, gap: Spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  badge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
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
