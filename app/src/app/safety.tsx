import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CollectingCard } from '@/components/collecting-card';
import { BulletList, Card, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { SAFETY_GUIDE } from '@/lib/safety';
import { useTheme } from '@/lib/use-theme';

/** Safety guide: short rules for handling and testing specimens. Opened from About and every Safety row. */
export default function SafetyGuideScreen() {
  const { colors } = useTheme();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Safety guide' }} />
      <T muted>Most minerals are safe to hold. A few need care.</T>
      {SAFETY_GUIDE.map((s) => {
        const danger = s.id === 'asbestos' || s.id === 'radioactive' || s.id === 'toxic';
        return (
          <Card key={s.id} style={{ gap: Spacing.sm }}>
            <View style={styles.head} accessibilityRole="header">
              <View style={[styles.icon, { backgroundColor: danger ? colors.dangerBg : colors.brandSoft }]}>
                <Ionicons name={s.icon} size={20} color={danger ? colors.danger : colors.accent} />
              </View>
              <T variant="h2" style={{ flex: 1 }}>
                {s.title}
              </T>
            </View>
            <BulletList items={s.bullets} />
          </Card>
        );
      })}
      <CollectingCard />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
