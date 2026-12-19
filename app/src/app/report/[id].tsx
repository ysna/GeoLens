import Ionicons from '@expo/vector-icons/Ionicons';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as Print from 'expo-print';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { SampleBadge } from '@/components/sample-ui';
import { Button, Card, T } from '@/components/ui';
import { Radius, Spacing, TapTarget } from '@/constants/theme';
import {
  appendLine,
  buildReport,
  defaultQuestion,
  evidenceSummary,
  hypothesisFromGuess,
  isEmbeddableImage,
  limitationSuggestions,
  loadDraft,
  MAX_FIELD,
  nextQuestionSuggestion,
  PROMPTS,
  REPORT_MOTTO,
  reportHtml,
  saveDraft,
  SECTIONS,
  type DraftField,
  type ReportDraft,
} from '@/lib/discovery-report';
import { loadDiscovery } from '@/lib/discovery';
import { history, type HistoryRecord } from '@/lib/history';
import { kv } from '@/lib/history-kv';
import { getMineral } from '@/lib/minerals';
import { useTheme } from '@/lib/use-theme';

/** Read stored thumbnails as data: URIs so the PDF carries them. Unreadable ones are skipped. */
async function photoData(uris: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const uri of uris.slice(0, 3)) {
    if (isEmbeddableImage(uri)) {
      out.push(uri);
      continue;
    }
    if (Platform.OS === 'web') continue;
    try {
      out.push(`data:image/jpeg;base64,${await new File(uri).base64()}`);
    } catch {
      // omit this photo
    }
  }
  return out;
}

/** Discovery report: the student writes their own thinking; GeoLens adds its prediction and the evidence. */
export default function ReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [rec, setRec] = useState<HistoryRecord | null | undefined>(undefined);
  const [photos, setPhotos] = useState<string[]>([]);
  const [draft, setDraft] = useState<ReportDraft>({});
  const [showSummary, setShowSummary] = useState(false);
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      const r = await history.get(String(id));
      setRec(r);
      if (!r) return;
      const saved = await loadDraft(kv, r.id).catch(() => null);
      if (saved) {
        setDraft(saved);
      } else {
        // First time: the question is editable; the hypothesis is prefilled only from the student's own guess.
        const own = (await loadDiscovery(kv)).own.find((o) => o.recordId === r.id);
        const m = own ? getMineral(own.hypothesisId) : undefined;
        setDraft({
          question: defaultQuestion(r),
          hypothesis: m ? hypothesisFromGuess({ name: m.name, reason: own?.reason ?? null }) : '',
        });
      }
      loaded.current = true;
      setPhotos(await photoData(r.thumbnails));
    })().catch(() => setRec(null));
  }, [id]);

  // Save the draft on this device shortly after each change.
  useEffect(() => {
    if (!loaded.current || !rec) return;
    const t = setTimeout(() => saveDraft(kv, rec.id, draft).catch(() => undefined), 400);
    return () => clearTimeout(t);
  }, [draft, rec]);

  const report = useMemo(() => (rec ? buildReport(rec, { draft, photos }) : null), [rec, draft, photos]);
  const limits = useMemo(() => (rec ? limitationSuggestions(rec) : []), [rec]);
  const nextQ = useMemo(() => (rec ? nextQuestionSuggestion(rec) : null), [rec]);
  const summary = useMemo(() => (rec ? evidenceSummary(rec) : ''), [rec]);
  const hasPlace = !!rec?.locality || !!rec?.coords;
  const set = (k: DraftField, v: string) => setDraft((d) => ({ ...d, [k]: v }));

  const exportPdf = async () => {
    if (!report) return;
    const html = reportHtml(report);
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        const w = (globalThis as { open?: (u: string) => Window | null }).open?.('');
        if (w) {
          w.document.write(html);
          w.document.close();
          w.focus();
          w.print();
        }
        return;
      }
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'My Discovery Report' });
      } else {
        await Print.printAsync({ uri });
      }
    } catch {
      Alert.alert('Export failed', 'Could not create the PDF. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (rec === undefined) return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  if (!rec || !report) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <T>Entry not found.</T>
      </View>
    );
  }

  const input = (k: DraftField, opts: { lines?: number; label?: string; placeholder?: string } = {}) => (
    <TextInput
      value={draft[k] ?? ''}
      onChangeText={(v) => set(k, v)}
      placeholder={opts.placeholder ?? PROMPTS[k as keyof typeof PROMPTS]}
      placeholderTextColor={colors.textMuted}
      multiline={(opts.lines ?? 3) > 1}
      maxLength={k === 'question' ? 200 : MAX_FIELD}
      accessibilityLabel={opts.label ?? k}
      style={[
        styles.input,
        { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
        (opts.lines ?? 3) > 1 && { minHeight: 24 * (opts.lines ?? 3) + 20, textAlignVertical: 'top', paddingTop: Spacing.sm },
      ]}
    />
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Stack.Screen options={{ title: 'Discovery report' }} />
        <View style={{ gap: 2 }}>
          {rec?.sample && <SampleBadge />}
          <T variant="h2" style={{ color: colors.accent }}>
            {report.title}
          </T>
          <T variant="small" muted>
            {report.date} · Saved on this device. Blank boxes print as lines.
          </T>
        </View>

        <Part n={1} title={SECTIONS[0]}>
          {input('question', { lines: 1, label: 'Research question', placeholder: defaultQuestion(rec) })}
        </Part>

        <Part n={2} title={SECTIONS[1]}>
          {input('hypothesis', { label: 'My initial hypothesis' })}
        </Part>

        <Part n={3} title={SECTIONS[2]} auto>
          {report.prediction.length === 0 && <T muted>No photo-only prediction recorded.</T>}
          {report.prediction.map((c, i) => (
            <T key={`${c.name}-${i}`}>
              {i + 1}. <T style={{ fontWeight: '700' }}>{c.name}</T>
            </T>
          ))}
          <T variant="small" muted>
            From the photo alone, before any test.
          </T>
        </Part>

        <Part n={4} title={SECTIONS[3]} auto>
          {report.photos.length > 0 && (
            <View style={styles.photos}>
              {report.photos.map((p, i) => (
                <Image key={i} source={{ uri: p }} style={styles.photo} contentFit="cover" accessibilityLabel={`Specimen photo ${i + 1}`} />
              ))}
            </View>
          )}
          {report.observations.length === 0 && (
            <T variant="small" muted>
              No observations or tests recorded.
            </T>
          )}
          {report.observations.map((o, i) => (
            <View key={`${o.property}-${i}`} style={[styles.tr, { borderColor: colors.border }]}>
              <T variant="small" muted style={{ flex: 1 }}>
                {o.property}
              </T>
              <T variant="small" style={{ flex: 1, fontWeight: '700' }}>
                {o.result}
              </T>
            </View>
          ))}
          {input('observationNotes', { lines: 2, label: 'My notes on the evidence' })}
        </Part>

        <Part n={5} title={SECTIONS[4]}>
          {input('revised', { label: 'Revised hypothesis' })}
        </Part>

        <Part n={6} title={SECTIONS[5]}>
          {input('claim', { lines: 1, label: 'Claim' })}
          {input('evidence', { lines: 3, label: 'Evidence' })}
          {input('reasoning', { lines: 3, label: 'Reasoning' })}
          {!showSummary ? (
            <Button title="Show the evidence summary" variant="ghost" onPress={() => setShowSummary(true)} />
          ) : (
            <View style={[styles.helper, { backgroundColor: colors.surfaceAlt }]}>
              <T variant="small" muted>
                GeoLens&apos;s summary (optional):
              </T>
              <T variant="small">{summary}</T>
              <Button title="Add to my Evidence" variant="secondary" onPress={() => set('evidence', appendLine(draft.evidence, summary))} />
            </View>
          )}
        </Part>

        <Part n={7} title={SECTIONS[6]}>
          {input('limitations', { lines: 2, label: 'Limitations' })}
          <SuggestionChips items={limits} onAdd={(s) => set('limitations', appendLine(draft.limitations, s))} />
        </Part>

        <Part n={8} title={SECTIONS[7]}>
          {input('nextQuestion', { lines: 2, label: 'My next question' })}
          {!!nextQ && <SuggestionChips items={[nextQ]} onAdd={(s) => set('nextQuestion', appendLine(draft.nextQuestion, s))} />}
        </Part>

        {hasPlace && (
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: !!draft.includePlace }}
            onPress={() => setDraft((d) => ({ ...d, includePlace: !d.includePlace }))}
            style={styles.row}>
            <T style={{ flex: 1, fontWeight: '700' }}>Include place</T>
            <Switch value={!!draft.includePlace} onValueChange={(v) => setDraft((d) => ({ ...d, includePlace: v }))} />
          </Pressable>
        )}

        <Button
          title={Platform.OS === 'web' ? 'Print or save as PDF' : 'Export PDF'}
          loading={busy}
          icon={<Ionicons name="document-outline" size={20} color={colors.accentText} />}
          onPress={exportPdf}
        />
        <T variant="small" muted style={{ textAlign: 'center' }}>
          {REPORT_MOTTO} Place is left out unless you turn it on.
        </T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Part({ n, title, auto, children }: { n: number; title: string; auto?: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <Card style={{ gap: Spacing.sm }}>
      <View style={styles.row2}>
        <View style={[styles.num, { backgroundColor: colors.accent }]}>
          <T variant="small" style={{ color: colors.accentText, fontWeight: '800' }}>
            {n}
          </T>
        </View>
        <T style={{ fontWeight: '800', flex: 1 }}>{title}</T>
        {auto && (
          <T variant="small" muted>
            from GeoLens
          </T>
        )}
      </View>
      {children}
    </Card>
  );
}

function SuggestionChips({ items, onAdd }: { items: string[]; onAdd: (s: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {items.map((s) => (
        <Pressable
          key={s}
          accessibilityRole="button"
          accessibilityLabel={`Add: ${s}`}
          onPress={() => onAdd(s)}
          style={({ pressed }) => [styles.chip, { borderColor: colors.border, backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}>
          <Ionicons name="add" size={16} color={colors.accent} />
          <T variant="small" style={{ flexShrink: 1 }}>
            {s}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  input: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, minHeight: TapTarget, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: TapTarget },
  row2: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  photos: { flexDirection: 'row', gap: Spacing.sm },
  photo: { width: 96, height: 96, borderRadius: Radius.md },
  tr: { flexDirection: 'row', gap: Spacing.sm, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  helper: { borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    minHeight: TapTarget,
    maxWidth: '100%',
  },
});
