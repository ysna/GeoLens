import Ionicons from '@expo/vector-icons/Ionicons';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as Print from 'expo-print';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { Button, Card, T } from '@/components/ui';
import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { buildReport, defaultQuestion, isEmbeddableImage, reportHtml } from '@/lib/discovery-report';
import { history, type HistoryRecord } from '@/lib/history';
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

/** My Discovery Report: one-page student report from a Notebook record, exported as PDF. */
export default function ReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [rec, setRec] = useState<HistoryRecord | null | undefined>(undefined);
  const [photos, setPhotos] = useState<string[]>([]);
  const [question, setQuestion] = useState('');
  const [includePlace, setIncludePlace] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    history
      .get(String(id))
      .then(async (r) => {
        setRec(r);
        if (r) {
          setQuestion(defaultQuestion(r));
          setPhotos(await photoData(r.thumbnails));
        }
      })
      .catch(() => setRec(null));
  }, [id]);

  const report = useMemo(() => (rec ? buildReport(rec, { question, includePlace, photos }) : null), [rec, question, includePlace, photos]);
  const hasPlace = !!rec?.locality || !!rec?.coords;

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

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Discovery report' }} />

      <Card style={{ gap: Spacing.sm }}>
        <T variant="label">Research question</T>
        <TextInput
          value={question}
          onChangeText={setQuestion}
          maxLength={200}
          accessibilityLabel="Research question"
          style={[styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: colors.border }]}
        />
        {hasPlace && (
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: includePlace }}
            onPress={() => setIncludePlace((v) => !v)}
            style={styles.row}>
            <T style={{ flex: 1, fontWeight: '700' }}>Include place</T>
            <Switch value={includePlace} onValueChange={setIncludePlace} />
          </Pressable>
        )}
      </Card>

      <View style={[styles.paper, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityLabel="Report preview">
        <T variant="h2" style={{ color: colors.accent }}>
          {report.title}
        </T>
        <T variant="small" muted>
          {report.date}
          {report.place ? ` · ${report.place}` : ''}
        </T>
        {report.photos.length > 0 && (
          <View style={styles.photos}>
            {report.photos.map((p, i) => (
              <Image key={i} source={{ uri: p }} style={styles.photo} contentFit="cover" accessibilityLabel={`Specimen photo ${i + 1}`} />
            ))}
          </View>
        )}
        <Part label="Research question" text={report.question} />
        <Part label="Initial hypothesis" text={report.hypothesis} />
        <T variant="label">Observations</T>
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
        <View style={[styles.concl, { borderColor: report.tentative ? colors.confMedium : colors.confHigh }]}>
          <T variant="label">Conclusion</T>
          <T>{report.conclusion}</T>
          <T variant="small" muted>
            How I know: {report.basis}
          </T>
        </View>
        {!!report.further && <Part label="Further question" text={report.further} />}
      </View>

      <Button
        title={Platform.OS === 'web' ? 'Print or save as PDF' : 'Export PDF'}
        loading={busy}
        icon={<Ionicons name="document-outline" size={20} color={colors.accentText} />}
        onPress={exportPdf}
      />
      <T variant="small" muted style={{ textAlign: 'center' }}>
        Place is left out unless you turn it on.
      </T>
    </ScrollView>
  );
}

function Part({ label, text }: { label: string; text: string }) {
  return (
    <View style={{ gap: 2 }}>
      <T variant="label">{label}</T>
      <T>{text}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  input: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, minHeight: TapTarget, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: TapTarget },
  paper: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.sm },
  photos: { flexDirection: 'row', gap: Spacing.sm },
  photo: { width: 96, height: 96, borderRadius: Radius.md },
  tr: { flexDirection: 'row', gap: Spacing.sm, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  concl: { borderLeftWidth: 4, paddingLeft: Spacing.md, gap: 2, marginTop: Spacing.xs },
});
