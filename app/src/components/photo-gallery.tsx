import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/lib/use-theme';

import { PHOTO_H } from './mineral-hero';

/** Large swipeable specimen photos, each shown whole, with page dots. */
export function PhotoGallery({ uris }: { uris: string[] }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 700) - Spacing.lg * 2;
  const h = Math.min(w, PHOTO_H);
  const [page, setPage] = useState(0);
  if (!uris.length) return null;
  return (
    <View style={{ gap: Spacing.sm }}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={[styles.frame, { width: w, height: h, backgroundColor: colors.surfaceAlt }]}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / w))}
        onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / w))}
        scrollEventThrottle={64}>
        {uris.map((uri, i) => (
          <Image
            key={i}
            source={{ uri }}
            style={{ width: w, height: h }}
            contentFit="contain"
            accessibilityLabel={`Specimen photo ${i + 1} of ${uris.length}`}
          />
        ))}
      </ScrollView>
      {uris.length > 1 && (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
          {uris.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, { backgroundColor: i === page ? colors.brand : colors.border, width: i === page ? 18 : 8 }]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: Radius.lg, alignSelf: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
});
