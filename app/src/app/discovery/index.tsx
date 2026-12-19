import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, CoralGradient, T } from '@/components/ui';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { discoveryStats, EMPTY_DISCOVERY, formatMysteryNumber, loadDiscovery, mysteryNumber, playFor, type DiscoveryData } from '@/lib/discovery';
import { discoveryStyles as ds, HYPOTHESIS_LINE } from '@/lib/discovery-ui';
import { kv } from '@/lib/history-kv';
import { useTheme } from '@/lib/use-theme';

export default function DiscoveryHub() {
  const { colors } = useTheme();
  const [data, setData] = useState<DiscoveryData>(EMPTY_DISCOVERY);
  useFocusEffect(
    useCallback(() => {
      loadDiscovery(kv).then(setData).catch(() => {});
    }, []),
  );
  const n = mysteryNumber();
  const today = playFor(data, n);
  const stats = discoveryStats(data);

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={ds.container}>
      <Stack.Screen options={{ title: 'Discovery' }} />
      <View style={styles.hero}>
        <CoralGradient />
        <Ionicons name="search-circle-outline" size={40} color={Palette.light.text} />
        <Text style={styles.heroTitle}>Don&apos;t reveal the answer.{'\n'}Discover it yourself.</Text>
      </View>

      <Card style={{ gap: Spacing.sm }}>
        <T variant="label">Today</T>
        <T variant="h2">Mystery Mineral {formatMysteryNumber(n)}</T>
        <T muted>
          {today ? `Played: ${today.correct ? 'solved' : 'missed'} · ${today.score} points` : 'Run tests, predict, then commit to a hypothesis.'}
        </T>
        <Button
          title={today ? 'Play again' : 'Start'}
          icon={<Ionicons name="play" size={20} color={colors.accentText} />}
          onPress={() => router.push({ pathname: '/discovery/mystery', params: { n: String(n) } })}
        />
      </Card>

      <View style={styles.stats}>
        <Stat value={stats.streak} label="Streak" />
        <Stat value={stats.solved} label="Solved" />
        <Stat value={stats.best} label="Best" />
      </View>

      <Card style={{ gap: Spacing.sm }}>
        <T variant="label">Your own specimen</T>
        <T muted>{HYPOTHESIS_LINE}</T>
        <Button
          title="Guess first, then check"
          variant="secondary"
          icon={<Ionicons name="camera-outline" size={20} color={colors.text} />}
          onPress={() => router.push('/discovery/specimen')}
        />
      </Card>
    </ScrollView>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text }}>{value}</Text>
      <T variant="small" muted>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: Radius.lg + 4, overflow: 'hidden', alignItems: 'center', paddingVertical: Spacing.xl, gap: Spacing.sm },
  heroTitle: { fontSize: 22, fontWeight: '800', textAlign: 'center', color: Palette.light.text, lineHeight: 30 },
  stats: { flexDirection: 'row', gap: Spacing.sm },
  stat: { flex: 1, alignItems: 'center', borderWidth: 1, borderRadius: Radius.lg, paddingVertical: Spacing.md },
});
