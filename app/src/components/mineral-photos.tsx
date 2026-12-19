import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { creditLine, MANY_APPEARANCES, type MineralPhoto } from '@/lib/photos';
import { useTheme } from '@/lib/use-theme';

import { T } from './ui';

const H = 230;

/** Swipeable strip of real photos for a mineral page, each with its credit and license. */
export function MineralPhotos({ name, photos }: { name: string; photos: MineralPhoto[] }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const many = photos.length >= 2;
  return (
    <View style={{ gap: Spacing.xs }} onLayout={onLayout}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => width && setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={styles.strip}>
        {photos.map((p, i) => (
          <View key={p.file} style={{ width: width || 1 }}>
            <Image
              source={p.source}
              style={styles.img}
              contentFit="cover"
              accessibilityLabel={`${name} photo ${i + 1} of ${photos.length}${p.caption ? `: ${p.caption}` : ''}`}
            />
            <View style={styles.meta}>
              {!!p.caption && (
                <T variant="small" style={{ fontWeight: '700' }} numberOfLines={1}>
                  {p.caption}
                </T>
              )}
              <Pressable
                accessibilityRole={p.sourceUrl ? 'link' : 'text'}
                accessibilityLabel={creditLine(p)}
                disabled={!p.sourceUrl}
                onPress={() => p.sourceUrl && Linking.openURL(p.sourceUrl).catch(() => undefined)}
                style={styles.credit}>
                <T variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
                  {creditLine(p)}
                </T>
                {!!p.sourceUrl && <Ionicons name="open-outline" size={12} color={colors.textMuted} />}
              </Pressable>
            </View>
          </View>
        ))}
      </ScrollView>
      {many && (
        <View style={styles.foot}>
          <T variant="small" style={{ flex: 1, fontWeight: '700', color: colors.accent }}>
            {MANY_APPEARANCES}
          </T>
          <View style={styles.dots}>
            {photos.map((p, i) => (
              <View
                key={p.file}
                style={[styles.dot, { backgroundColor: i === page ? colors.brand : colors.border, width: i === page ? 16 : 7 }]}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { borderRadius: Radius.lg + 4 },
  img: { width: '100%', height: H, borderRadius: Radius.lg + 4 },
  meta: { paddingTop: Spacing.xs, paddingHorizontal: 2, gap: 0 },
  credit: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { height: 7, borderRadius: 4 },
});
