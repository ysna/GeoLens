import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing, TapTarget } from '@/constants/theme';
import { history, type HistoryRecord } from '@/lib/history';
import { photoHint } from '@/lib/photo-hint';
import { HINT_LIMITS, hintUnsure, type PhotoHint } from '@/lib/photo-hint-core';
import { HAZARD_LABEL } from '@/lib/safety';
import type { Mineral } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import { BulletList, Button, Card, T } from './ui';

/**
 * Offline photo hint for a waiting specimen. The limits come first: they are on the card before the
 * first tap and stay next to the answer.
 */
export function PhotoHintCard({
  record,
  hint,
  minerals,
  disabled,
  onChange,
}: {
  record: HistoryRecord;
  hint: PhotoHint | null;
  /** The hint after the user's answers have ruled minerals out. */
  minerals: Mineral[];
  disabled: boolean;
  onChange: (r: HistoryRecord) => void;
}) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setFailed(null);
    try {
      const found = await photoHint(record);
      const saved = await history.update(record.id, (r) => (r.pending ? { ...r, pending: { ...r.pending, hint: found } } : r));
      if (saved) onChange(saved);
    } catch (e) {
      console.warn('Photo hint failed', e);
      setFailed(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const intro = !minerals.length
    ? 'Your tests rule out everything the photo looked like. Trust the tests.'
    : hint && hintUnsure(hint)
      ? 'Nothing stood out in this photo, so these are weak guesses. It may be something the model does not know:'
      : 'Looks most like these, leaving out what your tests rule out. Check with a test:';

  return (
    <Card style={{ gap: Spacing.sm }}>
      <View style={styles.head}>
        <Ionicons name="phone-portrait-outline" size={22} color={colors.accent} />
        <T variant="h2" style={{ flex: 1 }}>
          Offline photo hint
        </T>
      </View>
      {hint ? (
        <>
          <T muted accessibilityLiveRegion="polite">
            {intro}
          </T>
          {minerals.map((m, i) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={`Guess ${i + 1}: ${m.name}${m.hazard !== 'none' ? `, ${HAZARD_LABEL[m.hazard]}` : ''}`}
              onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: m.id } })}
              style={({ pressed }) => [styles.row, { borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
              <T muted style={{ width: 22 }}>
                {i + 1}
              </T>
              <T style={{ flex: 1, fontWeight: '700' }}>{m.name}</T>
              {m.hazard !== 'none' && (
                <T variant="small" style={{ color: colors.danger, fontWeight: '700' }}>
                  {HAZARD_LABEL[m.hazard]}
                </T>
              )}
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
          <T variant="small" muted>
            {HINT_LIMITS[0]} {HINT_LIMITS[3]}
          </T>
        </>
      ) : (
        <>
          <T>A small model on your phone can guess from the photo. Before you use it:</T>
          <BulletList items={[...HINT_LIMITS]} />
          <Button title="Show the hint anyway" variant="secondary" loading={busy} disabled={disabled} onPress={run} />
          {failed && (
            <View style={{ gap: Spacing.xs }} accessibilityLiveRegion="polite">
              <T style={{ color: colors.danger }}>The hint didn&apos;t work on this photo. Your tests below still do.</T>
              <T variant="small" muted selectable>
                {failed.slice(0, 300)}
              </T>
            </View>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TapTarget,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
