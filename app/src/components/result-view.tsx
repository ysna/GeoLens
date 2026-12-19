import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Palette, Spacing } from '@/constants/theme';
import type { TopSnapshot } from '@/lib/history-core';
import { AGREEMENT_LABEL, CONFIDENCE_LABEL, updatedAfter } from '@/lib/labels';
import { firstSentence } from '@/lib/formula';
import { setForCandidates } from '@/lib/lookalikes';
import { formatRange, getMineral } from '@/lib/minerals';
import { thinkAboutIt } from '@/lib/questions';
import { dustHazards } from '@/lib/safety';
import { optionLabel } from '@/lib/observations';
import type { Candidate, Confidence, IdentifyResult, Observations, PhotoAgreement, TestAnswer } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import { CompareCard } from './compare-card';
import { ScoreInfo, ScoreInfoText } from './score-info';
import { HazardCard, openSafetyGuide } from './hazard-card';
import { CrystalHero, FactGrid, keyFacts, PhotoHero, TitleBlock } from './mineral-hero';
import {
  BulletList,
  Card,
  Disclaimer,
  Expandable,
  InfoChip,
  LinkRow,
  PropertyGrid,
  ScoreBar,
  SafetyBanner,
  T,
  Tag,
} from './ui';

const OBS_LABELS: [keyof Observations, string][] = [
  ['streak', 'Streak'],
  ['hardness', 'Hardness'],
  ['magnetic', 'Magnet'],
  ['weight', 'Weight'],
  ['acid', 'Vinegar'],
  ['memo', 'Notes'],
];

export function ResultView({
  result,
  images,
  observations,
  tests = [],
  photosOnlyTop,
  nextTest,
  header,
  footer,
}: {
  result: IdentifyResult;
  /** Specimen photos; the first one is shown small in the answer card. */
  images?: string[];
  observations?: Observations;
  tests?: TestAnswer[];
  photosOnlyTop?: TopSnapshot | null;
  /** Rendered right after the answer (the interactive "Next best test" card). */
  nextTest?: ReactNode;
  /** Rendered right after the answer card, before the next test (e.g. locality). */
  header?: ReactNode;
  /** Rendered after the details (e.g. the verdict panel). */
  footer?: ReactNode;
}) {
  const obs = observations ? OBS_LABELS.filter(([k]) => observations[k]) : [];
  const hasCandidates = result.is_mineral && result.candidates.length > 0;
  const top = hasCandidates ? result.candidates[0] : null;
  const dusty = hasCandidates ? dustHazards(result.candidates) : [];
  const set = hasCandidates ? setForCandidates(result.candidates) : undefined;

  return (
    <View style={{ gap: Spacing.md }}>
      <SafetyBanner text={result.safety} onGuide={openSafetyGuide} />

      {top ? (
        <Hero
          result={result}
          photo={images?.[0]}
          testsCount={tests.length}
          photosOnlyTop={photosOnlyTop ?? null}
        />
      ) : !result.is_mineral ? (
        <Card>
          <T variant="h2">Not a rock or mineral?</T>
          <BulletList
            items={
              result.retake_tips.length ? result.retake_tips : ['Bright light', 'Fill the frame', 'Coin for scale']
            }
          />
        </Card>
      ) : (
        <Card>
          <T variant="h2">No likely match</T>
          <BulletList items={result.retake_tips.length ? result.retake_tips : ['Try a different angle.']} />
        </Card>
      )}

      {header}

      {nextTest && dusty.length > 0 && <HazardCard minerals={dusty} />}

      {nextTest}

      {hasCandidates && <CandidateList candidates={result.candidates} />}

      {set && (
        <LinkRow
          title="Tell them apart"
          icon="git-compare-outline"
          summary={set.title}
          onPress={() => router.push({ pathname: '/lookalikes/[id]', params: { id: set.id } })}
        />
      )}

      {(obs.length > 0 || tests.length > 0) && (
        <Card style={{ gap: Spacing.sm }}>
          <T variant="label">Your checks</T>
          <View style={styles.chips}>
            {tests.map((t, i) => (
              <InfoChip key={`t-${t.test}-${i}`} icon="checkmark-circle" label={testName(t.test)} value={optionLabel(t.answer)} />
            ))}
            {observations &&
              obs.map(([k, label]) => (
                <InfoChip key={k} label={label} value={optionLabel(observations[k] ?? '')} />
              ))}
          </View>
        </Card>
      )}

      {top && <Details result={result} top={top} />}

      {footer}

      {top && <ThinkAboutIt id={top.id} />}

      <Disclaimer />
    </View>
  );
}

/** One open question for the top candidate, as a single line. */
function ThinkAboutIt({ id }: { id: string | null | undefined }) {
  const { colors } = useTheme();
  const q = thinkAboutIt(id);
  if (!q) return null;
  return (
    <View style={styles.think} accessibilityLabel={`Think about it: ${q}`}>
      <Ionicons name="bulb-outline" size={18} color={colors.accent} />
      <T variant="small" style={{ flex: 1 }}>
        <T variant="small" style={{ fontWeight: '800', color: colors.accent }}>
          Think about it:{' '}
        </T>
        {q}
      </T>
    </View>
  );
}

function testName(test: string): string {
  const t = test.toLowerCase();
  if (t.includes('acid') || t.includes('vinegar')) return 'Vinegar';
  if (t.includes('magnet')) return 'Magnet';
  if (t.includes('streak')) return 'Streak';
  if (t.includes('hard') || t.includes('scratch')) return 'Hardness';
  if (t.includes('weight') || t.includes('heavy')) return 'Weight';
  return test.charAt(0).toUpperCase() + test.slice(1);
}

export function confidenceColor(c: Confidence, colors: ReturnType<typeof useTheme>['colors']): string {
  return c === 'high' ? colors.confHigh : c === 'medium' ? colors.confMedium : colors.confLow;
}

function agreementIcon(a: PhotoAgreement): keyof typeof Ionicons.glyphMap {
  return a === 'consistent' ? 'images' : a === 'mixed' ? 'git-compare' : 'image';
}

export function ConfidenceTag({ confidence, onHero }: { confidence: Confidence; onHero?: boolean }) {
  const theme = useTheme();
  const colors = onHero ? Palette.light : theme.colors;
  const color = confidenceColor(confidence, colors);
  const icon: keyof typeof Ionicons.glyphMap =
    confidence === 'high' ? 'shield-checkmark' : confidence === 'medium' ? 'thumbs-up' : 'help-circle';
  return (
    <Tag
      label={CONFIDENCE_LABEL[confidence]}
      color={color}
      background={onHero ? '#ffffff' : undefined}
      icon={<Ionicons name={icon} size={16} color={color} />}
      accessibilityLabel={`Confidence: ${CONFIDENCE_LABEL[confidence]}`}
    />
  );
}

/** The answer, first: specimen photo, big name, one line, key facts, confidence tag and candidate score. */
function Hero({
  result,
  photo,
  testsCount,
  photosOnlyTop,
}: {
  result: IdentifyResult;
  photo?: string;
  testsCount: number;
  photosOnlyTop: TopSnapshot | null;
}) {
  const { colors } = useTheme();
  const top = result.candidates[0];
  const entry = getMineral(top.id);
  const agreement = result.photo_agreement;
  const changed = testsCount > 0 && photosOnlyTop && photosOnlyTop.name !== top.name;
  const [scoreInfo, setScoreInfo] = useState(false);
  const tags = (
    <>
      <ConfidenceTag confidence={result.confidence} onHero />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Candidate score ${top.probability} out of 100. What is this score?`}
        accessibilityState={{ expanded: scoreInfo }}
        onPress={() => setScoreInfo((v) => !v)}
        hitSlop={6}
        style={({ pressed }) => [styles.pct, styles.pctRow, { opacity: pressed ? 0.8 : 1 }]}>
        <T style={styles.pctText}>Score {top.probability}</T>
        <Ionicons name="information-circle-outline" size={16} color={Palette.light.accent} />
      </Pressable>
      {agreement === 'mixed' && (
        <Tag
          label={AGREEMENT_LABEL[agreement]}
          color={Palette.light.confMedium}
          background="#ffffff"
          icon={<Ionicons name={agreementIcon(agreement)} size={16} color={Palette.light.confMedium} />}
        />
      )}
    </>
  );
  const line = firstSentence(entry?.description ?? '') || firstSentence(top.why);
  return (
    <View
      style={{ gap: Spacing.md }}
      accessibilityLabel={`Best match ${top.name}, candidate score ${top.probability}, ${CONFIDENCE_LABEL[result.confidence]}`}>
      {photo ? (
        <PhotoHero uri={photo}>{tags}</PhotoHero>
      ) : (
        <CrystalHero formula={top.formula || entry?.formula || ''} color={entry?.colors[0]} label={`${top.name} illustration`} />
      )}
      <TitleBlock name={top.name} line={line} />
      {!photo && <View style={styles.heroTags}>{tags}</View>}
      {scoreInfo && <ScoreInfoText />}
      {testsCount > 0 && (
        <View style={styles.heroNote}>
          <Ionicons name="flask" size={14} color={colors.accent} />
          <T variant="small" style={{ color: colors.accent, fontWeight: '700' }}>
            {updatedAfter(testsCount)}
            {changed ? ` · was ${photosOnlyTop.name}` : ''}
          </T>
        </View>
      )}
      <FactGrid
        facts={keyFacts({
          formula: top.formula || entry?.formula,
          mohs: top.mohs || (entry ? formatRange(entry.mohs_min, entry.mohs_max) : ''),
          crystal_system: top.crystal_system || entry?.crystal_system,
          class: entry?.class,
        })}
      />
    </View>
  );
}

function CandidateList({ candidates }: { candidates: Candidate[] }) {
  return (
    <Card style={{ gap: Spacing.sm }}>
      <View style={styles.listHead}>
        <T variant="label" style={{ flex: 1 }}>
          Candidates
        </T>
        <T variant="small" muted style={{ fontWeight: '700' }}>
          Score /100
        </T>
      </View>
      <ScoreInfo />
      {candidates.map((c, i) => (
        <CandidateRow key={`${c.id ?? c.name}-${i}`} c={c} rank={i + 1} />
      ))}
    </Card>
  );
}

function CandidateRow({ c, rank }: { c: Candidate; rank: number }) {
  const { colors } = useTheme();
  const entry = getMineral(c.id);
  const body = (
    <>
      <View style={styles.candTop}>
        <View style={[styles.rank, { backgroundColor: rank === 1 ? colors.primary : colors.surfaceAlt }]}>
          <T variant="small" style={{ fontWeight: '800', color: rank === 1 ? colors.accentText : colors.text }}>
            {rank}
          </T>
        </View>
        <T style={{ flex: 1, fontWeight: rank === 1 ? '800' : '600' }} numberOfLines={1}>
          {c.name}
        </T>
        <T style={{ fontWeight: '800', color: rank === 1 ? colors.accent : colors.textMuted }}>
          {c.probability}
          <T variant="small" muted>
            /100
          </T>
        </T>
        {entry && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
      </View>
      <ScoreBar value={c.probability} />
    </>
  );
  if (!entry) return <View style={styles.cand}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${c.name}, candidate score ${c.probability} out of 100. Open in the encyclopedia`}
      onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: entry.id } })}
      style={({ pressed }) => [styles.cand, { opacity: pressed ? 0.7 : 1 }]}>
      {body}
    </Pressable>
  );
}

/** Everything beyond the answer, collapsed. */
function Details({ result, top }: { result: IdentifyResult; top: Candidate }) {
  const props = [
    { label: 'Mohs hardness', value: top.mohs },
    { label: 'Streak', value: top.streak },
    { label: 'Luster', value: top.luster },
    { label: 'Crystal system', value: top.crystal_system },
    { label: 'Density (g/cm³)', value: top.density },
    { label: 'Cleavage', value: top.cleavage },
  ];
  const why = [top.why, result.summary].filter(Boolean);
  return (
    <View style={{ gap: Spacing.sm }}>
      {(why.length > 0 || result.observed.length > 0) && (
        <Expandable title="Why" icon="eye-outline">
          {why.map((w, i) => (
            <T key={i} selectable>
              {w}
            </T>
          ))}
          {result.observed.length > 0 && (
            <View style={styles.chips}>
              {result.observed.map((o, i) => (
                <InfoChip key={i} value={o} />
              ))}
            </View>
          )}
          {!!result.agreement_note && (
            <T variant="small" muted selectable>
              {result.agreement_note}
            </T>
          )}
          {result.retake_tips.length > 0 && (
            <T variant="small" muted>
              Tip: {result.retake_tips[0]}
            </T>
          )}
        </Expandable>
      )}
      {props.some((p) => p.value) && (
        <Expandable title="Properties" icon="list-outline" summary={top.mohs ? `H ${top.mohs}` : undefined}>
          <PropertyGrid items={props} />
        </Expandable>
      )}
      {top.look_alikes.length > 0 && (
        <Expandable title="Look-alikes" icon="copy-outline">
          <BulletList items={top.look_alikes} />
        </Expandable>
      )}
      {!!top.formation_environment && (
        <Expandable title="How does it form?" icon="earth-outline">
          <T selectable>{top.formation_environment}</T>
        </Expandable>
      )}
      {result.candidates.length >= 2 && <CompareCard candidates={result.candidates} nextTest={result.next_test} />}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  heroTags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  listHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  pct: { backgroundColor: '#ffffff', borderRadius: 999, paddingHorizontal: Spacing.md, paddingVertical: 4 },
  pctRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pctText: { fontSize: 18, fontWeight: '800', color: Palette.light.accent },
  think: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, paddingHorizontal: Spacing.xs },
  heroNote: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cand: { gap: 6, paddingVertical: 4 },
  candTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 36 },
  rank: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
