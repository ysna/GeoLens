import { Stack } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SourcesRow } from '@/components/sources-row';
import { DiscussCard, MineralChips } from '@/components/uses-ui';
import { Expandable, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { USES_SOURCES_INTRO } from '@/lib/sources';
import { CRITICAL } from '@/lib/uses';
import { useTheme } from '@/lib/use-theme';

/** Critical minerals & rare earths: collapsible cards and discussion questions. */
export default function CriticalScreen() {
  const { colors } = useTheme();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Critical minerals' }} />

      <View style={{ gap: Spacing.xs }}>
        <T variant="title">{CRITICAL.title}</T>
        <T muted>{CRITICAL.hook}</T>
      </View>

      <View style={{ gap: Spacing.sm }}>
        {CRITICAL.cards.map((c, i) => (
          <Expandable key={c.id} title={c.title} icon={c.icon} initiallyOpen={i === 0}>
            {!!c.summary && (
              <T variant="label" style={{ color: colors.teal }}>
                {c.summary}
              </T>
            )}
            {c.body.map((p, j) => (
              <T key={j} selectable>
                {p}
              </T>
            ))}
            {c.minerals.length > 0 && (
              <View style={{ gap: Spacing.xs }}>
                <T variant="small" muted style={{ fontWeight: '700' }}>
                  In the encyclopedia
                </T>
                <MineralChips ids={c.minerals} />
              </View>
            )}
          </Expandable>
        ))}
      </View>

      <DiscussCard questions={CRITICAL.questions} />

      <SourcesRow scope="uses" intro={USES_SOURCES_INTRO} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
});
