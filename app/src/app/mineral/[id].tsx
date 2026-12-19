import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BulletList, Card, PropertyGrid, SafetyBanner, Section, T, Tag } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { ENVIRONMENT_LABEL, formatRange, getMineral, MAGNETIC_LABEL } from '@/lib/minerals';
import type { CompositionPart } from '@/lib/types';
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

      {(m.environments.length > 0 || !!m.formation) && (
        <Section label="How it forms">
          {m.environments.length > 0 && (
            <View style={styles.chips} accessibilityLabel={`Environments: ${m.environments.join(', ')}`}>
              {m.environments.map((e) => (
                <Tag key={e} label={ENVIRONMENT_LABEL[e] ?? e} color={colors.textMuted} />
              ))}
            </View>
          )}
          {!!m.formation && <T selectable>{m.formation}</T>}
        </Section>
      )}

      {(m.composition.length > 0 || !!m.composition_note) && (
        <Section label="Composition (wt%)">
          <Card>
            {m.composition.length > 0 && <CompositionBars parts={m.composition} />}
            {!!m.composition_note && (
              <T variant="small" muted selectable>
                {m.composition_note}
              </T>
            )}
            {m.composition.length > 0 && (
              <T variant="small" muted>
                Calculated from the ideal formula; real specimens vary.
              </T>
            )}
          </Card>
        </Section>
      )}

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

function CompositionBars({ parts }: { parts: CompositionPart[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: Spacing.sm }}>
      {parts.map((p) => (
        <View
          key={p.element}
          style={styles.barRow}
          accessible
          accessibilityLabel={`${p.element} ${p.wt_pct.toFixed(2)} percent by weight`}>
          <T variant="mono" style={styles.el}>
            {p.element}
          </T>
          <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
            <View style={[styles.fill, { width: `${Math.min(100, p.wt_pct)}%`, backgroundColor: colors.accent }]} />
          </View>
          <T variant="small" style={styles.val}>
            {p.wt_pct.toFixed(2)}%
          </T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  el: { width: 34 },
  track: { flex: 1, height: 12, borderRadius: Radius.sm, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.sm },
  val: { width: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
