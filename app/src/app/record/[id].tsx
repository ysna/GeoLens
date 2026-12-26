import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { NextTestCard } from '@/components/next-test-card';
import { ReportProblem } from '@/components/report-problem';
import { SampleBadge } from '@/components/sample-ui';
import { ResultView } from '@/components/result-view';
import { Button, T } from '@/components/ui';
import { LocalityCard } from '@/components/locality-card';
import { PhotoGallery } from '@/components/photo-gallery';
import { VerdictPanel } from '@/components/verdict-panel';
import { WaitingSpecimen } from '@/components/waiting-specimen';
import { useEnsureAiConsent } from '@/components/ai-consent';
import { Spacing } from '@/constants/theme';
import { formatDate } from '@/lib/format';
import { ApiError, identify } from '@/lib/api';
import { history, readFieldPhotos, type HistoryRecord } from '@/lib/history';
import { ERROR_MESSAGES } from '@/lib/normalize';
import { pendingSync } from '@/lib/pending';
import { answerTest } from '@/lib/specimen';
import { useSettings } from '@/lib/use-settings';
import { useTheme } from '@/lib/use-theme';
import { saveVerdict } from '@/lib/verdict';

export default function RecordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [settingsValue] = useSettings();
  const [rec, setRec] = useState<HistoryRecord | null | undefined>(undefined);

  const [syncing, setSyncing] = useState(false);
  const [pendingAnswer, setPendingAnswer] = useState<string | null>(null);
  const [rerunError, setRerunError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const ensureConsent = useEnsureAiConsent();

  useEffect(() => {
    let alive = true;
    const load = () => {
      setSyncing(pendingSync.activeId() === String(id));
      history
        .get(String(id))
        .then((r) => alive && setRec(r))
        .catch(() => alive && setRec(null));
    };
    load();
    const unsub = pendingSync.subscribe(load);
    return () => {
      alive = false;
      unsub();
      abortRef.current?.abort();
    };
  }, [id]);

  /** Next-best-test loop for specimens saved without signal: their full-size photos are still here. */
  const onAnswer = async (answer: string) => {
    const next = rec?.result.next_test;
    if (!rec || !next || pendingAnswer) return;
    const { tests } = answerTest({ tests: rec.tests, photosOnly: null, current: rec.result }, next, answer);
    if (tests === rec.tests || !(await ensureConsent())) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setPendingAnswer(answer);
    setRerunError(null);
    try {
      const result = await identify(await readFieldPhotos(rec), rec.observations, tests, controller.signal);
      if (controller.signal.aborted) return;
      const saved = await history.update(rec.id, (r) => ({ ...r, tests, result }));
      if (saved) setRec(saved);
    } catch (e) {
      if (!controller.signal.aborted) setRerunError(e instanceof ApiError ? e.message : ERROR_MESSAGES.unknown);
    } finally {
      if (!controller.signal.aborted) setPendingAnswer(null);
    }
  };

  const doDelete = async () => {
    await history.remove(String(id));
    router.back();
  };

  const confirmDelete = () => {
    if (Platform.OS === 'web') {
      doDelete();
      return;
    }
    Alert.alert('Delete entry', 'Delete this specimen from your field notebook?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDelete },
    ]);
  };

  const top = rec?.result.is_mineral ? rec.result.candidates[0] : undefined;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: rec ? formatDate(rec.createdAt) : 'Specimen' }} />
      {rec === null && <T>Entry not found.</T>}
      {rec && (
        <>
          {rec.sample && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
              <SampleBadge />
              <T variant="small" muted style={{ flex: 1 }}>
                Offline demo · illustrations · not shared or used in studies
              </T>
            </View>
          )}
          <PhotoGallery uris={rec.thumbnails} />
          <LocalityCard record={rec} onChange={setRec} />
          {rec.pending ? (
            <WaitingSpecimen record={rec} pending={rec.pending} busy={syncing} onChange={setRec} />
          ) : (
          <>
          <ResultView
            result={rec.result}
            observations={rec.observations}
            tests={rec.tests}
            photosOnlyTop={rec.photosOnlyTop}
            nextTest={
              top && !rec.verdict && rec.fieldPhotos?.length && rec.result.next_test ? (
                <NextTestCard
                  next={rec.result.next_test}
                  confidence={rec.result.confidence}
                  busy={pendingAnswer !== null}
                  pendingAnswer={pendingAnswer}
                  error={rerunError}
                  onAnswer={onAnswer}
                />
              ) : null
            }
            footer={
              <>
              {top ? (
                <VerdictPanel
                  verdict={rec.verdict}
                  topName={top.name}
                  topId={top.id}
                  sharing={!rec.sample && settingsValue?.shareAccuracy === true}
                  onSubmit={(v) => {
                    saveVerdict(rec.id, v)
                      .then((r) => r && setRec(r))
                      .catch(() => undefined);
                  }}
                />
              ) : null}
              </>
            }
          />
          <ReportProblem
            screen="record"
            mineralId={top?.id ?? null}
            mineralName={top?.name ?? null}
            candidates={rec.result.is_mineral ? rec.result.candidates.map((c) => c.id ?? c.name) : []}
          />
          <Button
            title="Create report"
            variant="secondary"
            icon={<Ionicons name="document-text-outline" size={20} color={colors.text} />}
            onPress={() => router.push({ pathname: '/report/[id]', params: { id: rec.id } })}
          />
          </>
          )}
          <View>
            <Button title="Delete entry" variant="ghost" onPress={confirmDelete} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
});
