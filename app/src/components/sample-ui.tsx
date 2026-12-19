import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import {
  SAMPLE_LABEL,
  SAMPLE_PHOTO_CREDITS,
  SAMPLE_PHOTO_MODULES,
  SAMPLE_PHOTOS_ARE_ILLUSTRATIONS,
  sampleCreditLine,
} from '@/lib/sample';
import { useTheme } from '@/lib/use-theme';

import { T, Tag } from './ui';

/** Small "Sample" tag for demo results and notebook entries. */
export function SampleBadge() {
  const { colors } = useTheme();
  return (
    <Tag
      label="Sample"
      color={colors.accent}
      icon={<Ionicons name="flask-outline" size={14} color={colors.accent} />}
      accessibilityLabel="Sample specimen (demo)"
    />
  );
}

/** Identify tab: start the offline demo. */
export function TrySampleCard({ onPress, busy }: { onPress: () => void; busy?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Try a sample specimen. No mineral or camera needed."
      accessibilityState={{ busy: !!busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.brandSoft, borderColor: colors.border, opacity: pressed || busy ? 0.8 : 1 },
      ]}>
      <View>
        <Image source={SAMPLE_PHOTO_MODULES[0]} style={styles.thumb} contentFit="cover" accessible={false} />
        {SAMPLE_PHOTOS_ARE_ILLUSTRATIONS && (
          <T variant="small" muted style={styles.caption}>
            Illustration
          </T>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontWeight: '800' }}>Try a sample specimen</T>
        <T variant="small" muted>
          No mineral or camera needed.
        </T>
        {!SAMPLE_PHOTOS_ARE_ILLUSTRATIONS && SAMPLE_PHOTO_CREDITS[0] && (
          <T variant="small" muted style={styles.caption}>
            {sampleCreditLine(SAMPLE_PHOTO_CREDITS[0])}
          </T>
        )}
      </View>
      <Ionicons name="chevron-forward" size={22} color={colors.accent} />
    </Pressable>
  );
}

/** One line at the top of a sample result that says what to do next. */
export function SampleBanner({ testsDone, hasVerdict }: { testsDone: number; hasVerdict: boolean }) {
  const { colors } = useTheme();
  const text = hasVerdict
    ? 'Done! Now write up your investigation.'
    : testsDone === 0
      ? 'A photo suggests. Do the test below to check.'
      : `The specimen label says: ${SAMPLE_LABEL.name}. Mark your answer below.`;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: colors.brandSoft, borderColor: colors.border }]}>
      <View style={styles.bannerHead}>
        <SampleBadge />
        <T variant="small" muted>
          {SAMPLE_PHOTOS_ARE_ILLUSTRATIONS ? 'Offline demo · photos are illustrations' : 'Offline demo'}
        </T>
      </View>
      <T style={{ fontWeight: '700' }}>{text}</T>
      {!SAMPLE_PHOTOS_ARE_ILLUSTRATIONS &&
        SAMPLE_PHOTO_CREDITS.map((c, i) => (
          <Pressable
            key={c.sourceUrl}
            accessibilityRole="link"
            accessibilityLabel={`Sample photo ${i + 1}: ${sampleCreditLine(c)}`}
            onPress={() => Linking.openURL(c.sourceUrl).catch(() => undefined)}>
            <T variant="small" muted style={styles.caption}>
              {SAMPLE_PHOTO_CREDITS.length > 1 ? `${i + 1}. ` : ''}
              {sampleCreditLine(c)}
            </T>
          </Pressable>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  thumb: { width: 56, height: 56, borderRadius: Radius.sm },
  caption: { fontSize: 11, lineHeight: 14 },
  banner: { borderRadius: Radius.lg, borderWidth: 1, padding: Spacing.md, gap: Spacing.sm },
  bannerHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
});
