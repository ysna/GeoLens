import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { getMineral } from '@/lib/minerals';
import type { Candidate, IdentifyResult, Observations } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import {
  BulletList,
  Card,
  Disclaimer,
  ProbabilityBar,
  PropertyGrid,
  SafetyBanner,
  Section,
  T,
} from './ui';

const OBS_LABELS: [keyof Observations, string][] = [
  ['streak', '조흔색'],
  ['hardness', '경도'],
  ['magnetic', '자성'],
  ['weight', '무게감'],
  ['acid', '산 반응'],
  ['memo', '메모'],
];

export function ResultView({
  result,
  images,
  observations,
}: {
  result: IdentifyResult;
  images?: string[];
  observations?: Observations;
}) {
  const { colors } = useTheme();
  const obs = observations ? OBS_LABELS.filter(([k]) => observations[k]) : [];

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
              accessibilityLabel={`표본 사진 ${i + 1}`}
            />
          ))}
        </ScrollView>
      )}

      {!!result.summary && (
        <Card>
          <T variant="label">총평</T>
          <T selectable>{result.summary}</T>
          {result.observed.length > 0 && (
            <>
              <T variant="small" muted>
                사진에서 본 특징
              </T>
              <BulletList items={result.observed} />
            </>
          )}
        </Card>
      )}

      {!result.is_mineral ? (
        <Card style={{ borderColor: colors.accent }}>
          <T variant="h2">광물이나 암석이 아닌 것 같아요</T>
          <T muted>아래 방법으로 다시 찍어 보세요.</T>
          <BulletList
            items={
              result.retake_tips.length
                ? result.retake_tips
                : ['밝은 자연광 아래에서 찍기', '표본을 화면 가득 채우기', '크기 비교용 동전을 옆에 두기']
            }
          />
        </Card>
      ) : result.candidates.length === 0 ? (
        <Card>
          <T variant="h2">후보를 찾지 못했어요</T>
          <BulletList items={result.retake_tips.length ? result.retake_tips : ['다른 각도에서 다시 찍어 보세요.']} />
        </Card>
      ) : (
        <View style={{ gap: Spacing.md }}>
          <T variant="label">후보 광물</T>
          {result.candidates.map((c, i) => (
            <CandidateCard key={`${c.id ?? c.name_ko}-${i}`} c={c} rank={i + 1} />
          ))}
          {result.retake_tips.length > 0 && (
            <Section label="더 정확하게 하려면">
              <BulletList items={result.retake_tips} />
            </Section>
          )}
        </View>
      )}

      {obs.length > 0 && observations && (
        <Card>
          <T variant="label">입력한 관찰값</T>
          <PropertyGrid items={obs.map(([k, label]) => ({ label, value: observations[k] ?? '' }))} />
        </Card>
      )}

      <Disclaimer />
    </View>
  );
}

function CandidateCard({ c, rank }: { c: Candidate; rank: number }) {
  const { colors } = useTheme();
  const entry = getMineral(c.id);
  return (
    <Card style={rank === 1 ? { borderColor: colors.accent, borderWidth: 2 } : undefined}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <T variant="small" muted>
            {rank}순위
          </T>
          <T variant="title">{c.name_ko}</T>
          {!!c.name_en && <T muted>{c.name_en}</T>}
        </View>
        <T variant="h2" style={{ color: colors.accent }}>
          {c.probability}%
        </T>
      </View>
      <ProbabilityBar value={c.probability} />

      <PropertyGrid
        items={[
          { label: '화학식', value: c.formula },
          { label: '모스 경도', value: c.mohs },
          { label: '조흔색', value: c.streak },
          { label: '광택', value: c.luster },
          { label: '결정계', value: c.crystal_system },
          { label: '비중', value: c.density },
        ]}
      />

      {!!c.why && (
        <Section label="근거">
          <T selectable>{c.why}</T>
        </Section>
      )}
      {c.confirm_tests.length > 0 && (
        <Section label="확인 시험">
          <BulletList items={c.confirm_tests} />
        </Section>
      )}
      {c.look_alikes.length > 0 && (
        <Section label="헷갈리는 광물">
          <T>{c.look_alikes.join(', ')}</T>
        </Section>
      )}

      {entry && (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${entry.name_ko} 도감 보기`}
          onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: entry.id } })}
          style={({ pressed }) => [
            styles.link,
            { borderColor: colors.accent, opacity: pressed ? 0.7 : 1 },
          ]}>
          <T style={{ color: colors.accent, fontWeight: '700' }}>도감에서 {entry.name_ko} 자세히 보기 →</T>
        </Pressable>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  photo: { width: 120, height: 120, borderRadius: Radius.md, borderWidth: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.md },
  link: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
});
