import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { formatMysteryNumber, mysteryNumber } from '@/lib/discovery';
import { formatFormula } from '@/lib/formula';
import { LESSONS } from '@/lib/lessons';
import { LOOKALIKE_SETS } from '@/lib/lookalikes';
import { MISSIONS } from '@/lib/missions';
import { formatRange, MINERALS, searchMinerals } from '@/lib/minerals';
import { useMissionsDone } from '@/lib/use-missions';
import { useTheme } from '@/lib/use-theme';

type Topic = { key: string; title: string; sub: string; icon: keyof typeof Ionicons.glyphMap; href: Href };

function topics(): Topic[] {
  return [
    {
      key: 'mystery',
      title: `Mystery mineral ${formatMysteryNumber(mysteryNumber())}`,
      sub: "Today's puzzle. Discover it.",
      icon: 'help-circle-outline',
      href: '/discovery',
    },
    { key: 'quiz', title: 'Quiz', sub: '10 quick questions', icon: 'school-outline', href: '/quiz' },
    {
      key: 'lookalikes',
      title: 'Look-alikes',
      sub: `${LOOKALIKE_SETS.length} easy mix-ups`,
      icon: 'git-compare-outline',
      href: '/lookalikes',
    },
    { key: 'uses', title: 'Everyday minerals', sub: 'Phones, EVs, rare earths', icon: 'phone-portrait-outline', href: '/uses' },
    { key: 'near', title: 'Near you', sub: 'Minerals in your state', icon: 'navigate-outline', href: '/near' },
  ];
}

const LESSONS_TOPIC: Topic = {
  key: 'lessons',
  title: 'Lessons',
  sub: `${LESSONS.length} free classroom lessons`,
  icon: 'easel-outline',
  href: '/lessons',
};

/** Learn tab: search the encyclopedia, topic cards (Mystery, 2x2 grid, Field missions), then every mineral A–Z. */
export default function LearnScreen() {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const results = useMemo(() => searchMinerals(q), [q]);
  const cards = useMemo(topics, []);
  const [done] = useMissionsDone();
  const finished = done.filter((id) => MISSIONS.some((m) => m.id === id)).length;
  const missions: Topic = {
    key: 'missions',
    title: 'Field missions',
    sub: finished ? `${finished} of ${MISSIONS.length} done · photos only` : `${MISSIONS.length} outdoor tasks · photos only`,
    icon: 'compass-outline',
    href: '/missions',
  };

  const header = q ? (
    <T variant="small" muted style={{ paddingBottom: Spacing.xs }}>
      {`${results.length} ${results.length === 1 ? 'result' : 'results'}`}
    </T>
  ) : (
    <View style={{ gap: Spacing.md, paddingBottom: Spacing.xs }}>
      <TopicCard topic={cards[0]} wide />
      <View style={styles.grid}>
        {cards.slice(1).map((c) => (
          <TopicCard key={c.key} topic={c} />
        ))}
      </View>
      <TopicCard topic={missions} wide />
      <TopicCard topic={LESSONS_TOPIC} wide />
      <View style={styles.allHead}>
        <T variant="label">All minerals ({MINERALS.length})</T>
        <T variant="small" muted>
          A–Z · works offline
        </T>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="search" size={20} color={colors.textMuted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search minerals (e.g. quartz)"
          placeholderTextColor={colors.textMuted}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          accessibilityLabel="Search minerals"
          style={[styles.input, { color: colors.text }]}
        />
        {!!q && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => setQ('')}>
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      <FlatList
        data={results}
        keyExtractor={(m) => m.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.sm }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <T muted style={{ textAlign: 'center', marginTop: Spacing.xl }}>
            No minerals match that search.
          </T>
        }
        renderItem={({ item: m }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${m.name}, ${m.formula}`}
            onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: m.id } })}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
            ]}>
            <View style={{ flex: 1 }}>
              <T variant="h2">{m.name}</T>
              <T variant="small" muted numberOfLines={1}>
                <T variant="small" style={{ fontWeight: '700' }} muted>
                  {formatFormula(m.formula)}
                </T>
                {m.aliases.length ? ` · ${m.aliases.slice(0, 3).join(', ')}` : ''}
              </T>
            </View>
            <T variant="small" muted>
              H {formatRange(m.mohs_min, m.mohs_max)}
            </T>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      />
    </View>
  );
}

function TopicCard({ topic, wide }: { topic: Topic; wide?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${topic.title}. ${topic.sub}`}
      onPress={() => router.push(topic.href)}
      style={({ pressed }) => [
        wide ? styles.wide : styles.card,
        { backgroundColor: wide ? colors.brandSoft : colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
      ]}>
      <View style={[styles.icon, { backgroundColor: wide ? colors.surface : colors.brandSoft }]}>
        <Ionicons name={topic.icon} size={26} color={colors.accent} />
      </View>
      <View style={wide ? { flex: 1 } : undefined}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {topic.title}
        </Text>
        <T variant="small" muted numberOfLines={2}>
          {topic.sub}
        </T>
      </View>
      {wide && <Ionicons name="chevron-forward" size={22} color={colors.textMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    margin: Spacing.lg,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    minHeight: 52,
  },
  input: { flex: 1, fontSize: 17, paddingVertical: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  wide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    minHeight: 96,
  },
  card: {
    flexBasis: '46%',
    flexGrow: 1,
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    minHeight: 132,
  },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800' },
  allHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    minHeight: 72,
  },
});
