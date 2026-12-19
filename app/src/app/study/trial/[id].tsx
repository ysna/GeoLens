import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { confirmAction, Mark } from '@/components/study-ui';
import { Button, Card, PropertyGrid, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { formatDate } from '@/lib/format';
import { AGREEMENT_LABEL, CONFIDENCE_LABEL } from '@/lib/labels';
import { study, useStudy, type TrialTop } from '@/lib/study';
import { isMatch, scoreTrial } from '@/lib/study-stats';
import { useTheme } from '@/lib/use-theme';

/** A finished (or unfinished) trial, with the true mineral revealed and each answer scored. */
export default function TrialScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { data } = useStudy();
  const t = data?.trials.find((x) => x.id === id);
  const s = t ? data?.specimens.find((x) => x.id === t.specimenId) : undefined;

  if (!data) return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  if (!t || !s) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <T>This trial could not be found.</T>
      </View>
    );
  }
  const sc = scoreTrial(t, s);

  const remove = () =>
    confirmAction('Delete trial', 'Delete this trial from the study? This cannot be undone.', 'Delete', () => {
      study.removeTrial(t.id).then(() => router.back()).catch(() => undefined);
    });

  const finishPhotosOnly = () =>
    study
      .updateTrial(t.id, (x) => ({
        ...x,
        finishedAt: Date.now(),
        final: { isMineral: x.photosOnly.isMineral, top: x.photosOnly.top, confidence: x.photosOnly.confidence, tests: [], identifyCalls: 1 },
      }))
      .catch(() => undefined);

  const TopList = ({ top }: { top: TrialTop[] }) => (
    <View style={{ gap: Spacing.xs }}>
      {top.length === 0 && <T muted>No mineral answer</T>}
      {top.map((c, i) => (
        <View key={`${c.name}-${i}`} style={styles.topRow}>
          <T variant="small" muted style={{ width: 22 }}>
            #{i + 1}
          </T>
          <View style={{ flex: 1 }}>
            <Mark ok={isMatch(s, c)} label={c.name} />
          </View>
          <T variant="small" muted>
            Score {c.probability}
          </T>
        </View>
      ))}
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: `Trial · ${s.code}` }} />
      <Card style={{ borderColor: colors.accent, borderWidth: 2 }}>
        <T variant="label">True mineral (revealed)</T>
        <T variant="title">{s.trueName}</T>
        <T variant="small" muted>
          {s.code} · {formatDate(t.createdAt)}
        </T>
        {t.final && (
          <View style={styles.marks}>
            <Mark ok={sc.photoTop1} label="Photos-only top-1" />
            <Mark ok={sc.finalTop1} label="After-tests top-1" />
          </View>
        )}
      </Card>

      {t.thumbnails.length > 0 && (
        <ScrollView horizontal contentContainerStyle={{ gap: Spacing.sm }}>
          {t.thumbnails.map((u, i) => (
            <Image key={i} source={{ uri: u }} style={[styles.photo, { borderColor: colors.border }]} contentFit="cover" />
          ))}
        </ScrollView>
      )}

      <Card>
        <T variant="label">Conditions</T>
        <PropertyGrid
          items={[
            { label: 'Angle', value: t.conditions.angle },
            { label: 'Lighting', value: t.conditions.lighting },
            { label: 'Background', value: t.conditions.background },
            { label: 'Photos', value: String(t.conditions.nPhotos) },
            { label: 'App version', value: t.appVersion },
            { label: 'Run note', value: t.modelNote },
          ]}
        />
      </Card>

      <Card>
        <T variant="label">Photos only</T>
        <T variant="small" muted>
          {CONFIDENCE_LABEL[t.photosOnly.confidence]}
          {t.photosOnly.photoAgreement ? ` · ${AGREEMENT_LABEL[t.photosOnly.photoAgreement]}` : ''}
        </T>
        <TopList top={t.photosOnly.top} />
      </Card>

      {t.final ? (
        <Card>
          <T variant="label">After tests</T>
          <T variant="small" muted>
            {CONFIDENCE_LABEL[t.final.confidence]} · {t.final.tests.length}{' '}
            {t.final.tests.length === 1 ? 'test' : 'tests'} · {t.final.identifyCalls} identify{' '}
            {t.final.identifyCalls === 1 ? 'call' : 'calls'}
          </T>
          <TopList top={t.final.top} />
          {t.final.tests.map((x, i) => (
            <View key={`${x.test}-${i}`}>
              <T variant="small" muted>
                {x.question || x.test}
              </T>
              <T style={{ fontWeight: '700' }}>{x.answer}</T>
            </View>
          ))}
        </Card>
      ) : (
        <Card style={{ borderColor: colors.confMedium }}>
          <T variant="h2">Unfinished</T>
          <T muted>
            This trial was left before “Finish trial”, so it is not in the analysis. You can count it with the
            photos-only answer as the final answer (no tests), or delete it.
          </T>
          <Button title="Finish as photos only" variant="secondary" onPress={finishPhotosOnly} />
        </Card>
      )}

      <Button title="Delete trial" variant="ghost" onPress={remove} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
  photo: { width: 96, height: 96, borderRadius: Radius.md, borderWidth: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  marks: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
});
