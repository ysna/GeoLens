import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Radius, Spacing, TapTarget } from '@/constants/theme';
import type { TopSnapshot } from '@/lib/history-core';
import { AGREEMENT_LABEL, CONFIDENCE_LABEL, updatedAfter } from '@/lib/labels';
import { getMineral } from '@/lib/minerals';
import type { Candidate, Confidence, IdentifyResult, Observations, PhotoAgreement, TestAnswer } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import { CompareCard } from './compare-card';
import {
  BulletList,
  Card,
  Disclaimer,
  ProbabilityBar,
  PropertyGrid,
  SafetyBanner,
  Section,
  T,
  Tag,
} from './ui';

const OBS_LABELS: [keyof Observations, string][] = [
  ['streak', 'Streak'],
  ['hardness', 'Hardness'],
  ['magnetic', 'Magnet'],
  ['weight', 'Weight'],
  ['acid', 'Acid'],
  ['memo', 'Notes'],
];

export function ResultView({
  result,
  images,
  observations,
  tests = [],
  photosOnlyTop,
  nextTest,
  footer,
}: {
  result: IdentifyResult;
  images?: string[];
  observations?: Observations;
  tests?: TestAnswer[];
  photosOnlyTop?: TopSnapshot | null;
  /** Rendered right after the candidates (the interactive "Next best test" card). */
  nextTest?: ReactNode;
  /** Rendered after the details (e.g. the verdict panel). */
  footer?: ReactNode;
}) {
  const { colors } = useTheme();
  const obs = observations ? OBS_LABELS.filter(([k]) => observations[k]) : [];
  const hasCandidates = result.is_mineral && result.candidates.length > 0;

  return (
    <View style={{ gap: Spacing.lg }}>
      <SafetyBanner text={result.safety} />

      {images && images.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm }}>
          {images.map((uri, i) => (
            <Image
              key={i}
              source={{ uri }}
              style={[styles.photo, { borderColor: colors.border }]}
              contentFit="cover"
              accessibilityLabel={`Specimen photo ${i + 1}`}
            />
          ))}
        </ScrollView>
      )}

      {hasCandidates && (
        <VerdictRow result={result} testsCount={tests.length} photosOnlyTop={photosOnlyTop ?? null} />
      )}

      {!!result.summary && (
        <Card>
          <T variant="label">Summary</T>
          <T selectable>{result.summary}</T>
          {result.observed.length > 0 && (
            <>
              <T variant="small" muted>
                Seen in the photos
              </T>
              <BulletList items={result.observed} />
            </>
          )}
        </Card>
      )}

      {!result.is_mineral ? (
        <Card style={{ borderColor: colors.accent }}>
          <T variant="h2">This doesn&apos;t look like a rock or mineral</T>
          <T muted>Try another photo:</T>
          <BulletList
            items={
              result.retake_tips.length
                ? result.retake_tips
                : [
                    'Use bright, natural light',
                    'Fill the frame with the specimen',
                    'Put a coin next to it for scale',
                  ]
            }
          />
        </Card>
      ) : result.candidates.length === 0 ? (
        <Card>
          <T variant="h2">No likely match</T>
          <BulletList
            items={result.retake_tips.length ? result.retake_tips : ['Try again from a different angle.']}
          />
        </Card>
      ) : (
        <View style={{ gap: Spacing.md }}>
          <T variant="label">Candidates</T>
          {result.candidates.map((c, i) => (
            <CandidateCard key={`${c.id ?? c.name}-${i}`} c={c} rank={i + 1} />
          ))}
          {result.candidates.length >= 2 && (
            <CompareCard candidates={result.candidates} nextTest={result.next_test} />
          )}
        </View>
      )}

      {nextTest}

      {tests.length > 0 && (
        <Card>
          <T variant="label">Tests you did</T>
          {tests.map((t, i) => (
            <View key={`${t.test}-${i}`} style={styles.testRow}>
              <Ionicons name="checkmark-circle" size={20} color={colors.confHigh} />
              <View style={{ flex: 1 }}>
                <T variant="small" muted>
                  {t.question}
                </T>
                <T style={{ fontWeight: '700' }}>{t.answer}</T>
              </View>
            </View>
          ))}
        </Card>
      )}

      {result.is_mineral && result.retake_tips.length > 0 && result.candidates.length > 0 && (
        <Section label="For a better photo">
          <BulletList items={result.retake_tips} />
        </Section>
      )}

      {obs.length > 0 && observations && (
        <Card>
          <T variant="label">Your observations</T>
          <PropertyGrid items={obs.map(([k, label]) => ({ label, value: observations[k] ?? '' }))} />
        </Card>
      )}

      {footer}

      <Disclaimer />
    </View>
  );
}

export function confidenceColor(c: Confidence, colors: ReturnType<typeof useTheme>['colors']): string {
  return c === 'high' ? colors.confHigh : c === 'medium' ? colors.confMedium : colors.confLow;
}

function agreementIcon(a: PhotoAgreement): keyof typeof Ionicons.glyphMap {
  return a === 'consistent' ? 'images' : a === 'mixed' ? 'git-compare' : 'image';
}

export function ConfidenceTag({ confidence }: { confidence: Confidence }) {
  const { colors } = useTheme();
  const color = confidenceColor(confidence, colors);
  const icon: keyof typeof Ionicons.glyphMap =
    confidence === 'high' ? 'shield-checkmark' : confidence === 'medium' ? 'thumbs-up' : 'help-circle';
  return (
    <Tag
      label={CONFIDENCE_LABEL[confidence]}
      color={color}
      icon={<Ionicons name={icon} size={16} color={color} />}
      accessibilityLabel={`Confidence: ${CONFIDENCE_LABEL[confidence]}`}
    />
  );
}

function VerdictRow({
  result,
  testsCount,
  photosOnlyTop,
}: {
  result: IdentifyResult;
  testsCount: number;
  photosOnlyTop: TopSnapshot | null;
}) {
  const { colors } = useTheme();
  const top = result.candidates[0];
  const agreement = result.photo_agreement;
  return (
    <Card style={{ borderColor: confidenceColor(result.confidence, colors), borderWidth: 2 }}>
      <T variant="label">Verdict</T>
      <T variant="title" selectable>
        {top.name}
      </T>
      <View style={styles.tagRow}>
        <ConfidenceTag confidence={result.confidence} />
        {agreement && (
          <Tag
            label={AGREEMENT_LABEL[agreement]}
            color={agreement === 'mixed' ? colors.confMedium : colors.textMuted}
            icon={
              <Ionicons
                name={agreementIcon(agreement)}
                size={16}
                color={agreement === 'mixed' ? colors.confMedium : colors.textMuted}
              />
            }
          />
        )}
      </View>
      {!!result.agreement_note && (
        <T variant="small" muted selectable>
          {result.agreement_note}
        </T>
      )}
      {testsCount > 0 && (
        <View style={[styles.updated, { borderColor: colors.border }]}>
          <View style={styles.updatedLine}>
            <Ionicons name="flask" size={14} color={colors.accent} />
            <T variant="small" style={{ color: colors.accent, fontWeight: '700' }}>
              {updatedAfter(testsCount)}
            </T>
          </View>
          {photosOnlyTop && (
            <T variant="small" muted>
              Photos only: {photosOnlyTop.name} ({photosOnlyTop.probability}%)
            </T>
          )}
        </View>
      )}
    </Card>
  );
}

function CandidateCard({ c, rank }: { c: Candidate; rank: number }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(rank === 1);
  const entry = getMineral(c.id);
  return (
    <Card style={rank === 1 ? { borderColor: colors.accent, borderWidth: 2 } : undefined}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`#${rank} ${c.name}, ${c.probability} percent. ${open ? 'Hide' : 'Show'} details`}
        onPress={() => setOpen((v) => !v)}
        style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <T variant="small" muted>
            #{rank}
            {c.formula ? ` · ${c.formula}` : ''}
          </T>
          <T variant={rank === 1 ? 'title' : 'h2'}>{c.name}</T>
        </View>
        <T variant="h2" style={{ color: colors.accent }}>
          {c.probability}%
        </T>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
      </Pressable>
      <ProbabilityBar value={c.probability} />

      {open && (
        <>
          <PropertyGrid
            items={[
              { label: 'Mohs hardness', value: c.mohs },
              { label: 'Streak', value: c.streak },
              { label: 'Luster', value: c.luster },
              { label: 'Crystal system', value: c.crystal_system },
              { label: 'Density (g/cm³)', value: c.density },
              { label: 'Cleavage', value: c.cleavage },
            ]}
          />
          {!!c.formation_environment && (
            <Section label="How it forms">
              <T selectable>{c.formation_environment}</T>
            </Section>
          )}
          {!!c.why && (
            <Section label="Why">
              <T selectable>{c.why}</T>
            </Section>
          )}
          {c.look_alikes.length > 0 && (
            <Section label="Look-alikes">
              <BulletList items={c.look_alikes} />
            </Section>
          )}
          {entry && (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Open ${entry.name} in the encyclopedia`}
              onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: entry.id } })}
              style={({ pressed }) => [styles.link, { borderColor: colors.accent, opacity: pressed ? 0.7 : 1 }]}>
              <T style={{ color: colors.accent, fontWeight: '700' }}>{entry.name} in the encyclopedia →</T>
            </Pressable>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  photo: { width: 120, height: 120, borderRadius: Radius.md, borderWidth: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TapTarget },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  updated: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.sm, gap: 2 },
  updatedLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  testRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  link: {
    minHeight: TapTarget,
    borderWidth: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
});
