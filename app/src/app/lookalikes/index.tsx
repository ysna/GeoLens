import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { LookalikeTiles } from '@/components/lookalike-tiles';
import { T, Tag } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { LOOKALIKE_SETS } from '@/lib/lookalikes';
import { useTheme } from '@/lib/use-theme';

/** Look-alikes: minerals beginners confuse, and how to tell them apart. */
export default function LookalikesScreen() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: 'Look-alikes' }} />
      <FlatList
        data={LOOKALIKE_SETS}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={<T muted>Minerals that fool beginners — and the one test that tells them apart.</T>}
        renderItem={({ item: s }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${s.title}. ${s.lesson}`}
            onPress={() => router.push({ pathname: '/lookalikes/[id]', params: { id: s.id } })}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
            ]}>
            <LookalikeTiles ids={s.minerals} />
            <View style={styles.titleRow}>
              <T variant="h2" style={{ flex: 1 }}>
                {s.title}
              </T>
              {s.polymorph && <Tag label="Polymorph" color={colors.teal} />}
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </View>
            <T variant="small" muted numberOfLines={2}>
              {s.lesson}
            </T>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  card: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 32 },
});
