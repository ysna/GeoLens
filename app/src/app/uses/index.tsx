import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { SourcesRow } from '@/components/sources-row';
import { UseIconTile } from '@/components/uses-ui';
import { T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { USES_SOURCES_INTRO } from '@/lib/sources';
import { CRITICAL, USE_THEMES } from '@/lib/uses';
import { useTheme } from '@/lib/use-theme';

/** Everyday minerals hub: theme cards, with the critical-minerals topic on top. */
export default function UsesHubScreen() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: 'Everyday minerals' }} />
      <FlatList
        data={USE_THEMES}
        keyExtractor={(t) => t.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={{ gap: Spacing.md }}>
            <T muted>Where the things around you come from.</T>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${CRITICAL.title}. ${CRITICAL.hook}`}
              onPress={() => router.push('/uses/critical')}
              style={({ pressed }) => [
                styles.card,
                styles.featured,
                { backgroundColor: colors.brandSoft, borderColor: colors.brand, opacity: pressed ? 0.85 : 1 },
              ]}>
              <View style={[styles.featIcon, { backgroundColor: colors.surface }]}>
                <Ionicons name="magnet-outline" size={24} color={colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="label" style={{ color: colors.accent }}>
                  Topic
                </T>
                <T variant="h2">{CRITICAL.title}</T>
                <T variant="small" muted numberOfLines={2}>
                  {CRITICAL.hook}
                </T>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
        }
        ListFooterComponent={<SourcesRow scope="uses" intro={USES_SOURCES_INTRO} />}
        renderItem={({ item: t }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t.title}. ${t.hook}`}
            onPress={() => router.push({ pathname: '/uses/[id]', params: { id: t.id } })}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
            ]}>
            <UseIconTile icon={t.icon} />
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="h2">{t.title}</T>
              <T variant="small" muted numberOfLines={2}>
                {t.hook}
              </T>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    minHeight: 72,
  },
  featured: { borderWidth: 2 },
  featIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
