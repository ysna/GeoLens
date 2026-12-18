import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { ResultView } from '@/components/result-view';
import { Button, Card, Disclaimer, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { ApiError, identify } from '@/lib/api';
import { history, newId, saveThumbnail } from '@/lib/history';
import { makeThumbnail, prepareImage } from '@/lib/images';
import { ERROR_MESSAGES } from '@/lib/normalize';
import { cleanObservations } from '@/lib/observations';
import { useSession } from '@/lib/session';
import type { ApiErrorCode, IdentifyResult } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

type State =
  | { kind: 'preparing' }
  | { kind: 'uploading' }
  | { kind: 'done'; result: IdentifyResult; savedId: string | null }
  | { kind: 'error'; code: ApiErrorCode; message: string };

const RETRYABLE: ApiErrorCode[] = ['network', 'timeout', 'upstream', 'rate_limited', 'invalid_response', 'unknown'];

export default function ResultScreen() {
  const { colors } = useTheme();
  const { photos, observations, reset } = useSession();
  const [state, setState] = useState<State>({ kind: 'preparing' });
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const obs = cleanObservations(observations);
    try {
      setState({ kind: 'preparing' });
      if (photos.length === 0) throw new ApiError('bad_request', '사진이 없어요. 먼저 사진을 찍어 주세요.');
      const images = await Promise.all(photos.map(prepareImage));
      if (controller.signal.aborted) return;
      setState({ kind: 'uploading' });
      const result = await identify(images, obs, controller.signal);
      if (controller.signal.aborted) return;

      // 기록 저장 (실패해도 결과는 보여준다)
      let savedId: string | null = null;
      try {
        const id = newId();
        const thumbs = await Promise.all(photos.map(makeThumbnail));
        const thumbnails = thumbs.map((t, i) => saveThumbnail(id, i, t.base64));
        await history.add({ id, createdAt: Date.now(), thumbnails, observations: obs, result });
        savedId = id;
      } catch (e) {
        console.warn('기록 저장 실패', e);
      }
      setState({ kind: 'done', result, savedId });
    } catch (e) {
      if (controller.signal.aborted) return;
      if (e instanceof ApiError) {
        setState({ kind: 'error', code: e.code, message: e.message });
      } else {
        setState({
          kind: 'error',
          code: 'bad_request',
          message: '사진을 준비하지 못했어요. 다른 사진으로 다시 시도해 주세요.',
        });
      }
    }
  }, [photos, observations]);

  useEffect(() => {
    run();
    return () => abortRef.current?.abort();
    // 화면 진입 시 한 번만 실행
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startOver = () => {
    reset();
    router.dismissAll();
  };

  return (
    <>
      <Stack.Screen options={{ title: '감별 결과' }} />
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
        {(state.kind === 'preparing' || state.kind === 'uploading') && (
          <View style={styles.loading} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color={colors.accent} />
            <T variant="h2">{state.kind === 'preparing' ? '사진을 준비하는 중…' : '광물을 살펴보는 중…'}</T>
            <T muted style={{ textAlign: 'center' }}>
              {state.kind === 'uploading'
                ? '보통 10~30초 걸려요. 화면을 닫지 말고 기다려 주세요.'
                : '사진 크기를 줄이고 있어요.'}
            </T>
            <Button title="취소" variant="ghost" onPress={() => router.back()} />
          </View>
        )}

        {state.kind === 'error' && (
          <Card style={{ borderColor: colors.danger }}>
            <T variant="h2">감별하지 못했어요</T>
            <T>{state.message || ERROR_MESSAGES[state.code]}</T>
            {RETRYABLE.includes(state.code) && <Button title="다시 시도" onPress={run} />}
            {state.code === 'bad_request' && (
              <Button title="사진 다시 고르기" variant="secondary" onPress={() => router.dismissAll()} />
            )}
            <Button title="처음으로" variant="ghost" onPress={startOver} />
          </Card>
        )}

        {state.kind === 'done' && (
          <>
            <ResultView result={state.result} images={photos.map((p) => p.uri)} observations={cleanObservations(observations)} />
            <View style={{ gap: Spacing.sm }}>
              <Button title="새 표본 감별하기" onPress={startOver} />
              {!state.result.is_mineral && (
                <Button title="사진 다시 찍기" variant="secondary" onPress={() => router.dismissAll()} />
              )}
              {state.savedId ? (
                <T variant="small" muted style={{ textAlign: 'center' }}>
                  기록 탭에 저장했어요.
                </T>
              ) : (
                <T variant="small" muted style={{ textAlign: 'center' }}>
                  기록 저장에 실패했어요.
                </T>
              )}
            </View>
          </>
        )}

        {state.kind !== 'done' && <Disclaimer />}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
  loading: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxl },
});
