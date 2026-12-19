import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { HAZARD_LABEL, HAZARD_LINE, NO_DESTRUCTIVE_TESTS } from '@/lib/safety';
import type { Mineral } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import { GuideLink } from './ui';

export const openSafetyGuide = () => router.push('/safety');

/**
 * Red warning card for hazardous minerals (asbestos / radioactive / toxic). Shown first on a mineral
 * page, and on a result above the Next best test when an asbestos or radioactive mineral is a candidate.
 */
export function HazardCard({ minerals, noTests = true }: { minerals: Mineral[]; noTests?: boolean }) {
  const { colors } = useTheme();
  const shown = minerals.filter((m) => m.hazard !== 'none');
  if (!shown.length) return null;
  const single = shown.length === 1 ? shown[0] : null;
  const title = single
    ? `${HAZARD_LABEL[single.hazard as keyof typeof HAZARD_LABEL]} mineral`
    : `Possible ${[...new Set(shown.map((m) => HAZARD_LABEL[m.hazard as keyof typeof HAZARD_LABEL].toLowerCase()))].join(' or ')} mineral`;
  return (
    <View
      accessibilityRole="alert"
      style={[styles.card, { backgroundColor: colors.dangerBg, borderColor: colors.danger }]}>
      <View style={styles.head}>
        <Ionicons name="warning" size={22} color={colors.danger} />
        <Text style={[styles.title, { color: colors.danger }]}>{title}</Text>
      </View>
      {shown.map((m) => (
        <Text key={m.id} style={[styles.body, { color: colors.text }]}>
          {!single && <Text style={{ fontWeight: '800' }}>{m.name}: </Text>}
          {HAZARD_LINE[m.hazard as keyof typeof HAZARD_LINE]}
        </Text>
      ))}
      {noTests && <Text style={[styles.body, { color: colors.text, fontWeight: '800' }]}>{NO_DESTRUCTIVE_TESTS}</Text>}
      <GuideLink onPress={openSafetyGuide} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: Radius.lg, padding: Spacing.lg, paddingBottom: Spacing.xs, gap: Spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { fontSize: 18, fontWeight: '800', flex: 1 },
  body: { fontSize: 16, lineHeight: 23 },
});
