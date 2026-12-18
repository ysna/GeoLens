import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BulletList, Card, PropertyGrid, SafetyBanner, Section, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatRange, getMineral, MAGNETIC_LABEL } from '@/lib/minerals';
import { useTheme } from '@/lib/use-theme';

export default function MineralScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const m = getMineral(String(id));

  if (!m) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Encyclopedia' }} />
        <T>This mineral is not in the encyclopedia yet.</T>
      </View>
    );
  }

  const warnings = [
    m.toxic ? 'May be toxic. Do not lick it, avoid breathing its dust, and wash your hands after handling.' : '',
    m.radioactive ? 'Radioactive. Store away from living areas and wash your hands after handling.' : '',
    m.safety_note,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: m.name }} />
      <View>
        {!!m.class && <T variant="label">{m.class}</T>}
        <T variant="title">{m.name}</T>
        {m.aliases.length > 0 && <T muted>Also: {m.aliases.join(', ')}</T>}
      </View>

      <SafetyBanner text={warnings} />

      {!!m.description && <T selectable>{m.description}</T>}

      <Card>
        <PropertyGrid
          items={[
            { label: 'Formula', value: m.formula },
            { label: 'Mohs hardness', value: formatRange(m.mohs_min, m.mohs_max) },
            { label: 'Streak', value: m.streak },
            { label: 'Luster', value: m.luster },
            { label: 'Crystal system', value: m.crystal_system },
            { label: 'Density (g/cm³)', value: formatRange(m.density_min, m.density_max) },
            { label: 'Cleavage', value: m.cleavage },
            { label: 'Magnetism', value: MAGNETIC_LABEL[m.magnetic] },
            { label: 'Acid reaction', value: m.acid_reaction },
            { label: 'Fluorescence', value: m.fluorescence },
            { label: 'Colors', value: m.colors.join(', ') },
          ]}
        />
      </Card>

      {m.tests.length > 0 && (
        <Section label="How to tell it apart">
          <BulletList items={m.tests} />
        </Section>
      )}
      {m.localities.length > 0 && (
        <Section label="Notable localities">
          <BulletList items={m.localities} />
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
});
