import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { CrystalHero } from '@/components/mineral-hero';
import { BulletList, Button, Card, Chip, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  CLUE_LABEL,
  cluesOfStep,
  discoveryStats,
  evidenceTable,
  EXTRA_STEPS,
  followTheEvidence,
  formatMysteryNumber,
  formatRangeShort,
  hypothesisOptions,
  mysteryFor,
  mysteryNumber,
  mysteryScore,
  narrowRange,
  PREDICTIONS,
  predictionCorrect,
  saveMysteryPlay,
  scratchOutcome,
  scratchText,
  STEP_INFO,
  stepEvidence,
  stepsUsed,
  TOOLS,
  WEAK_CLUES,
  type ScratchOutcome,
  type StepId,
  type ToolId,
} from '@/lib/discovery';
import { discoveryStyles as ds, EvidenceHeader, EvidenceRowView, FitMark, HYPOTHESIS_LINE, MineralPicker, MysteryHero, ReasonInput } from '@/lib/discovery-ui';
import { kv } from '@/lib/history-kv';
import { getMineral } from '@/lib/minerals';
import { useTheme } from '@/lib/use-theme';

type Phase = 'explore' | 'pick' | 'reveal';
type Scratch = { tool: ToolId; outcome: ScratchOutcome };

export default function MysteryScreen() {
  const params = useLocalSearchParams<{ n?: string }>();
  const { colors } = useTheme();
  const n = Number(params.n) > 0 ? Math.floor(Number(params.n)) : mysteryNumber();
  const target = useMemo(() => mysteryFor(n), [n]);
  const options = useMemo(() => hypothesisOptions(target, n, 5), [target, n]);

  const [phase, setPhase] = useState<Phase>('explore');
  const [ran, setRan] = useState<StepId[]>([]);
  const [predictions, setPredictions] = useState<Partial<Record<StepId, string>>>({});
  const [scratches, setScratches] = useState<Scratch[]>([]);
  const [pickId, setPickId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [result, setResult] = useState<{ score: number; streak: number } | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const title = `Mystery Mineral ${formatMysteryNumber(n)}`;
  const steps = stepsUsed(ran);
  const run = (s: StepId) => setRan((r) => (r.includes(s) ? r : [...r, s]));
  const go = (p: Phase) => {
    setPhase(p);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const scratch = (tool: ToolId) => {
    if (scratches.some((s) => s.tool === tool)) return;
    const outcome = scratchOutcome(target, tool);
    if (!outcome) return;
    setScratches((s) => [...s, { tool, outcome }]);
    run('hardness');
  };

  const predicted = (Object.keys(predictions) as StepId[]).filter((s) => ran.includes(s));
  const predRight = predicted.filter((s) => predictionCorrect(target, s, predictions[s]!)).length;

  async function submit() {
    const pick = getMineral(pickId);
    if (!pick) return;
    const correct = pick.id === target.id;
    const score = mysteryScore(correct, steps);
    let streak = correct ? 1 : 0;
    try {
      const d = await saveMysteryPlay(kv, {
        n,
        mineralId: target.id,
        pickId: pick.id,
        reason: reason.trim() || null,
        correct,
        steps,
        predictions: { right: predRight, total: predicted.length },
        score,
        at: Date.now(),
      });
      streak = discoveryStats(d).streak;
    } catch {
      // History is a bonus; the reveal still works.
    }
    setResult({ score, streak });
    go('reveal');
  }

  // ---------- reveal ----------
  if (phase === 'reveal' && result) {
    const pick = getMineral(pickId)!;
    const correct = pick.id === target.id;
    const clues = ran.flatMap(cluesOfStep);
    const rows = evidenceTable(target, pick, clues, scratches);
    const summary = followTheEvidence(target, pick, rows, options);
    return (
      <ScrollView ref={scrollRef} style={{ backgroundColor: colors.background }} contentContainerStyle={ds.container}>
        <Stack.Screen options={{ title }} />
        <CrystalHero formula={target.formula} color={target.colors[0]} label={`${target.name}, ${target.formula}`} />
        <View style={{ gap: 2 }}>
          <T variant="label">The answer</T>
          <T variant="title">{target.name}</T>
        </View>
        <Card style={{ borderColor: correct ? colors.ok : colors.danger, gap: Spacing.sm }}>
          <View style={ds.row} accessibilityLiveRegion="polite">
            <Ionicons name={correct ? 'checkmark-circle' : 'close-circle'} size={26} color={correct ? colors.ok : colors.danger} />
            <T variant="h2" style={{ flex: 1, color: correct ? colors.ok : colors.danger }}>
              {correct ? 'You discovered it' : `Your pick: ${pick.name}`}
            </T>
          </View>
          <View style={styles.stats}>
            <Stat value={String(result.score)} label="points" />
            <Stat value={String(steps)} label={steps === 1 ? 'step' : 'steps'} />
            <Stat value={predicted.length ? `${predRight}/${predicted.length}` : '—'} label="predictions" />
            <Stat value={String(result.streak)} label="streak" />
          </View>
          {!!reason.trim() && (
            <T muted variant="small">
              Your reason: “{reason.trim()}”
            </T>
          )}
        </Card>

        <Card style={{ gap: 0 }}>
          <T variant="label" style={{ marginBottom: Spacing.sm }}>
            Evidence check
          </T>
          {rows.length ? (
            <>
              <EvidenceHeader columns={correct ? [target.name] : ['Your pick', 'Answer']} />
              {rows.map((r) => (
                <EvidenceRowView
                  key={r.clue}
                  label={CLUE_LABEL[r.clue]}
                  value={r.observed}
                  weak={WEAK_CLUES.includes(r.clue)}
                  marks={correct ? [<FitMark key="p" fit={r.pickFit} />] : [<FitMark key="p" fit={r.pickFit} />, <FitMark key="t" fit={r.truthFit} />]}
                />
              ))}
            </>
          ) : (
            <T muted>You ran no tests.</T>
          )}
        </Card>

        <Card style={{ gap: Spacing.sm, backgroundColor: colors.tealSoft, borderColor: colors.tealSoft }}>
          <View style={ds.row}>
            <Ionicons name="footsteps-outline" size={20} color={colors.teal} />
            <T variant="label" style={{ color: colors.teal }}>
              Follow the evidence
            </T>
          </View>
          <BulletList items={summary} />
        </Card>

        <Button
          title={`Read about ${target.name}`}
          variant="secondary"
          icon={<Ionicons name="book-outline" size={20} color={colors.text} />}
          onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: target.id } })}
        />
        <Button
          title="Try a past mystery"
          icon={<Ionicons name="shuffle" size={20} color={colors.accentText} />}
          onPress={() => router.replace({ pathname: '/discovery/mystery', params: { n: String(pastNumber(n)) } })}
        />
        <Button title="Done" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  // ---------- pick a hypothesis ----------
  if (phase === 'pick') {
    return (
      <ScrollView ref={scrollRef} style={{ backgroundColor: colors.background }} contentContainerStyle={ds.container} keyboardShouldPersistTaps="handled">
        <Stack.Screen options={{ title }} />
        <T variant="title">Your hypothesis</T>
        <T muted>{HYPOTHESIS_LINE}</T>
        <EvidenceSoFar ran={ran} scratches={scratches} target={target} />
        <MineralPicker options={options} selected={pickId} onSelect={(m) => setPickId(m.id)} />
        <ReasonInput value={reason} onChange={setReason} />
        <Button title="Submit" disabled={!pickId} icon={<Ionicons name="flag" size={20} color={colors.accentText} />} onPress={submit} />
        <Button title="Back to the evidence" variant="ghost" onPress={() => go('explore')} />
      </ScrollView>
    );
  }

  // ---------- explore ----------
  const range = narrowRange(scratches);
  return (
    <ScrollView ref={scrollRef} style={{ backgroundColor: colors.background }} contentContainerStyle={ds.container}>
      <Stack.Screen options={{ title }} />
      <MysteryHero number={n} color={ran.includes('look') ? target.colors[0] : undefined} />
      <View style={[ds.row, { justifyContent: 'space-between' }]}>
        <T muted style={{ flex: 1 }}>
          Don&apos;t reveal the answer. Discover it.
        </T>
        <T variant="small" style={{ fontWeight: '800', color: colors.accent }}>
          {steps} {steps === 1 ? 'step' : 'steps'}
        </T>
      </View>

      <StepCard index={1} step="look" ran={ran} predictions={predictions} setPrediction={setPredictions} target={target} onRun={run} />
      <StepCard index={2} step="luster" ran={ran} predictions={predictions} setPrediction={setPredictions} target={target} onRun={run} />
      <StepCard index={3} step="streak" ran={ran} predictions={predictions} setPrediction={setPredictions} target={target} onRun={run} />

      <Card style={{ gap: Spacing.sm }}>
        <StepHead index={4} step="hardness" done={ran.includes('hardness')} />
        {!ran.includes('hardness') && <Predict step="hardness" predictions={predictions} setPrediction={setPredictions} />}
        <View style={ds.chips}>
          {TOOLS.map((t) => {
            const used = scratches.some((s) => s.tool === t.id);
            return <Chip key={t.id} label={t.label} selected={used} onPress={() => scratch(t.id)} />;
          })}
        </View>
        {scratches.length > 0 && (
          <View style={[styles.evidence, { backgroundColor: colors.brandSoft }]} accessibilityLiveRegion="polite">
            {scratches.map((s) => (
              <T key={s.tool} style={{ fontWeight: '600' }}>
                {scratchText(s.tool, s.outcome)}
              </T>
            ))}
            <RangeBar lo={range.lo} hi={range.hi} />
            <T variant="small" style={{ fontWeight: '800' }}>
              Your range: Mohs {formatRangeShort(range)}
            </T>
            <PredictionResult step="hardness" predictions={predictions} target={target} />
          </View>
        )}
      </Card>

      <Card style={{ gap: Spacing.sm }}>
        <View style={ds.row}>
          <Badge text="5" done={EXTRA_STEPS.some((s) => ran.includes(s))} />
          <T variant="h2" style={{ flex: 1 }}>
            Extra tests
          </T>
          <T variant="small" muted>
            Optional
          </T>
        </View>
        {EXTRA_STEPS.map((s) => (
          <ExtraTest key={s} step={s} ran={ran} predictions={predictions} setPrediction={setPredictions} target={target} onRun={run} />
        ))}
      </Card>

      <Button title="I have a hypothesis" icon={<Ionicons name="bulb" size={20} color={colors.accentText} />} onPress={() => go('pick')} />
      <T variant="small" muted style={{ textAlign: 'center' }}>
        Fewer steps, more points. Wrong guesses score 0.
      </T>
    </ScrollView>
  );
}

/** A past mystery number other than `n`. */
function pastNumber(n: number): number {
  const today = mysteryNumber();
  if (today <= 2) return n + 1;
  let k = n;
  while (k === n) k = 1 + Math.floor(Math.random() * (today - 1));
  return k;
}

type StepProps = {
  step: StepId;
  ran: StepId[];
  predictions: Partial<Record<StepId, string>>;
  setPrediction: (f: (p: Partial<Record<StepId, string>>) => Partial<Record<StepId, string>>) => void;
  target: ReturnType<typeof mysteryFor>;
  onRun: (s: StepId) => void;
};

function StepCard({ index, ...p }: StepProps & { index: number }) {
  const done = p.ran.includes(p.step);
  return (
    <Card style={{ gap: Spacing.sm }}>
      <StepHead index={index} step={p.step} done={done} />
      <StepBody {...p} />
    </Card>
  );
}

function ExtraTest(p: StepProps) {
  const { colors } = useTheme();
  const done = p.ran.includes(p.step);
  return (
    <View style={[styles.extra, { borderTopColor: colors.border }]}>
      <View style={ds.row}>
        <T style={{ fontWeight: '800', flex: 1 }}>{STEP_INFO[p.step].title}</T>
        {done && <Ionicons name="checkmark-circle" size={20} color={colors.ok} />}
      </View>
      <StepBody {...p} />
    </View>
  );
}

function StepBody({ step, ran, predictions, setPrediction, target, onRun }: StepProps) {
  const { colors } = useTheme();
  const done = ran.includes(step);
  if (step === 'hardness') return null;
  return (
    <>
      {!done && (
        <>
          <Predict step={step} predictions={predictions} setPrediction={setPrediction} />
          <Button title="Run test" variant="secondary" onPress={() => onRun(step)} />
        </>
      )}
      {done && (
        <View style={[styles.evidence, { backgroundColor: colors.brandSoft }]} accessibilityLiveRegion="polite">
          {stepEvidence(target, step).map((line) => (
            <T key={line} style={{ fontWeight: '600' }}>
              {line}
            </T>
          ))}
          <PredictionResult step={step} predictions={predictions} target={target} />
        </View>
      )}
    </>
  );
}

function StepHead({ index, step, done }: { index: number; step: StepId; done: boolean }) {
  return (
    <View style={{ gap: 2 }}>
      <View style={ds.row}>
        <Badge text={String(index)} done={done} />
        <T variant="h2" style={{ flex: 1 }}>
          {STEP_INFO[step].title}
        </T>
      </View>
      <T muted variant="small">
        {STEP_INFO[step].prompt}
      </T>
    </View>
  );
}

function Badge({ text, done }: { text: string; done: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: done ? colors.ok : colors.surfaceAlt }]}>
      {done ? <Ionicons name="checkmark" size={16} color="#fff" /> : <Text style={{ fontWeight: '800', color: colors.text }}>{text}</Text>}
    </View>
  );
}

function Predict({
  step,
  predictions,
  setPrediction,
}: Pick<StepProps, 'step' | 'predictions' | 'setPrediction'>) {
  const opts = PREDICTIONS[step];
  if (!opts) return null;
  return (
    <View style={{ gap: Spacing.xs }}>
      <T variant="small" muted>
        Predict first (optional)
      </T>
      <View style={ds.chips} accessibilityRole="radiogroup">
        {opts.map((o) => (
          <Chip
            key={o}
            label={o}
            selected={predictions[step] === o}
            onPress={() => setPrediction((p) => ({ ...p, [step]: p[step] === o ? undefined : o }))}
          />
        ))}
      </View>
    </View>
  );
}

function PredictionResult({ step, predictions, target }: Pick<StepProps, 'step' | 'predictions' | 'target'>) {
  const { colors } = useTheme();
  const p = predictions[step];
  if (!p) return null;
  const ok = predictionCorrect(target, step, p);
  return (
    <View style={ds.row}>
      <Ionicons name={ok ? 'checkmark-circle' : 'close-circle'} size={18} color={ok ? colors.ok : colors.danger} />
      <T variant="small" style={{ color: ok ? colors.ok : colors.danger, fontWeight: '700' }}>
        You predicted {p.toLowerCase()}
      </T>
    </View>
  );
}

function RangeBar({ lo, hi }: { lo: number; hi: number }) {
  const { colors } = useTheme();
  const x = (v: number) => `${((v - 1) / 9) * 100}%` as const;
  return (
    <View accessible accessibilityLabel={`Mohs range ${lo} to ${hi}`} style={{ gap: 2, marginTop: Spacing.xs }}>
      <View style={[styles.track, { backgroundColor: colors.surface }]}>
        <View style={[styles.fill, { left: x(lo), width: `${((hi - lo) / 9) * 100}%`, minWidth: 6, backgroundColor: colors.brand }]} />
      </View>
      <View style={[ds.row, { justifyContent: 'space-between' }]}>
        {[1, 10].map((v) => (
          <T key={v} variant="small" muted>
            {v}
          </T>
        ))}
      </View>
    </View>
  );
}

/** Compact recap of what was observed, shown while choosing a hypothesis. */
function EvidenceSoFar({ ran, scratches, target }: { ran: StepId[]; scratches: Scratch[]; target: ReturnType<typeof mysteryFor> }) {
  const { colors } = useTheme();
  const lines = ran.flatMap((s) =>
    s === 'hardness' ? [`Mohs ${formatRangeShort(narrowRange(scratches))}`] : s === 'look' ? stepEvidence(target, s) : [stepEvidence(target, s)[0]],
  );
  if (!lines.length) return <T variant="small" muted>No evidence yet — a pure guess scores, but it&apos;s a gamble.</T>;
  return (
    <View style={[styles.evidence, { backgroundColor: colors.brandSoft }]}>
      <T variant="label">Your evidence</T>
      {lines.map((l) => (
        <T key={l} variant="small" style={{ fontWeight: '600' }}>
          {l}
        </T>
      ))}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text }}>{value}</Text>
      <T variant="small" muted>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  evidence: { borderRadius: Radius.md, padding: Spacing.md, gap: 4 },
  extra: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.sm, gap: Spacing.sm },
  stats: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 5 },
});
