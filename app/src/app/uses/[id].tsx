import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SourcesRow } from '@/components/sources-row';
import { DiscussCard, MineralChips, UseIconTile } from '@/components/uses-ui';
import { LinkRow, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { USES_SOURCES_INTRO } from '@/lib/sources';
import { CRITICAL, getTheme } from '@/lib/uses';
import { useTheme } from '@/lib/use-theme';

/** One everyday theme: material → what it does → source minerals. */
export default function UseThemeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const theme = getTheme(String(id));

  if (!theme) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Everyday minerals' }} />
        <T>This topic isn&apos;t available.</T>
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: theme.short }} />

      <View style={styles.head}>
        <UseIconTile icon={theme.icon} size={56} />
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="title">{theme.title}</T>
          <T muted>{theme.hook}</T>
        </View>
      </View>

      <View style={{ gap: Spacing.sm }}>
        {theme.items.map((it) => (
          <View
            key={it.material}
            style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
            accessibilityLabel={`${it.material}: ${it.does}`}>
            <T style={{ fontWeight: '800', fontSize: 17 }}>{it.material}</T>
            <View style={styles.line}>
              <Ionicons name="arrow-forward" size={16} color={colors.brand} style={{ marginTop: 4 }} />
              <T style={{ flex: 1 }}>{it.does}</T>
            </View>
            <View style={styles.from}>
              <T variant="small" muted style={{ fontWeight: '700' }}>
                From
              </T>
              <View style={{ flex: 1 }}>
                <MineralChips ids={it.minerals} />
              </View>
            </View>
            {!!it.other && (
              <T variant="small" muted>
                Also: {it.other}
              </T>
            )}
            {!!it.note && (
              <T variant="small" muted selectable>
                {it.note}
              </T>
            )}
          </View>
        ))}
      </View>

      {theme.critical && (
        <LinkRow
          title={CRITICAL.title}
          icon="magnet-outline"
          onPress={() => router.push('/uses/critical')}
        />
      )}

      <DiscussCard questions={theme.questions} />

      <SourcesRow scope="uses" intro={USES_SOURCES_INTRO} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  row: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.xs },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  from: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xs },
});
