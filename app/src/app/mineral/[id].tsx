import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BulletList, Card, PropertyGrid, SafetyBanner, Section, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatRange, getMineral } from '@/lib/minerals';
import { useTheme } from '@/lib/use-theme';

export default function MineralScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const m = getMineral(String(id));

  if (!m) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: '도감' }} />
        <T>도감에 없는 광물이에요.</T>
      </View>
    );
  }

  const warnings = [
    m.toxic ? '독성이 있을 수 있어요. 맨손으로 오래 만지거나 가루를 흡입하지 마세요.' : '',
    m.radioactive ? '방사성 광물이에요. 실내 보관을 피하고 만진 뒤 손을 씻으세요.' : '',
    m.safety_note,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: m.name_ko }} />
      <View>
        <T variant="label">{m.class}</T>
        <T variant="title">{m.name_ko}</T>
        <T muted>
          {m.name_en}
          {m.aliases_ko?.length ? ` · ${m.aliases_ko.join(', ')}` : ''}
        </T>
      </View>

      <SafetyBanner text={warnings} />

      {!!m.description && <T selectable>{m.description}</T>}

      <Card>
        <PropertyGrid
          items={[
            { label: '화학식', value: m.formula },
            { label: '모스 경도', value: formatRange(m.mohs_min, m.mohs_max) },
            { label: '조흔색', value: m.streak },
            { label: '광택', value: m.luster },
            { label: '결정계', value: m.crystal_system },
            { label: '비중', value: formatRange(m.density_min, m.density_max) },
            { label: '쪼개짐', value: m.cleavage },
            { label: '자성', value: m.magnetic ? '있음' : '없음' },
            { label: '산 반응', value: m.acid_reaction },
            { label: '색', value: (m.colors ?? []).join(', ') },
          ]}
        />
      </Card>

      {m.tests?.length > 0 && (
        <Section label="구별 시험">
          <BulletList items={m.tests} />
        </Section>
      )}
      {m.korea_localities?.length > 0 && (
        <Section label="국내 산지">
          <BulletList items={m.korea_localities} />
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
});
