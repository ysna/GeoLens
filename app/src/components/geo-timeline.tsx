/**
 * "How old are the rocks beneath your feet?" — a small era bar (pure RN views) with the unit's age marked.
 */
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { ageSpan, ERAS } from '@/lib/geo-time';
import { useTheme } from '@/lib/use-theme';

import { T } from './ui';

const ERA_COLORS = ['#c9a0dc', '#8fbf9f', '#7fb8d9', '#f2c76b']; // decorative fills; labels sit below in text colour

export function GeoTimeline({ bAge, tAge, label }: { bAge: number | null; tAge: number | null; label: string }) {
  const { colors } = useTheme();
  const span = ageSpan(bAge, tAge);
  if (!span) return null;
  const [l, r] = span;
  return (
    <View style={{ gap: Spacing.xs }} accessible accessibilityLabel={`Geologic time line. These rocks: ${label}.`}>
      <T variant="label">How old are the rocks beneath your feet?</T>
      <View style={styles.track}>
        {ERAS.map((e, i) => (
          <View key={e.id} style={{ flex: e.w, backgroundColor: ERA_COLORS[i], opacity: 0.55 }} />
        ))}
        <View
          style={[
            styles.marker,
            { left: `${l * 100}%`, width: `${(r - l) * 100}%`, backgroundColor: colors.accent, borderColor: colors.surface },
          ]}
        />
      </View>
      <View style={styles.labels}>
        {ERAS.map((e) => (
          <T key={e.id} variant="small" muted style={{ flex: e.w, fontSize: 11 }} numberOfLines={1}>
            {e.name}
          </T>
        ))}
      </View>
      <View style={styles.ends}>
        <T variant="small" muted style={{ fontSize: 11 }}>
          4.6 billion yrs ago
        </T>
        <T variant="small" muted style={{ fontSize: 11 }}>
          Today
        </T>
      </View>
      <T variant="small" muted style={{ fontSize: 11 }}>
        Eras not to scale — the Precambrian is ~88% of Earth's history.
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', height: 18, borderRadius: 6, overflow: 'hidden' },
  marker: { position: 'absolute', top: 0, bottom: 0, borderWidth: 2, borderRadius: 4 },
  labels: { flexDirection: 'row' },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
