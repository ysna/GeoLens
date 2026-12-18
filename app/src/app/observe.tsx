import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button, Chip, Section, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  ACID_OPTIONS,
  EMPTY_OBSERVATIONS,
  HARDNESS_OPTIONS,
  MAGNETIC_OPTIONS,
  STREAK_OPTIONS,
  WEIGHT_OPTIONS,
  hasAnyObservation,
} from '@/lib/observations';
import { useSession } from '@/lib/session';
import type { Observations } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

type Field = Exclude<keyof Observations, 'memo'>;

const GROUPS: { key: Field; label: string; hint: string; options: readonly string[] }[] = [
  {
    key: 'streak',
    label: '조흔색',
    hint: '유약 안 바른 타일(욕실 타일 뒷면)에 긁었을 때 남는 가루 색',
    options: STREAK_OPTIONS,
  },
  {
    key: 'hardness',
    label: '긁기 경도',
    hint: '무엇으로 긁혔는지, 또는 무엇을 긁는지',
    options: HARDNESS_OPTIONS,
  },
  { key: 'magnetic', label: '자성', hint: '냉장고 자석을 가까이 대 보세요', options: MAGNETIC_OPTIONS },
  { key: 'weight', label: '무게감', hint: '비슷한 크기의 돌과 비교해서', options: WEIGHT_OPTIONS },
  {
    key: 'acid',
    label: '산 반응',
    hint: '식초나 묽은 염산 한 방울 (보호안경·장갑 착용)',
    options: ACID_OPTIONS,
  },
];

export default function ObserveScreen() {
  const { colors } = useTheme();
  const { observations, setObservations, photos } = useSession();

  const set = (key: keyof Observations, value: string | null) =>
    setObservations({ ...observations, [key]: value });

  const toggle = (key: Field, value: string) =>
    set(key, observations[key] === value ? null : value);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <T muted>
          알고 있는 것만 골라 주세요. 모두 선택 사항이며, 건너뛰어도 사진만으로 감별해요. 다시 누르면 선택이
          해제돼요.
        </T>

        {GROUPS.map((g) => (
          <Section key={g.key} label={g.label}>
            <T variant="small" muted>
              {g.hint}
            </T>
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={g.label}>
              {g.options.map((o) => (
                <Chip key={o} label={o} selected={observations[g.key] === o} onPress={() => toggle(g.key, o)} />
              ))}
            </View>
          </Section>
        ))}

        <Section label="메모">
          <TextInput
            value={observations.memo ?? ''}
            onChangeText={(t) => set('memo', t)}
            placeholder="예: 하천 자갈에서 주움, 손에 잘 묻어남"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={500}
            accessibilityLabel="메모"
            style={[
              styles.memo,
              { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          />
        </Section>

        <View style={{ gap: Spacing.sm }}>
          <Button
            title={hasAnyObservation(observations) ? '감별하기' : '건너뛰고 감별하기'}
            disabled={photos.length === 0}
            onPress={() => router.push('/result')}
          />
          {hasAnyObservation(observations) && (
            <Button
              title="입력 초기화"
              variant="ghost"
              onPress={() => setObservations(EMPTY_OBSERVATIONS)}
            />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.xl, paddingBottom: Spacing.xxl * 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  memo: {
    minHeight: 96,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: 16,
    textAlignVertical: 'top',
  },
});
