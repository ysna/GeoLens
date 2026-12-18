import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { ResultView } from '@/components/result-view';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatDate } from '@/lib/format';
import { history, type HistoryRecord } from '@/lib/history';
import { useTheme } from '@/lib/use-theme';

export default function RecordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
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
    Alert.alert('기록 삭제', '이 기록을 삭제할까요?', [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: doDelete },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: rec ? formatDate(rec.createdAt) : '기록' }} />
      {rec === null && <T>기록을 찾을 수 없어요.</T>}
      {rec && (
        <>
          <ResultView result={rec.result} images={rec.thumbnails} observations={rec.observations} />
          <View>
            <Button title="이 기록 삭제" variant="ghost" onPress={confirmDelete} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
});
