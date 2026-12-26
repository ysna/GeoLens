import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { NextTestCard } from '@/components/next-test-card';
import { ReportProblem } from '@/components/report-problem';
import { SampleBanner } from '@/components/sample-ui';
import { ResultView } from '@/components/result-view';
import { Button, Card, Disclaimer, T } from '@/components/ui';
import { LocalityCard } from '@/components/locality-card';
import { VerdictPanel } from '@/components/verdict-panel';
import { Spacing } from '@/constants/theme';
import { useEnsureAiConsent } from '@/components/ai-consent';
import { ApiError, identify } from '@/lib/api';
import { history, newId, saveThumbnail, snapshot, snapshotTop3, type HistoryRecord } from '@/lib/history';
import { makeThumbnail, prepareImage } from '@/lib/images';
import { ERROR_MESSAGES } from '@/lib/normalize';
import { cleanObservations } from '@/lib/observations';
import { saveForLater } from '@/lib/pending';
import { sampleIdentify } from '@/lib/sample';
import { useSession } from '@/lib/session';
import { answerTest, applyResult, EMPTY_SPECIMEN, topCandidate, type SpecimenState } from '@/lib/specimen';
import type { ApiErrorCode } from '@/lib/types';
import { useSettings } from '@/lib/use-settings';
import { saveVerdict } from '@/lib/verdict';
import { useTheme } from '@/lib/use-theme';

type Phase =
  | { kind: 'preparing' }
  | { kind: 'uploading' }
  | { kind: 'done' }
  | { kind: 'error'; code: ApiErrorCode; message: string };

const RETRYABLE: ApiErrorCode[] = ['network', 'timeout', 'upstream', 'rate_limited', 'invalid_response', 'unknown'];

export default function ResultScreen() {
  const { colors } = useTheme();
  const { photos, observations, reset, sample } = useSession();
  /** Sample demo: canned, offline answers; never the server. */
  const identifyFn = sample ? sampleIdentify : identify;
  const ensureConsent = useEnsureAiConsent();
  const [settingsValue] = useSettings();
  const obs = useMemo(() => cleanObservations(observations), [observations]);

  const [phase, setPhase] = useState<Phase>({ kind: 'preparing' });
  const [spec, setSpec] = useState<SpecimenState>(EMPTY_SPECIMEN);
  const [record, setRecord] = useState<HistoryRecord | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [pendingAnswer, setPendingAnswer] = useState<string | null>(null);
  const [rerunError, setRerunError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const imagesRef = useRef<string[] | null>(null);
  const thumbsRef = useRef<string[] | null>(null);
  const idRef = useRef(newId());
  const scrollRef = useRef<ScrollViewInstance>(null);

  /** Save/update this specimen in the field notebook. Failure never hides the result. */
  const persist = useCallback(
    async (s: SpecimenState) => {
      if (!s.current) return;
      const id = idRef.current;
      try {
        if (!thumbsRef.current) {
          const thumbs = await Promise.all(photos.map(makeThumbnail));
          thumbsRef.current = thumbs.map((t, i) => saveThumbnail(id, i, t.base64));
        }
        const existing = await history.get(id);
        const now = Date.now();
        const rec: HistoryRecord = {
          v: 2,
          id,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          thumbnails: thumbsRef.current,
          observations: obs,
          tests: s.tests,
          photosOnlyTop: snapshot(topCandidate(s.photosOnly)),
          photosOnlyTop3: snapshotTop3(s.photosOnly),
          result: s.current,
          verdict: existing?.verdict ?? null,
          feedbackSent: existing?.feedbackSent ?? false,
          locality: existing?.locality ?? null,
          coords: existing?.coords ?? null,
          ...(sample ? { sample: true as const } : {}),
        };
        await history.put(rec);
        setRecord(rec);
        setSaveFailed(false);
      } catch (e) {
        console.warn('Could not save to the field notebook', e);
        setSaveFailed(true);
      }
    },
    [photos, obs, sample]
  );

  /** No signal: keep the specimen in the notebook, where it can be narrowed down and identified later. */
  const saveLater = useCallback(async (): Promise<boolean> => {
    if (sample || !imagesRef.current) return false;
    abortRef.current?.abort();
    const id = idRef.current;
    try {
      await saveForLater({ id, photos, images: imagesRef.current, observations: obs });
    } catch (e) {
      console.warn('Could not save the specimen for later', e);
      return false;
    }
    reset();
    router.dismissAll();
    router.push({ pathname: '/record/[id]', params: { id } });
    return true;
  }, [photos, obs, sample, reset]);

  const newController = () => {
    abortRef.current?.abort();
    const c = new AbortController();
    abortRef.current = c;
    return c;
  };

  const run = useCallback(async () => {
    // Ask once before any photo leaves the phone; the offline sample never asks.
    if (!sample && !(await ensureConsent())) {
      router.back();
      return;
    }
    const controller = newController();
    try {
      setPhase({ kind: 'preparing' });
      if (photos.length === 0) throw new ApiError('bad_request', 'No photos yet. Take a photo first.');
      // The sample demo never uploads, so its photos are not prepared.
      if (!imagesRef.current) imagesRef.current = sample ? [] : await Promise.all(photos.map(prepareImage));
      if (controller.signal.aborted) return;
      setPhase({ kind: 'uploading' });
      const result = await identifyFn(imagesRef.current, obs, [], controller.signal);
      if (controller.signal.aborted) return;
      const s = applyResult(EMPTY_SPECIMEN, result);
      setSpec(s);
      setPhase({ kind: 'done' });
      await persist(s);
    } catch (e) {
      if (controller.signal.aborted) return;
      if (e instanceof ApiError && (e.code === 'network' || e.code === 'timeout') && (await saveLater())) return;
      if (e instanceof ApiError) {
        setPhase({ kind: 'error', code: e.code, message: e.message });
      } else {
        setPhase({
          kind: 'error',
          code: 'bad_request',
          message: "We couldn't prepare these photos. Please try different ones.",
        });
      }
    }
  }, [photos, obs, persist, sample, identifyFn, ensureConsent, saveLater]);

  /** Next-best-test loop: append the answer and re-run with the same images + observations. */
  const onAnswer = async (answer: string) => {
    const next = spec.current?.next_test;
    if (!next || pendingAnswer || !imagesRef.current) return;
    const withAnswer = answerTest(spec, next, answer);
    if (withAnswer === spec) return;
    const controller = newController();
    setPendingAnswer(answer);
    setRerunError(null);
    try {
      const result = await identifyFn(imagesRef.current, obs, withAnswer.tests, controller.signal);
      if (controller.signal.aborted) return;
      const s = applyResult(withAnswer, result);
      setSpec(s);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      await persist(s);
    } catch (e) {
      if (controller.signal.aborted) return;
      setRerunError(e instanceof ApiError ? e.message : ERROR_MESSAGES.unknown);
    } finally {
      if (!controller.signal.aborted) setPendingAnswer(null);
    }
  };

  useEffect(() => {
    run();
    return () => abortRef.current?.abort();
    // Run once when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSaveLater = async () => {
    if (!(await saveLater())) setPhase({ kind: 'error', code: 'unknown', message: "Couldn't save this specimen. Please try again." });
  };

  const startOver = () => {
    reset();
    router.dismissAll();
  };

  const result = spec.current;
  const top = topCandidate(result);

  return (
    <>
      <Stack.Screen options={{ title: 'Result' }} />
      <ScrollView
        ref={scrollRef}
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        {(phase.kind === 'preparing' || phase.kind === 'uploading') && (
          <View style={styles.loading} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color={colors.accent} />
            <T variant="h2">
              {phase.kind === 'preparing' ? 'Preparing photos…' : sample ? 'Examining the sample…' : 'Examining your specimen…'}
            </T>
            {phase.kind === 'uploading' && !sample && (
              <T muted style={{ textAlign: 'center' }}>
                Usually 10–30 seconds
              </T>
            )}
            {phase.kind === 'uploading' && !sample && (
              <Button title="Weak signal? Save for later" variant="secondary" onPress={onSaveLater} />
            )}
            <Button title="Cancel" variant="ghost" onPress={() => router.back()} />
          </View>
        )}

        {phase.kind === 'error' && (
          <Card style={{ borderColor: colors.danger }}>
            <T variant="h2">Couldn&apos;t identify this one</T>
            <T>{phase.message || ERROR_MESSAGES[phase.code]}</T>
            {RETRYABLE.includes(phase.code) && <Button title="Try again" onPress={run} />}
            {phase.code === 'bad_request' && (
              <Button title="Choose other photos" variant="secondary" onPress={() => router.dismissAll()} />
            )}
            <Button title="Start over" variant="ghost" onPress={startOver} />
          </Card>
        )}

        {phase.kind === 'done' && result && (
          <>
            {sample && <SampleBanner testsDone={spec.tests.length} hasVerdict={!!record?.verdict} />}
            <ResultView
              result={result}
              images={photos.map((p) => p.uri)}
              observations={obs}
              tests={spec.tests}
              photosOnlyTop={snapshot(topCandidate(spec.photosOnly))}
              nextTest={
                top ? (
                  <NextTestCard
                    next={result.next_test}
                    confidence={result.confidence}
                    busy={pendingAnswer !== null}
                    pendingAnswer={pendingAnswer}
                    error={rerunError}
                    onAnswer={onAnswer}
                  />
                ) : null
              }
              footer={
                <>
                {record && !sample && <LocalityCard record={record} onChange={setRecord} />}
                {top && record ? (
                  <VerdictPanel
                    verdict={record.verdict}
                    topName={top.name}
                    topId={top.id}
                    sharing={!sample && settingsValue?.shareAccuracy === true}
                    onSubmit={(v) => {
                      saveVerdict(record.id, v)
                        .then((r) => r && setRecord(r))
                        .catch(() => undefined);
                    }}
                  />
                ) : null}
                </>
              }
            />
            <View style={{ gap: Spacing.sm }}>
              {record?.verdict && (
                <Button
                  title="Create report"
                  icon={<Ionicons name="document-text-outline" size={20} color={colors.accentText} />}
                  onPress={() => router.push({ pathname: '/report/[id]', params: { id: record.id } })}
                />
              )}
              <Button
                title={sample ? 'Back to Identify' : 'Identify another'}
                variant={record?.verdict ? 'secondary' : 'primary'}
                icon={<Ionicons name="camera" size={20} color={record?.verdict ? colors.text : colors.accentText} />}
                onPress={startOver}
              />
              {!result.is_mineral && (
                <Button title="Retake photos" variant="secondary" onPress={() => router.dismissAll()} />
              )}
              {!sample && <ReportProblem
                screen="result"
                mineralId={top?.id ?? null}
                mineralName={top?.name ?? null}
                candidates={result.is_mineral ? result.candidates.map((c) => c.id ?? c.name) : []}
              />}
              <T variant="small" muted style={{ textAlign: 'center' }}>
                {saveFailed
                  ? "Couldn't save to the notebook."
                  : record
                    ? sample ? 'Saved to your notebook as a sample' : 'Saved to your notebook'
                    : ''}
              </T>
            </View>
          </>
        )}

        {phase.kind !== 'done' && <Disclaimer />}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  loading: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxl },
});
