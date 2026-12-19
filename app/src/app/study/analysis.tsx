import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { notify } from '@/components/study-ui';
import { Button, Card, Chip, Expandable, Section, T } from '@/components/ui';
import { APP_NAME, appVersion } from '@/constants/app-info';
import { Radius, Spacing } from '@/constants/theme';
import { copyText, shareTextFile, type ShareOutcome } from '@/lib/share';
import { buildBackup, study, useStudy } from '@/lib/study';
import {
  accuracyLab,
  analyzeStudy,
  CAVEAT,
  countedLine,
  exclusionLines,
  FINAL_NOT_TESTS,
  formatP,
  LAB_QUESTION,
  labData,
  pct,
  summaryText,
  TEST_TYPE_CAVEAT,
  TESTS_TRUTH_NOTE,
  trialsToCsv,
  type CalibrationRow,
  type GroupRow,
  type LabOptions,
  type Paired,
  type Proportion,
} from '@/lib/study-stats';
import { useTheme } from '@/lib/use-theme';

const stamp = () => new Date().toISOString().slice(0, 10);

const OUTCOME_MSG: Record<ShareOutcome, string> = {
  shared: '',
  downloaded: 'The file was downloaded.',
  copied: 'Sharing is not available here, so the text was copied to the clipboard.',
};

export default function AnalysisScreen() {
  const { colors } = useTheme();
  const { data } = useStudy();
  const [truth, setTruth] = useState<NonNullable<LabOptions['truth']>>('all');
  const [set, setSet] = useState<NonNullable<LabOptions['set']>>('all');
  // Tentative specimens (and anything the filters remove) are left out of every number on this screen.
  const an = useMemo(() => (data ? analyzeStudy(labData(data, { truth, set }).data) : null), [data, truth, set]);
  const lab = useMemo(() => (data ? accuracyLab(data, { truth, set }) : null), [data, truth, set]);
  const [busy, setBusy] = useState<string | null>(null);

  if (!data || !an || !lab) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  const summary = () => summaryText(an, { appVersion: appVersion(), modelNote: data.modelNote }, lab);

  const doShare = async (kind: string, fn: () => Promise<ShareOutcome>) => {
    setBusy(kind);
    try {
      const out = await fn();
      if (OUTCOME_MSG[out]) notify('Done', OUTCOME_MSG[out]);
    } catch {
      notify('Export failed', 'Could not export. Try “Copy summary” instead.');
    } finally {
      setBusy(null);
    }
  };

  const importBackup = async () => {
    setBusy('import');
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets[0]) return;
      const a = res.assets[0];
      const text = Platform.OS === 'web' && a.file ? await a.file.text() : await new File(a.uri).text();
      const before = data.trials.length;
      const next = await study.importBackup(text);
      notify(
        'Backup imported',
        `${next.specimens.length} specimens and ${next.trials.length} trials now (${next.trials.length - before >= 0 ? '+' : ''}${next.trials.length - before} trials). Records with the same id were replaced by the backup.`
      );
    } catch (e) {
      notify('Import failed', e instanceof Error ? e.message : 'Could not read this file.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Accuracy Lab' }} />

      <Card style={{ borderColor: colors.accent }}>
        <T variant="label">Research question</T>
        <T variant="h2">{LAB_QUESTION}</T>
        <T variant="small" muted>
          {lab.nSpecimens} specimens counted · {lab.withTests} with a physical test
        </T>
      </Card>

      <Card style={{ gap: Spacing.sm }}>
        <T variant="small" style={{ fontWeight: '700' }}>
          True identity
        </T>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="True identity filter">
          <Chip label="All non-tentative" selected={truth === 'all'} onPress={() => setTruth('all')} />
          <Chip label="Independent truth only (label or expert)" selected={truth === 'independent'} onPress={() => setTruth('independent')} />
        </View>
        <T variant="small" style={{ fontWeight: '700' }}>
          Specimens
        </T>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Specimen set filter">
          <Chip label="All" selected={set === 'all'} onPress={() => setSet('all')} />
          <Chip label="Evaluation only" selected={set === 'evaluation'} onPress={() => setSet('evaluation')} />
        </View>
      </Card>

      {lab.nSpecimens === 0 ? (
        <T muted>No specimens to count with these filters. Finish at least one trial.</T>
      ) : (
        <>
          <Section label="Top-1, all specimens (95% Wilson CI)">
            <Card>
              <AccRow label="Photo only" x={lab.photo.top1} />
              <AccRow label="Final identification (all specimens)" x={lab.final.top1} />
              <T variant="small" muted>
                Paired: b = {lab.mcnemar.b}, c = {lab.mcnemar.c}, exact McNemar {formatP(lab.mcnemar.p)}.
              </T>
              <T variant="small" style={{ color: colors.confMedium, fontWeight: '700' }}>
                {FINAL_NOT_TESTS}
              </T>
            </Card>
          </Section>

          <Section label={`Specimens with at least one physical test (n=${lab.testedPaired.n})`}>
            <PairedCard x={lab.testedPaired} firstLabel="Photo only" secondLabel="Final" firstShort="Photo" secondShort="Final" />
          </Section>

          <Section label={`Specimens with an observations stage (n=${lab.observedPaired.n})`}>
            <PairedCard
              x={lab.observedPaired}
              firstLabel="Photo only"
              secondLabel="Photo + observations"
              firstShort="Photo"
              secondShort="Obs."
            />
          </Section>

          <Section label="Who is counted">
            <Card style={{ gap: 4 }}>
              <T variant="small" style={{ fontWeight: '700' }}>
                {countedLine(lab.exclusions)}
              </T>
              {exclusionLines(lab.exclusions).map((l) => (
                <T key={l} variant="small">
                  • {l}
                </T>
              ))}
            </Card>
          </Section>

          <Section label="How the true identity is known">
            <Card style={{ gap: 4 }}>
              <View style={styles.table}>
                <Cell head>Label</Cell>
                <Cell head>Expert</Cell>
                <Cell head>Phys. tests</Cell>
                <Cell head>Not recorded</Cell>
              </View>
              <View style={styles.table}>
                <Cell>{lab.basisCounts.label}</Cell>
                <Cell>{lab.basisCounts.expert}</Cell>
                <Cell>{lab.basisCounts.tests}</Cell>
                <Cell>{lab.basisCounts.notRecorded}</Cell>
              </View>
              <T variant="small" muted>
                {TESTS_TRUTH_NOTE} Use “Independent truth only” to leave those out.
              </T>
            </Card>
          </Section>

          <Section label="Top-3 (95% Wilson CI)">
            <Card>
              <AccRow label="Photo only" x={lab.photo.top3} />
              <AccRow label="Final identification (all specimens)" x={lab.final.top3} />
              {lab.observedTop3.n > 0 && (
                <>
                  <T variant="small" muted>
                    With an observations stage (n={lab.observedTop3.n}):
                  </T>
                  <AccRow label="Photo only" x={lab.observedTop3.first} />
                  <AccRow label="Photo + observations" x={lab.observedTop3.second} />
                </>
              )}
            </Card>
          </Section>

          <Section label="Inconclusive (“Not sure yet” or no answer)">
            <Card>
              <AccRow label="Photo only" x={lab.inconclusive.photo} />
              <AccRow label="Final" x={lab.inconclusive.final} />
            </Card>
          </Section>

          <Expandable title="Confusion table" icon="swap-horizontal-outline" summary={`${lab.confusion.length} pairs`}>
            <T variant="small" muted>
              Wrong top-1 answers: true → predicted, count per stage.
            </T>
            <View style={styles.table}>
              <Cell head>True</Cell>
              <Cell head>Predicted</Cell>
              <Cell head narrow>Photo</Cell>
              <Cell head narrow>Final</Cell>
            </View>
            {lab.confusion.length === 0 && <T muted>None</T>}
            {lab.confusion.slice(0, 12).map((c) => (
              <View key={`${c.trueName}-${c.predicted}`} style={styles.table}>
                <Cell>{c.trueName}</Cell>
                <Cell>{`→ ${c.predicted}`}</Cell>
                <Cell narrow>{c.photo}</Cell>
                <Cell narrow>{c.final}</Cell>
              </View>
            ))}
          </Expandable>

          <Expandable title="Accuracy by mineral" icon="diamond-outline" summary={`${lab.byMineral.length} minerals`}>
            <T variant="small" muted>
              Top-1 correct, out of n specimens.
            </T>
            <View style={styles.table}>
              <Cell head>True mineral</Cell>
              <Cell head narrow>n</Cell>
              <Cell head narrow>Photo</Cell>
              <Cell head narrow>Final</Cell>
            </View>
            {lab.byMineral.map((r) => (
              <View key={r.trueName} style={styles.table}>
                <Cell>{r.trueName}</Cell>
                <Cell narrow>{r.n}</Cell>
                <Cell narrow>{r.photoCorrect}</Cell>
                <Cell narrow>{r.finalCorrect}</Cell>
              </View>
            ))}
          </Expandable>

          <Expandable title="Accuracy by test type" icon="flask-outline" summary={`${lab.byTestType.length} tests`}>
            <T variant="small" muted>
              Specimens whose trial used the test. Top-1; fixed = wrong → right, broken = right → wrong.
            </T>
            <View style={styles.table}>
              <Cell head>Test</Cell>
              <Cell head w={24}>n</Cell>
              <Cell head w={44}>Photo</Cell>
              <Cell head w={42}>Final</Cell>
              <Cell head w={40}>Fixed</Cell>
              <Cell head w={48}>Broken</Cell>
            </View>
            {lab.byTestType.length === 0 && <T muted>No tests recorded.</T>}
            {lab.byTestType.map((r) => (
              <View key={r.test} style={styles.table}>
                <Cell>{r.short}</Cell>
                <Cell w={24}>{r.n}</Cell>
                <Cell w={44}>{pct(r.photo.p)}</Cell>
                <Cell w={42}>{pct(r.final.p)}</Cell>
                <Cell w={40}>{r.fixed}</Cell>
                <Cell w={48}>{r.broken}</Cell>
              </View>
            ))}
            <T variant="small" style={{ color: colors.confMedium }}>
              {TEST_TYPE_CAVEAT}
            </T>
          </Expandable>

          <Expandable
            title="Tests to identification"
            icon="footsteps-outline"
            summary={lab.testsToId.mean == null ? undefined : `mean ${lab.testsToId.mean.toFixed(1)}`}>
            <T variant="small" muted>
              Distinct physical tests per specimen (observations + guided tests).
            </T>
            <View style={styles.table}>
              <Cell head>Mean</Cell>
              <Cell head>Median</Cell>
              <Cell head>Mean if right at final</Cell>
            </View>
            <View style={styles.table}>
              <Cell>{lab.testsToId.mean == null ? '–' : lab.testsToId.mean.toFixed(2)}</Cell>
              <Cell>{lab.testsToId.median == null ? '–' : String(lab.testsToId.median)}</Cell>
              <Cell>
                {lab.testsToId.meanWhenFinalCorrect == null
                  ? '–'
                  : `${lab.testsToId.meanWhenFinalCorrect.toFixed(2)} (n=${lab.testsToId.nFinalCorrect})`}
              </Cell>
            </View>
            <View style={styles.table}>
              <Cell head>0 tests</Cell>
              <Cell head>1</Cell>
              <Cell head>2</Cell>
              <Cell head>3+</Cell>
            </View>
            <View style={styles.table}>
              {lab.testsToId.distribution.map((k, i) => (
                <Cell key={i}>{k}</Cell>
              ))}
            </View>
          </Expandable>
        </>
      )}

      {an.nTrials > 0 && (
        <Expandable title="Trial-level details" icon="list-outline" summary={`${an.nTrials} trials`}>
          <T variant="small" muted>
            Every finished trial{an.nUnfinished ? `; ${an.nUnfinished} unfinished not counted` : ''}
            {an.meanTests != null ? ` · mean tests ${an.meanTests.toFixed(2)}` : ''}.
          </T>
          <Section label="Accuracy, all trials (95% Wilson CI)">
            <Card>
              <AccRow label="Photos only · top-1" x={an.photo.top1} />
              <AccRow label="Photos only · top-3" x={an.photo.top3} />
              <AccRow label="After tests · top-1" x={an.final.top1} />
              <AccRow label="After tests · top-3" x={an.final.top3} />
            </Card>
          </Section>

          <Section label="Paired top-1, all trials">
            <Card>
              <View style={styles.table}>
                <Cell head>{''}</Cell>
                <Cell head>After right</Cell>
                <Cell head>After wrong</Cell>
              </View>
              <View style={styles.table}>
                <Cell head>Photos right</Cell>
                <Cell>{an.mcnemar.a}</Cell>
                <Cell>{`b = ${an.mcnemar.b}`}</Cell>
              </View>
              <View style={styles.table}>
                <Cell head>Photos wrong</Cell>
                <Cell>{`c = ${an.mcnemar.c}`}</Cell>
                <Cell>{an.mcnemar.d}</Cell>
              </View>
              <T>
                Exact McNemar test on the {an.mcnemar.b + an.mcnemar.c} discordant trials: two-sided{' '}
                {formatP(an.mcnemar.p)}.
              </T>
              <T variant="small" muted>
                c counts trials the tests fixed, b trials the tests broke. Only these disagreements carry information
                about whether tests change accuracy.
              </T>
            </Card>
          </Section>

          <Section label="Specimen majority (all trials)">
            <Card>
              <AccRow label="Photos only" x={an.specimenLevel.photo} />
              <AccRow label="After tests" x={an.specimenLevel.final} />
              <T variant="small" muted>
                A specimen counts as correct when more than half of its trials were top-1 correct. Trials of the
                same specimen are not independent, so this is the more conservative number.
              </T>
            </Card>
          </Section>

          <Section label="Calibration (by confidence)">
            <Card>
              <T variant="small" muted>
                Photos only
              </T>
              <CalTable rows={an.calibration.photo} />
              <T variant="small" muted>
                After tests
              </T>
              <CalTable rows={an.calibration.final} />
              <T variant="small" muted>
                Well calibrated: “Confident” answers are right more often than “Likely”, and accuracy is close to
                the mean top score.
              </T>
            </Card>
          </Section>

          <Section label="By condition (top-1)">
            <Card>
              <GroupTable title="Lighting" rows={an.byLighting} />
              <GroupTable title="Angle" rows={an.byAngle} />
              <GroupTable title="Background" rows={an.byBackground} />
            </Card>
          </Section>

          <Section label="Most confused (true → predicted)">
            <Card>
              <T variant="small" muted>
                After tests
              </T>
              {an.confusedPairs.final.length === 0 && <T muted>None</T>}
              {an.confusedPairs.final.slice(0, 10).map((c) => (
                <View key={`${c.trueName}-${c.predicted}`} style={styles.table}>
                  <Cell>{c.trueName}</Cell>
                  <Cell>{`→ ${c.predicted}`}</Cell>
                  <Cell narrow>{c.count}</Cell>
                </View>
              ))}
              <T variant="small" muted>
                Photos only
              </T>
              {an.confusedPairs.photo.length === 0 && <T muted>None</T>}
              {an.confusedPairs.photo.slice(0, 10).map((c) => (
                <View key={`${c.trueName}-${c.predicted}`} style={styles.table}>
                  <Cell>{c.trueName}</Cell>
                  <Cell>{`→ ${c.predicted}`}</Cell>
                  <Cell narrow>{c.count}</Cell>
                </View>
              ))}
            </Card>
          </Section>

          <Section label="Confusion list (after tests)">
            <Card>
              {an.confusion.map((e) => (
                <T key={e.trueName} variant="small">
                  <T variant="small" style={{ fontWeight: '700' }}>
                    {e.trueName} ({e.n}):
                  </T>{' '}
                  {e.predicted.map((p) => `${p.name} ${p.count}`).join(', ')}
                </T>
              ))}
            </Card>
          </Section>
        </Expandable>
      )}

      <Card style={{ borderColor: colors.confMedium }}>
        <View style={styles.row}>
          <Ionicons name="information-circle-outline" size={20} color={colors.confMedium} />
          <T variant="label" style={{ color: colors.confMedium }}>
            Read this first
          </T>
        </View>
        <T>{CAVEAT}</T>
      </Card>

      <Section label="Export">
        <Button
          title="Share CSV (one row per trial)"
          loading={busy === 'csv'}
          icon={<Ionicons name="document-text-outline" size={20} color={colors.accentText} />}
          onPress={() => doShare('csv', () => shareTextFile(`geolens-study-${stamp()}.csv`, trialsToCsv(data), 'text/csv'))}
        />
        <Button
          title="Share summary"
          variant="secondary"
          loading={busy === 'summary'}
          onPress={() => doShare('summary', () => shareTextFile(`geolens-study-summary-${stamp()}.txt`, summary(), 'text/plain'))}
        />
        <Button
          title="Copy summary"
          variant="secondary"
          onPress={() =>
            copyText(summary())
              .then(() => notify('Copied', 'The summary is on the clipboard.'))
              .catch(() => undefined)
          }
        />
        <Button
          title="Copy CSV"
          variant="ghost"
          onPress={() =>
            copyText(trialsToCsv(data))
              .then(() => notify('Copied', 'The CSV is on the clipboard.'))
              .catch(() => undefined)
          }
        />
      </Section>

      <Section label="Backup">
        <Button
          title="Export backup (JSON)"
          variant="secondary"
          loading={busy === 'backup'}
          onPress={() =>
            doShare('backup', () =>
              shareTextFile(`geolens-study-backup-${stamp()}.json`, buildBackup(data), 'application/json')
            )
          }
        />
        <Button title="Import backup (JSON)" variant="ghost" loading={busy === 'import'} onPress={importBackup} />
        <T variant="small" muted>
          Backups hold specimens and trials but not photos. Importing merges into this device&apos;s study.
          Study data is never sent to the {APP_NAME} server or with accuracy feedback.
        </T>
      </Section>
    </ScrollView>
  );
}

function AccRow({ label, x }: { label: string; x: Proportion }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.row}>
        <T style={{ flex: 1 }}>{label}</T>
        <T variant="h2" style={{ color: colors.accent }}>
          {pct(x.p)}
        </T>
      </View>
      <CiBar x={x} />
      <T variant="small" muted>
        {x.k}/{x.n} · 95% CI {x.ci ? `${pct(x.ci.low, 1)}–${pct(x.ci.high, 1)}` : '–'}
      </T>
    </View>
  );
}

/** Two methods on the same specimens: both accuracies, the 2×2 table and the exact McNemar test. */
function PairedCard({
  x,
  firstLabel,
  secondLabel,
  firstShort,
  secondShort,
}: {
  x: Paired;
  firstLabel: string;
  secondLabel: string;
  firstShort: string;
  secondShort: string;
}) {
  if (x.n === 0)
    return (
      <Card>
        <T muted>No specimens yet.</T>
      </Card>
    );
  return (
    <Card>
      <AccRow label={firstLabel} x={x.first} />
      <AccRow label={secondLabel} x={x.second} />
      <View>
        <View style={styles.table}>
          <Cell head>{''}</Cell>
          <Cell head>{`${secondShort} right`}</Cell>
          <Cell head>{`${secondShort} wrong`}</Cell>
        </View>
        <View style={styles.table}>
          <Cell head>{`${firstShort} right`}</Cell>
          <Cell>{x.a}</Cell>
          <Cell>{`b = ${x.b}`}</Cell>
        </View>
        <View style={styles.table}>
          <Cell head>{`${firstShort} wrong`}</Cell>
          <Cell>{`c = ${x.c}`}</Cell>
          <Cell>{x.d}</Cell>
        </View>
      </View>
      <T>
        Exact McNemar, {x.b + x.c} discordant: {formatP(x.p)}.
      </T>
      <T variant="small" muted>
        Same {x.n} specimens. c = fixed, b = broken.
      </T>
    </Card>
  );
}

/** Point estimate with its Wilson interval drawn on a 0–100% track. */
function CiBar({ x }: { x: Proportion }) {
  const { colors } = useTheme();
  if (!x.ci || x.p == null) return null;
  return (
    <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]} accessibilityElementsHidden>
      <View
        style={{
          position: 'absolute',
          left: `${x.ci.low * 100}%`,
          width: `${(x.ci.high - x.ci.low) * 100}%`,
          top: 0,
          bottom: 0,
          backgroundColor: `${colors.brand}55`,
          borderRadius: 4,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: `${x.p * 100}%`,
          width: 3,
          marginLeft: -1.5,
          top: -2,
          bottom: -2,
          backgroundColor: colors.brand,
        }}
      />
    </View>
  );
}

function Cell({ children, head, narrow, w }: { children: string | number; head?: boolean; narrow?: boolean; w?: number }) {
  return (
    <View style={w ? { width: w } : narrow ? { width: 46 } : { flex: 1 }}>
      <T variant="small" muted={head} style={head ? { fontWeight: '700' } : undefined}>
        {String(children)}
      </T>
    </View>
  );
}

function CalTable({ rows }: { rows: CalibrationRow[] }) {
  return (
    <View style={{ gap: 2 }}>
      <View style={styles.table}>
        <Cell head>Confidence</Cell>
        <Cell head>n</Cell>
        <Cell head>Accuracy</Cell>
        <Cell head>Mean top score</Cell>
      </View>
      {rows.map((r) => (
        <View key={r.level} style={styles.table}>
          <Cell>{r.level}</Cell>
          <Cell>{r.n}</Cell>
          <Cell>{pct(r.accuracy.p)}</Cell>
          <Cell>{r.meanTopProbability == null ? '–' : r.meanTopProbability.toFixed(0)}</Cell>
        </View>
      ))}
    </View>
  );
}

function GroupTable({ title, rows }: { title: string; rows: GroupRow[] }) {
  return (
    <View style={{ gap: 2 }}>
      <View style={styles.table}>
        <Cell head>{title}</Cell>
        <Cell head>n</Cell>
        <Cell head>Photos</Cell>
        <Cell head>After tests</Cell>
      </View>
      {rows.map((r) => (
        <View key={r.level} style={styles.table}>
          <Cell>{r.level}</Cell>
          <Cell>{r.n}</Cell>
          <Cell>{pct(r.photoTop1.p)}</Cell>
          <Cell>{pct(r.finalTop1.p)}</Cell>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.xl, paddingBottom: Spacing.xxl * 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  table: { flexDirection: 'row', gap: Spacing.sm, paddingVertical: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  track: { height: 10, borderRadius: Radius.sm, overflow: 'visible' },
});
