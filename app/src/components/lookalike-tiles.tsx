import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { getMineral } from '@/lib/minerals';

import { CrystalHero } from './mineral-hero';
import { T } from './ui';

/** Illustrated hero tiles side by side, one per mineral of a look-alike set. */
export function LookalikeTiles({ ids, linked }: { ids: string[]; linked?: boolean }) {
  return (
    <View style={styles.row}>
      {ids.map((id) => {
        const m = getMineral(id);
        if (!m) return null;
        const tile = (
          <>
            <CrystalHero compact formula={m.formula} color={m.colors[0]} label={`${m.name} illustration`} />
            <T style={styles.name} numberOfLines={1}>
              {m.name}
            </T>
          </>
        );
        return linked ? (
          <Pressable
            key={id}
            accessibilityRole="link"
            accessibilityLabel={`${m.name}. Open in the encyclopedia`}
            onPress={() => router.push({ pathname: '/mineral/[id]', params: { id } })}
            style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.75 : 1 }]}>
            {tile}
          </Pressable>
        ) : (
          <View key={id} style={styles.tile}>
            {tile}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.sm },
  tile: { flex: 1, gap: 6 },
  name: { fontWeight: '800', textAlign: 'center' },
});
