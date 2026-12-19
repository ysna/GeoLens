import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Mark } from '@/components/study-ui';
import { Button, Card, Section, T } from '@/components/ui';
import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { formatDate } from '@/lib/format';
import { study, useStudy, type StudySpecimen, type Trial } from '@/lib/study';
import { scoreTrial } from '@/lib/study-stats';
import { useSettings } from '@/lib/use-settings';
import { useTheme } from '@/lib/use-theme';

export default function StudyScreen() {
  const { colors } = useTheme();
  const [settings] = useSettings();
  const { data, error } = useStudy();
  const [note, setNote] = useState('');
  const [showAllTrials, setShowAllTrials] = useState(false);

  useEffect(() => {
    if (data) setNote(data.modelNote);
  }, [data?.modelNote]); // eslint-disable-line react-hooks/exhaustive-deps

  const specs = useMemo(() => new Map((data?.specimens ?? []).map((s) => [s.id, s])), [data]);
  const trials = useMemo(
    () => [...(data?.trials ?? [])].sort((a, b) => b.createdAt - a.createdAt),
    [data]
  );
  const specimens = useMemo(
    () => [...(data?.specimens ?? [])].sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true })),
    [data]
  );

  if (settings && !settings.studyMode) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.background }]}>
        <Ionicons name="flask-outline" size={48} color={colors.textMuted} />
        <T variant="h2">Study mode is off</T>
        <T muted style={{ textAlign: 'center' }}>Turn on “Study mode (validation)” in Settings.</T>
        <Button title="Open Settings" variant="secondary" onPress={() => router.navigate('/settings')} />
      </View>
    );
  }

  const finished = trials.filter((t) => t.final).length;
  const unfinished = trials.length - finished;
  const trialCount = (id: string) => trials.filter((t) => t.specimenId === id).length;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled">
      {error && (
        <Card style={{ borderColor: colors.danger }}>
          <T>{error}</T>
        </Card>
      )}
      <Card>
        <T variant="label">Validation study</T>
        <T variant="h2">
          {specimens.length} {specimens.length === 1 ? 'specimen' : 'specimens'} · {finished} finished{' '}
          {finished === 1 ? 'trial' : 'trials'}
          {unfinished ? ` · ${unfinished} unfinished` : ''}
        </T>
        <T variant="small" muted>
          1. Add each known specimen with its true mineral. 2. Run blind trials under different angles and
          lighting. 3. Read the analysis and export the CSV.
        </T>
        <Button
          title="New trial"
          icon={<Ionicons name="camera-outline" size={20} color={colors.accentText} />}
          disabled={specimens.length === 0}
          onPress={() => router.push('/study/new-trial')}
        />
        <Button
          title="Analysis & export"
          variant="secondary"
          icon={<Ionicons name="stats-chart-outline" size={20} color={colors.text} />}
          onPress={() => router.push('/study/analysis')}
        />
      </Card>

      <Section label="Model note">
        <T variant="small" muted>
          Saved with each new trial and in the CSV — e.g. the server version or the date the model changed.
        </T>
        <TextInput
          value={note}
          onChangeText={setNote}
          onBlur={() => note !== data?.modelNote && study.setModelNote(note.trim()).catch(() => undefined)}
          placeholder="e.g. server 2026-12-19"
          placeholderTextColor={colors.textMuted}
          maxLength={120}
          accessibilityLabel="Model note"
          style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
        />
      </Section>

      <Section label={`Specimens (${specimens.length})`}>
        <Button
          title="Add specimen"
          variant="secondary"
          icon={<Ionicons name="add" size={20} color={colors.text} />}
          onPress={() => router.push('/study/specimen')}
        />
        {specimens.map((s) => (
          <SpecimenRow key={s.id} s={s} n={trialCount(s.id)} />
        ))}
      </Section>

      <Section label={`Trials (${trials.length})`}>
        {trials.length === 0 && <T muted>No trials yet.</T>}
        {(showAllTrials ? trials : trials.slice(0, 20)).map((t) => (
          <TrialRow key={t.id} t={t} s={specs.get(t.specimenId)} />
        ))}
        {!showAllTrials && trials.length > 20 && (
          <Button title={`Show all ${trials.length}`} variant="ghost" onPress={() => setShowAllTrials(true)} />
        )}
      </Section>
    </ScrollView>
  );
}

function SpecimenRow({ s, n }: { s: StudySpecimen; n: number }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Specimen ${s.code}, ${s.trueName}, ${n} trials. Edit`}
      onPress={() => router.push({ pathname: '/study/specimen', params: { id: s.id } })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
      ]}>
      <T variant="mono" style={{ fontWeight: '700', minWidth: 48 }}>
        {s.code}
      </T>
      <View style={{ flex: 1 }}>
        <T numberOfLines={1}>{s.trueName}</T>
        <T variant="small" muted numberOfLines={1}>
          {n} {n === 1 ? 'trial' : 'trials'}
          {s.trueId ? '' : ' · other'}
          {s.source ? ` · ${s.source}` : ''}
        </T>
      </View>
      <Ionicons name="create-outline" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

function TrialRow({ t, s }: { t: Trial; s: StudySpecimen | undefined }) {
  const { colors } = useTheme();
  const sc = s ? scoreTrial(t, s) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Trial on ${s?.code ?? 'unknown specimen'}, ${formatDate(t.createdAt)}${t.final ? '' : ', unfinished'}`}
      onPress={() => router.push({ pathname: '/study/trial/[id]', params: { id: t.id } })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
      ]}>
      {t.thumbnails[0] ? (
        <Image source={{ uri: t.thumbnails[0] }} style={styles.thumb} contentFit="cover" />
      ) : (
        <View style={[styles.thumb, { backgroundColor: colors.surfaceAlt }]} />
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontWeight: '700' }} numberOfLines={1}>
          {s?.code ?? '?'} · {t.conditions.angle} · {t.conditions.lighting}
        </T>
        <T variant="small" muted numberOfLines={1}>
          {formatDate(t.createdAt)} · {t.conditions.nPhotos} photo{t.conditions.nPhotos === 1 ? '' : 's'}
        </T>
        {sc && t.final ? (
          <View style={styles.marks}>
            <Mark ok={sc.photoTop1} label="Photos" />
            <Mark ok={sc.finalTop1} label={`After ${t.final.tests.length} test${t.final.tests.length === 1 ? '' : 's'}`} />
          </View>
        ) : (
          <T variant="small" style={{ color: colors.confMedium, fontWeight: '700' }}>
            Unfinished
          </T>
        )}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.xl, paddingBottom: Spacing.xxl * 2 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  input: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, minHeight: TapTarget, fontSize: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    minHeight: TapTarget + 8,
  },
  thumb: { width: 56, height: 56, borderRadius: Radius.sm },
  marks: { flexDirection: 'row', gap: Spacing.md },
});
