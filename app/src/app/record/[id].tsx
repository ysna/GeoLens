import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { ReportProblem } from '@/components/report-problem';
import { SampleBadge } from '@/components/sample-ui';
import { ResultView } from '@/components/result-view';
import { Button, T } from '@/components/ui';
import { LocalityCard } from '@/components/locality-card';
import { PhotoGallery } from '@/components/photo-gallery';
import { VerdictPanel } from '@/components/verdict-panel';
import { Spacing } from '@/constants/theme';
import { formatDate } from '@/lib/format';
import { history, type HistoryRecord } from '@/lib/history';
import { useSettings } from '@/lib/use-settings';
import { useTheme } from '@/lib/use-theme';
import { saveVerdict } from '@/lib/verdict';

export default function RecordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [settingsValue] = useSettings();
  const [rec, setRec] = useState<HistoryRecord | null | undefined>(undefined);

  useEffect(() => {
    history
      .get(String(id))
      .then(setRec)
      .catch(() => setRec(null));
  }, [id]);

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
          <ResultView
            result={rec.result}
            observations={rec.observations}
            tests={rec.tests}
            photosOnlyTop={rec.photosOnlyTop}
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
