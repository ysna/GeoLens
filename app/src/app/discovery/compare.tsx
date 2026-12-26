import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { LocalityCard } from '@/components/locality-card';
import { NextTestCard } from '@/components/next-test-card';
import { ResultView } from '@/components/result-view';
import { ScoreInfo } from '@/components/score-info';
import { Button, Card, Disclaimer, T } from '@/components/ui';
import { VerdictPanel } from '@/components/verdict-panel';
import { Radius, Spacing } from '@/constants/theme';
import { useEnsureAiConsent } from '@/components/ai-consent';
import { ApiError, identify } from '@/lib/api';
import {
  agreementOf,
  fitCounts,
  geolensMineral,
  OBS_LABEL,
  observationTable,
  saveOwnHypothesis,
  withTestAnswers,
  type Agreement,
} from '@/lib/discovery';
import { discoveryStyles as ds, EvidenceHeader, EvidenceRowView, FitMark, HYPOTHESIS_LINE } from '@/lib/discovery-ui';
import { history, newId, saveThumbnail, snapshot, snapshotTop3, type HistoryRecord } from '@/lib/history';
import { kv } from '@/lib/history-kv';
import { makeThumbnail, prepareImage } from '@/lib/images';
import { getMineral } from '@/lib/minerals';
import { ERROR_MESSAGES } from '@/lib/normalize';
import { cleanObservations, optionLabel } from '@/lib/observations';
import { saveForLater } from '@/lib/pending';
import { useSession } from '@/lib/session';
import { answerTest, applyResult, EMPTY_SPECIMEN, topCandidate, type SpecimenState } from '@/lib/specimen';
import type { ApiErrorCode, IdentifyResult, Mineral, Observations } from '@/lib/types';
import { useSettings } from '@/lib/use-settings';
import { useTheme } from '@/lib/use-theme';
import { saveVerdict } from '@/lib/verdict';

type Phase = { kind: 'loading' } | { kind: 'done' } | { kind: 'error'; code: ApiErrorCode; message: string };
const RETRYABLE: ApiErrorCode[] = ['network', 'timeout', 'upstream', 'rate_limited', 'invalid_response', 'unknown'];

/**
 * "Your hypothesis vs GeoLens", then the normal Next best test loop. Same identify / notebook flow as
 * the Result screen; the hypothesis is kept in the discovery history, keyed by the notebook record.
 */
export default function DiscoveryCompare() {
  const params = useLocalSearchParams<{ hypothesis?: string; reason?: string }>();
  const hypothesis = getMineral(params.hypothesis);
  const reason = params.reason ? String(params.reason) : '';
  const { colors } = useTheme();
  const { photos, observations, reset } = useSession();
  const [settingsValue] = useSettings();
  const obs = useMemo(() => cleanObservations(observations), [observations]);

  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [spec, setSpec] = useState<SpecimenState>(EMPTY_SPECIMEN);
  const [record, setRecord] = useState<HistoryRecord | null>(null);
  const [pendingAnswer, setPendingAnswer] = useState<string | null>(null);
  const [rerunError, setRerunError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const imagesRef = useRef<string[] | null>(null);
  const thumbsRef = useRef<string[] | null>(null);
  const idRef = useRef(newId());
  const scrollRef = useRef<ScrollViewInstance>(null);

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
        };
        await history.put(rec);
        setRecord(rec);
      } catch (e) {
        console.warn('Could not save to the field notebook', e);
      }
      if (hypothesis) {
        const top = geolensMineral(s.current);
        saveOwnHypothesis(kv, {
          recordId: id,
          hypothesisId: hypothesis.id,
          reason: reason || null,
          geolensTopId: top?.id ?? null,
          agree: agreementOf(hypothesis.id, s.current).kind === 'agree',
          at: Date.now(),
        }).catch(() => undefined);
      }
    },
    [photos, obs, hypothesis, reason],
  );

  const newController = () => {
    abortRef.current?.abort();
    const c = new AbortController();
    abortRef.current = c;
    return c;
  };

  /** No signal: keep the specimen and the hypothesis; they are compared once it can be identified. */
  const saveLater = useCallback(async (): Promise<boolean> => {
    if (!imagesRef.current) return false;
    const id = idRef.current;
    try {
      await saveForLater({
        id,
        photos,
        images: imagesRef.current,
        observations: obs,
        hypothesis: hypothesis ? { id: hypothesis.id, reason: reason || null } : null,
      });
    } catch (e) {
      console.warn('Could not save the specimen for later', e);
      return false;
    }
    reset();
    router.dismissAll();
    router.push({ pathname: '/record/[id]', params: { id } });
    return true;
  }, [photos, obs, hypothesis, reason, reset]);

  const ensureConsent = useEnsureAiConsent();
  const run = useCallback(async () => {
    if (!(await ensureConsent())) {
      router.back();
      return;
    }
    const controller = newController();
    try {
      setPhase({ kind: 'loading' });
      if (!photos.length) throw new ApiError('bad_request', 'No photos yet. Add a photo first.');
      if (!imagesRef.current) imagesRef.current = await Promise.all(photos.map(prepareImage));
      if (controller.signal.aborted) return;
      const result = await identify(imagesRef.current, obs, [], controller.signal);
      if (controller.signal.aborted) return;
      const s = applyResult(EMPTY_SPECIMEN, result);
      setSpec(s);
      setPhase({ kind: 'done' });
      await persist(s);
    } catch (e) {
      if (controller.signal.aborted) return;
      if (e instanceof ApiError && (e.code === 'network' || e.code === 'timeout') && (await saveLater())) return;
      setPhase(
        e instanceof ApiError
          ? { kind: 'error', code: e.code, message: e.message }
          : { kind: 'error', code: 'bad_request', message: "We couldn't prepare these photos. Please try different ones." },
      );
    }
  }, [photos, obs, persist, ensureConsent, saveLater]);

  const onAnswer = async (answer: string) => {
    const next = spec.current?.next_test;
    if (!next || pendingAnswer || !imagesRef.current) return;
    const withAnswer = answerTest(spec, next, answer);
    if (withAnswer === spec) return;
    const controller = newController();
    setPendingAnswer(answer);
    setRerunError(null);
    try {
      const result = await identify(imagesRef.current, obs, withAnswer.tests, controller.signal);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startOver = () => {
    reset();
    router.dismissAll();
  };

  const result = spec.current;
  const top = topCandidate(result);

  return (
    <ScrollView ref={scrollRef} style={{ backgroundColor: colors.background }} contentContainerStyle={ds.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Hypothesis vs GeoLens' }} />
      {phase.kind === 'loading' && (
        <View style={styles.loading} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={colors.accent} />
          <T variant="h2">Your hypothesis: {hypothesis?.name ?? '—'}</T>
          <T muted style={{ textAlign: 'center' }}>
            Checking with GeoLens… usually 10–30 seconds
          </T>
          <Button title="Cancel" variant="ghost" onPress={() => router.back()} />
        </View>
      )}

      {phase.kind === 'error' && (
        <Card style={{ borderColor: colors.danger }}>
          <T variant="h2">Couldn&apos;t check this one</T>
          <T>{phase.message || ERROR_MESSAGES[phase.code]}</T>
          {RETRYABLE.includes(phase.code) && <Button title="Try again" onPress={run} />}
          <Button title="Back" variant="ghost" onPress={() => router.back()} />
        </Card>
      )}

      {phase.kind === 'done' && result && (
        <>
          {hypothesis && (
            <HypothesisCard hypothesis={hypothesis} reason={reason} result={result} observations={withTestAnswers(obs, spec.tests)} />
          )}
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
                {record && <LocalityCard record={record} onChange={setRecord} />}
                {top && record ? (
                  <VerdictPanel
                    verdict={record.verdict}
                    topName={top.name}
                    topId={top.id}
                    sharing={settingsValue?.shareAccuracy === true}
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
          <Button title="Identify another" icon={<Ionicons name="camera" size={20} color={colors.accentText} />} onPress={startOver} />
        </>
      )}
      {phase.kind !== 'done' && <Disclaimer />}
    </ScrollView>
  );
}

function agreementText(a: Agreement, name: string): string {
  switch (a.kind) {
    case 'agree':
      return 'GeoLens agrees';
    case 'listed':
      return `GeoLens ranks ${name} #${a.rank} (score ${a.probability})`;
    case 'differ':
      return 'GeoLens disagrees';
    case 'none':
      return 'GeoLens found no mineral';
  }
}

function HypothesisCard({
  hypothesis,
  reason,
  result,
  observations,
}: {
  hypothesis: Mineral;
  reason: string;
  result: IdentifyResult;
  observations: Observations;
}) {
  const { colors } = useTheme();
  const agreement = agreementOf(hypothesis.id, result);
  const topC = topCandidate(result);
  const geo = geolensMineral(result);
  const rows = observationTable(observations, hypothesis, geo);
  const mine = fitCounts(rows.map((r) => r.mine!).filter(Boolean));
  const theirs = fitCounts(rows.map((r) => r.geolens).filter((f) => f !== null));
  const tone = agreement.kind === 'agree' ? colors.ok : agreement.kind === 'listed' ? colors.confMedium : colors.confLow;
  const same = agreement.kind === 'agree';

  return (
    <Card style={{ gap: Spacing.md, borderColor: tone }}>
      <T variant="label">Your hypothesis vs GeoLens</T>
      <View style={styles.vs}>
        <Side label="You" name={hypothesis.name} />
        <Ionicons name={same ? 'checkmark-circle' : 'git-compare-outline'} size={26} color={tone} />
        <Side label="GeoLens" name={topC ? topC.name : '—'} sub={topC ? `Score ${topC.probability}` : undefined} />
      </View>
      {topC && <ScoreInfo align="center" />}
      <View style={[styles.agree, { backgroundColor: `${tone}14`, borderColor: tone }]} accessibilityLiveRegion="polite">
        <T style={{ fontWeight: '800', color: tone }}>{agreementText(agreement, hypothesis.name)}</T>
      </View>

      {rows.length ? (
        <View>
          <EvidenceHeader columns={same ? ['Both'] : ['You', 'GeoLens']} />
          {rows.map((r) => (
            <EvidenceRowView
              key={r.key}
              label={OBS_LABEL[r.key]}
              value={optionLabel(r.value)}
              marks={same ? [<FitMark key="m" fit={r.mine} />] : [<FitMark key="m" fit={r.mine} />, <FitMark key="g" fit={r.geolens} />]}
            />
          ))}
          <T variant="small" muted style={{ marginTop: Spacing.xs }}>
            {same
              ? `Fits ${mine.fits} of ${rows.length} checks`
              : `You fit ${mine.fits} of ${rows.length}${geo ? ` · GeoLens fits ${theirs.fits} of ${rows.length}` : ''}`}
          </T>
        </View>
      ) : (
        <T muted>No checks recorded yet. Run the next test below — evidence decides.</T>
      )}
      {!!reason && (
        <T variant="small" muted>
          Your reason: “{reason}”
        </T>
      )}
      <T variant="small" style={{ fontWeight: '700', color: colors.teal }}>
        {HYPOTHESIS_LINE}
      </T>
    </Card>
  );
}

function Side({ label, name, sub }: { label: string; name: string; sub?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <T variant="small" muted>
        {label}
      </T>
      <T variant="h2" style={{ textAlign: 'center' }} numberOfLines={2}>
        {name}
      </T>
      {!!sub && (
        <T variant="small" muted>
          {sub}
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxl },
  vs: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  agree: { borderWidth: 1.5, borderRadius: Radius.md, padding: Spacing.sm, alignItems: 'center' },
});
