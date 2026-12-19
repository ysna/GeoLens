import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/lib/use-theme';

import { T } from './ui';

/** What a candidate score is (and is not). Two short lines; shown wherever a score is. */
export const SCORE_INFO = [
  'Scores rank candidates for this photo; they are not probabilities.',
  'GeoLens’s measured accuracy comes from Study mode tests on known specimens.',
] as const;

export function ScoreInfoText() {
  return (
    <View accessibilityLiveRegion="polite">
      {SCORE_INFO.map((l) => (
        <T key={l} variant="small" muted>
          {l}
        </T>
      ))}
    </View>
  );
}

/** Tiny "What is this score?" tap that expands to SCORE_INFO. */
export function ScoreInfo({ align = 'flex-start' }: { align?: 'flex-start' | 'center' }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 2, alignItems: align }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="What is this score?"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        hitSlop={8}
        style={({ pressed }) => [styles.btn, { opacity: pressed ? 0.7 : 1 }]}>
        <Ionicons name={open ? 'information-circle' : 'information-circle-outline'} size={16} color={colors.accent} />
        <T variant="small" style={{ color: colors.accent, fontWeight: '700' }}>
          What is this score?
        </T>
      </Pressable>
      {open && <ScoreInfoText />}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingVertical: Spacing.xs / 2 },
});
