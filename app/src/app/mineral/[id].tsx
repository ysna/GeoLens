import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { HazardCard, openSafetyGuide } from '@/components/hazard-card';
import { MineralPhotos } from '@/components/mineral-photos';
import { CrystalHero, FactGrid, keyFacts, TitleBlock } from '@/components/mineral-hero';
import { FoundInUsaRow } from '@/components/near-ui';
import { ReportProblem } from '@/components/report-problem';
import { QuestionsToExplore, RelatedMinerals } from '@/components/related-ui';
import { SourcesRow } from '@/components/sources-row';
import { UsedInRow } from '@/components/uses-ui';
import { BulletList, Expandable, GuideLink, LinkRow, PropertyGrid, T, Tag } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { capitalize, firstSentence } from '@/lib/formula';
import { acidKind } from '@/lib/quiz';
import { setsFor } from '@/lib/lookalikes';
import { photosFor } from '@/lib/photos';
import { ENVIRONMENT_LABEL, formatRange, getMineral, MAGNETIC_LABEL } from '@/lib/minerals';
import { isHazard, NO_DESTRUCTIVE_TESTS } from '@/lib/safety';
import type { CompositionPart, Mineral } from '@/lib/types';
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

  const safety = [
    m.toxic ? 'May be toxic: don’t lick it, avoid its dust, wash your hands.' : '',
    m.radioactive ? 'Radioactive: store away from living areas, wash your hands.' : '',
    m.safety_note,
  ].filter(Boolean);
  const safetyTag = [m.hazard === 'asbestos' && 'Asbestos', m.radioactive && 'Radioactive', m.toxic && 'Toxic'].filter(Boolean).join(' · ') || 'Read first';
  const hazard = isHazard(m);
  const sets = setsFor(m.id);
  const photos = photosFor(m.id);

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: m.name }} />

      {photos.length > 0 ? (
        <MineralPhotos name={m.name} photos={photos} />
      ) : (
        <CrystalHero formula={m.formula} color={m.colors[0]} label={`${m.name} illustration`} />
      )}

      <TitleBlock name={m.name} line={firstSentence(m.description)} />

      {hazard && <HazardCard minerals={[m]} />}

      <FactGrid
        facts={keyFacts({
          formula: m.formula,
          mohs: formatRange(m.mohs_min, m.mohs_max),
          crystal_system: m.crystal_system,
          class: m.class,
        })}
      />

      <View style={{ gap: Spacing.sm }}>
        {safety.length > 0 && (
          <Expandable title="Safety" icon="warning-outline" tone="danger" summary={safetyTag}>
            <BulletList items={safety} />
            <GuideLink onPress={openSafetyGuide} />
          </Expandable>
        )}

        {(m.environments.length > 0 || !!m.formation) && (
          <Expandable title="How does it form?" icon="earth-outline">
            {m.environments.length > 0 && (
              <View style={styles.chips} accessibilityLabel={`Environments: ${m.environments.join(', ')}`}>
                {m.environments.map((e) => (
                  <Tag key={e} label={ENVIRONMENT_LABEL[e] ?? capitalize(e)} color={colors.teal} />
                ))}
              </View>
            )}
            {!!m.formation && <T selectable>{m.formation}</T>}
            {m.localities.length > 0 && (
              <T variant="small" muted selectable>
                Found at: {m.localities.join(' · ')}
              </T>
            )}
          </Expandable>
        )}

        <Expandable title="Test it yourself" icon="flask-outline">
          {hazard ? (
            <T style={{ fontWeight: '800', color: colors.danger }}>{NO_DESTRUCTIVE_TESTS}</T>
          ) : (
            m.tests.length > 0 && <BulletList items={m.tests} />
          )}
          <PropertyGrid items={testProps(m)} />
        </Expandable>

        {(m.composition.length > 0 || !!m.composition_note) && (
          <Expandable
            title="Composition"
            icon="pie-chart-outline"
            summary={m.composition.slice(0, 2).map((p) => `${p.element} ${Math.round(p.wt_pct)}%`).join(' · ')}>
            {m.composition.length > 0 && <CompositionBars parts={m.composition} />}
            {!!m.composition_note && (
              <T variant="small" muted selectable>
                {m.composition_note}
              </T>
            )}
            {m.composition.length > 0 && (
              <T variant="small" muted>
                Weight %, from the ideal formula.
              </T>
            )}
          </Expandable>
        )}

        <RelatedMinerals mineral={m} />

        <QuestionsToExplore mineral={m} />

        <FoundInUsaRow mineral={m} />

        <UsedInRow mineralId={m.id} />

        {sets.map((s) => (
          <LinkRow
            key={s.id}
            title="Look-alikes"
            icon="git-compare-outline"
            summary={s.minerals.filter((x) => x !== m.id).map((x) => getMineral(x)?.name ?? x).join(', ')}
            onPress={() => router.push({ pathname: '/lookalikes/[id]', params: { id: s.id } })}
          />
        ))}

        <LinkRow
          title="Mineral quiz"
          icon="school-outline"
          summary="10 questions"
          onPress={() => router.push({ pathname: '/quiz', params: { mineral: m.id } })}
        />

        <SourcesRow scope="minerals" mineralName={m.name} />
      </View>

      <ReportProblem screen="mineral" mineralId={m.id} mineralName={m.name} />
    </ScrollView>
  );
}

function testProps(m: Mineral) {
  return [
    { label: 'Streak', value: capitalize(m.streak) },
    { label: 'Luster', value: capitalize(m.luster) },
    { label: 'Cleavage', value: short(m.cleavage) },
    { label: 'Density (g/cm³)', value: formatRange(m.density_min, m.density_max) },
    { label: 'Magnet', value: MAGNETIC_LABEL[m.magnetic] },
    { label: 'Acid', value: acidShort(m) },
    { label: 'UV glow', value: short(m.fluorescence) },
  ];
}

/** First clause only, so the grid stays compact. */
function short(v: string): string {
  return capitalize(v.split(/;/)[0].trim());
}

function acidShort(m: Mineral): string {
  const k = acidKind(m);
  if (k === 'fizz') return /vigorous/i.test(m.acid_reaction) ? 'Fizzes strongly' : 'Fizzes';
  if (k === 'none') return 'No reaction';
  return short(m.acid_reaction.replace(/hydrochloric acid/gi, 'acid'));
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
          accessibilityLabel={`${p.element} ${p.wt_pct.toFixed(1)} percent by weight`}>
          <T variant="mono" style={styles.el}>
            {p.element}
          </T>
          <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
            <View style={[styles.fill, { width: `${Math.min(100, p.wt_pct)}%`, backgroundColor: colors.brand }]} />
          </View>
          <T variant="small" style={styles.val}>
            {p.wt_pct.toFixed(1)}%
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
  val: { width: 56, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
