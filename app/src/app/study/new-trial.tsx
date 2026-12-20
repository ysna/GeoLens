import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { NextTestCard } from '@/components/next-test-card';
import { ResultView } from '@/components/result-view';
import { ChipGroup, confirmAction, notify } from '@/components/study-ui';
import { Button, Card, Section, T } from '@/components/ui';
import { appVersion } from '@/constants/app-info';
import { Radius, Spacing } from '@/constants/theme';
import { useEnsureAiConsent } from '@/components/ai-consent';
import { ApiError, identify } from '@/lib/api';
import { newId, snapshot } from '@/lib/history-core';
import { makeThumbnail, prepareImage, type Photo } from '@/lib/images';
import { ERROR_MESSAGES } from '@/lib/normalize';
import {
  ACID_OPTIONS,
  cleanObservations,
  EMPTY_OBSERVATIONS,
  hasAnyObservation,
  HARDNESS_OPTIONS,
  MAGNETIC_OPTIONS,
  optionLabel,
  STREAK_OPTIONS,
  WEIGHT_OPTIONS,
} from '@/lib/observations';
import type { Observations } from '@/lib/types';
import { MAX_PHOTOS } from '@/lib/session';
import { answerTest, applyResult, EMPTY_SPECIMEN, topCandidate, type SpecimenState } from '@/lib/specimen';
import {
  ANGLES,
  BACKGROUNDS,
  finalFrom,
  LIGHTINGS,
  observedFrom,
  photosOnlyFrom,
  saveStudyThumbnail,
  study,
  useStudy,
  type Angle,
  type Background,
  type Lighting,
  type Trial,
} from '@/lib/study';
import { useTheme } from '@/lib/use-theme';

type Phase = 'setup' | 'running' | 'result';

/**
 * A blind validation trial. First only the photos go to /identify; then, optionally, the user's
 * observations (a separate "photos + observations" stage); then guided tests. Never notes, the
 * specimen code or the true label. The true mineral is never shown on this screen.
 */
export default function NewTrialScreen() {
  const { colors } = useTheme();
  const { data } = useStudy();
  const specimens = useMemo(
    () => [...(data?.specimens ?? [])].sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true })),
    [data]
  );

  const [specimenId, setSpecimenId] = useState<string | null>(null);
  const [angle, setAngle] = useState<Angle | null>(null);
  const [lighting, setLighting] = useState<Lighting | null>(null);
  const [background, setBackground] = useState<Background | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);

  const [phase, setPhase] = useState<Phase>('setup');
  const [error, setError] = useState<string | null>(null);
  const [spec, setSpec] = useState<SpecimenState>(EMPTY_SPECIMEN);
  const [pendingAnswer, setPendingAnswer] = useState<string | null>(null);
  const [rerunError, setRerunError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  /** Optional "photos + observations" stage, before any guided test. */
  const [obs, setObs] = useState<Observations>(EMPTY_OBSERVATIONS);
  const [obsState, setObsState] = useState<'closed' | 'open' | 'busy' | 'done'>('closed');
  const sentObs = useRef<Observations>(EMPTY_OBSERVATIONS);

  const trialId = useRef(newId());
  const images = useRef<string[] | null>(null);
  const calls = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const code = specimens.find((s) => s.id === specimenId)?.code ?? '';
  const ready = !!specimenId && !!angle && !!lighting && !!background && photos.length > 0;
  const full = photos.length >= MAX_PHOTOS;

  const add = (assets: ImagePicker.ImagePickerAsset[]) =>
    setPhotos((p) => [...p, ...assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height }))].slice(0, MAX_PHOTOS));

  const takePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return notify('Camera access needed', 'Allow camera access, or choose photos you already have.');
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      if (!res.canceled) add(res.assets);
    } catch {
      notify('Camera unavailable', 'Choose photos you already have instead.');
    }
  };

  const pickPhotos = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_PHOTOS - photos.length,
        quality: 1,
      });
      if (!res.canceled) add(res.assets);
    } catch {
      notify("Couldn't load photos", 'Check that the app is allowed to access your photos.');
    }
  };

  const newController = () => {
    abortRef.current?.abort();
    const c = new AbortController();
    abortRef.current = c;
    return c;
  };

  const ensureConsent = useEnsureAiConsent();
  const run = async () => {
    if (!ready) return;
    if (!(await ensureConsent())) return;
    const controller = newController();
    setPhase('running');
    setError(null);
    try {
      if (!images.current) images.current = await Promise.all(photos.map(prepareImage));
      // Blind: photos only. No observations, notes, code or true label are sent.
      const result = await identify(images.current, EMPTY_OBSERVATIONS, [], controller.signal);
      if (controller.signal.aborted) return;
      calls.current = 1;
      const s = applyResult(EMPTY_SPECIMEN, result);
      setSpec(s);
      setPhase('result');

      let thumbs: string[] = [];
      try {
        const t = await Promise.all(photos.map(makeThumbnail));
        thumbs = t.map((x, i) => saveStudyThumbnail(trialId.current, i, x.base64));
      } catch {
        thumbs = [];
      }
      const trial: Trial = {
        v: 1,
        id: trialId.current,
        specimenId: specimenId!,
        createdAt: Date.now(),
        finishedAt: null,
        conditions: { angle: angle!, lighting: lighting!, background: background!, nPhotos: photos.length },
        thumbnails: thumbs,
        photosOnly: photosOnlyFrom(result),
        final: null,
        appVersion: appVersion(),
        modelNote: data?.modelNote ?? '',
      };
      await study.putTrial(trial);
    } catch (e) {
      if (controller.signal.aborted) return;
      setPhase('setup');
      setError(e instanceof ApiError ? e.message : "We couldn't prepare these photos. Please try different ones.");
    }
  };

  const onAnswer = async (answer: string) => {
    const next = spec.current?.next_test;
    if (!next || pendingAnswer || !images.current) return;
    const withAnswer = answerTest(spec, next, answer);
    if (withAnswer === spec) return;
    const controller = newController();
    setPendingAnswer(answer);
    setRerunError(null);
    try {
      const result = await identify(images.current, sentObs.current, withAnswer.tests, controller.signal);
      if (controller.signal.aborted) return;
      calls.current += 1;
      setSpec(applyResult(withAnswer, result));
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } catch (e) {
      if (controller.signal.aborted) return;
      setRerunError(e instanceof ApiError ? e.message : ERROR_MESSAGES.unknown);
    } finally {
      if (!controller.signal.aborted) setPendingAnswer(null);
    }
  };

  const runObserved = async () => {
    if (!images.current || !hasAnyObservation(obs) || spec.tests.length) return;
    const controller = newController();
    setObsState('busy');
    setRerunError(null);
    try {
      const clean = cleanObservations(obs);
      const result = await identify(images.current, clean, [], controller.signal);
      if (controller.signal.aborted) return;
      calls.current += 1;
      sentObs.current = clean;
      setSpec(applyResult(spec, result));
      setObsState('done');
      await study.updateTrial(trialId.current, (x) => ({ ...x, observed: observedFrom(result, clean) }));
    } catch (e) {
      if (controller.signal.aborted) return;
      setObsState('open');
      setRerunError(e instanceof ApiError ? e.message : ERROR_MESSAGES.unknown);
    }
  };

  const finish = async () => {
    if (!spec.current || finishing) return;
    setFinishing(true);
    try {
      const final = finalFrom(spec.current, spec.tests, calls.current);
      const t = await study.updateTrial(trialId.current, (x) => ({ ...x, final, finishedAt: Date.now() }));
      if (!t) throw new Error('missing');
      router.replace({ pathname: '/study/trial/[id]', params: { id: trialId.current } });
    } catch {
      setFinishing(false);
      notify("Couldn't save", 'The trial could not be saved. Try again.');
    }
  };

  const discard = () =>
    confirmAction('Discard trial', 'Delete this trial without saving a result?', 'Discard', () => {
      abortRef.current?.abort();
      study.removeTrial(trialId.current).catch(() => undefined);
      router.back();
    });

  const result = spec.current;
  const top = topCandidate(result);

  return (
    <>
      <Stack.Screen options={{ title: code ? `Trial · ${code}` : 'New trial' }} />
      <ScrollView
        ref={scrollRef}
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        {phase === 'setup' && (
          <>
            <ChipGroup
              label="Specimen"
              hint="Codes only — the true mineral is hidden during the trial."
              options={specimens.map((s) => s.code)}
              value={code || null}
              onChange={(c) => setSpecimenId(specimens.find((s) => s.code === c)?.id ?? null)}
            />
            <ChipGroup label="Angle" options={ANGLES} value={angle} onChange={setAngle} />
            <ChipGroup label="Lighting" options={LIGHTINGS} value={lighting} onChange={setLighting} />
            <ChipGroup label="Background" options={BACKGROUNDS} value={background} onChange={setBackground} />

            <Section label={`Photos (${photos.length}/${MAX_PHOTOS})`}>
              <View style={styles.thumbRow}>
                {photos.map((p, i) => (
                  <View key={`${p.uri}-${i}`} style={[styles.thumb, { borderColor: colors.accent }]}>
                    <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove photo ${i + 1}`}
                      hitSlop={10}
                      onPress={() => {
                        images.current = null;
                        setPhotos((x) => x.filter((_, j) => j !== i));
                      }}
                      style={[styles.remove, { backgroundColor: colors.background }]}>
                      <Ionicons name="close" size={20} color={colors.text} />
                    </Pressable>
                  </View>
                ))}
              </View>
              <View style={styles.buttons}>
                <Button
                  title="Take photo"
                  variant="secondary"
                  disabled={full}
                  style={{ flex: 1 }}
                  icon={<Ionicons name="camera-outline" size={20} color={colors.text} />}
                  onPress={() => {
                    images.current = null;
                    takePhoto();
                  }}
                />
                <Button
                  title="From photos"
                  variant="secondary"
                  disabled={full}
                  style={{ flex: 1 }}
                  icon={<Ionicons name="images-outline" size={20} color={colors.text} />}
                  onPress={() => {
                    images.current = null;
                    pickPhotos();
                  }}
                />
              </View>
            </Section>

            {!!error && (
              <Card style={{ borderColor: colors.danger }}>
                <T>{error}</T>
              </Card>
            )}
            <Button title="Run identification (blind)" disabled={!ready} onPress={run} />
            <T variant="small" muted style={{ textAlign: 'center' }}>
              Only the photos are sent. No notes, code or true label. Then use the next best test as usual and
              tap “Finish trial” — finishing without tests is fine.
            </T>
          </>
        )}

        {phase === 'running' && (
          <View style={styles.loading} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color={colors.accent} />
            <T variant="h2">Examining the specimen…</T>
            <T muted>This usually takes 10–30 seconds.</T>
          </View>
        )}

        {phase === 'result' && result && (
          <>
            <Card style={{ borderColor: colors.accent }}>
              <T variant="label">Blind trial · {code}</T>
              <T variant="small" muted>
                {angle} · {lighting} · {background} background · {photos.length} photo{photos.length === 1 ? '' : 's'}
                {' · '}
                {spec.tests.length} {spec.tests.length === 1 ? 'test' : 'tests'} so far
              </T>
            </Card>
            {spec.tests.length === 0 && obsState !== 'done' && (
              <Card>
                <T variant="label">Step 2 (optional) · Add observations</T>
                {obsState === 'closed' ? (
                  <Button title="Add observations" variant="secondary" onPress={() => setObsState('open')} />
                ) : (
                  <>
                    <ObsChips label="Streak" options={STREAK_OPTIONS} value={obs.streak} onChange={(v) => setObs({ ...obs, streak: v })} />
                    <ObsChips label="Hardness" options={HARDNESS_OPTIONS} value={obs.hardness} onChange={(v) => setObs({ ...obs, hardness: v })} />
                    <ObsChips label="Magnet" options={MAGNETIC_OPTIONS} value={obs.magnetic} onChange={(v) => setObs({ ...obs, magnetic: v })} />
                    <ObsChips label="Weight" options={WEIGHT_OPTIONS} value={obs.weight} onChange={(v) => setObs({ ...obs, weight: v })} />
                    <ObsChips label="Acid" options={ACID_OPTIONS} value={obs.acid} onChange={(v) => setObs({ ...obs, acid: v })} />
                    <Button
                      title="Re-run with observations"
                      loading={obsState === 'busy'}
                      disabled={!hasAnyObservation(obs) || pendingAnswer !== null}
                      onPress={runObserved}
                    />
                  </>
                )}
                <T variant="small" muted>
                  Recorded as its own stage, before tests.
                </T>
              </Card>
            )}
            <ResultView
              result={result}
              images={photos.map((p) => p.uri)}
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
                <View style={{ gap: Spacing.sm }}>
                  <Button
                    title={spec.tests.length ? `Finish trial (${spec.tests.length} ${spec.tests.length === 1 ? 'test' : 'tests'})` : 'Finish trial (photos only)'}
                    loading={finishing}
                    disabled={pendingAnswer !== null}
                    icon={<Ionicons name="flag-outline" size={20} color={colors.accentText} />}
                    onPress={finish}
                  />
                  <Button title="Discard trial" variant="ghost" onPress={discard} />
                </View>
              }
            />
          </>
        )}
      </ScrollView>
    </>
  );
}

/** One observation as chips with short labels; the full contract string is stored. */
function ObsChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const short = options.map(optionLabel);
  return (
    <ChipGroup
      label={label}
      options={short}
      value={value ? optionLabel(value) : null}
      onChange={(l) => {
        const full = options[short.indexOf(l)] ?? null;
        onChange(full === value ? null : full);
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.xl, paddingBottom: Spacing.xxl * 2 },
  loading: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxl },
  thumbRow: { flexDirection: 'row', gap: Spacing.md },
  thumb: { width: 92, height: 92, borderRadius: Radius.md, borderWidth: 1.5, overflow: 'hidden' },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.9,
  },
  buttons: { flexDirection: 'row', gap: Spacing.sm },
});
