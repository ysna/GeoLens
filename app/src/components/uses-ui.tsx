/**
 * "Minerals in everyday life" building blocks: the Minerals-tab entry, theme icon tile,
 * source-mineral chips (link to the encyclopedia) and the compact "Used in" row on mineral pages.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { getMineral } from '@/lib/minerals';
import { usedIn, type UseIcon } from '@/lib/uses';
import { useTheme } from '@/lib/use-theme';

import { T } from './ui';

export function UseIconTile({ icon, size = 44 }: { icon: UseIcon; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.iconTile, { width: size, height: size, backgroundColor: colors.brandSoft }]}>
      <Ionicons name={icon} size={Math.round(size * 0.5)} color={colors.accent} />
    </View>
  );
}

/** Minerals tab: one row into the hub. */
export function UsesEntry() {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Everyday minerals. Phones, EVs, buildings and more"
      onPress={() => router.push('/uses')}
      style={({ pressed }) => [styles.entry, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}>
      <UseIconTile icon="phone-portrait-outline" size={36} />
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: '800' }}>Everyday minerals</T>
        <T variant="small" muted numberOfLines={1}>
          Phones, EVs, buildings and more
        </T>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

/** Tappable chips, one per source mineral, opening its encyclopedia page. */
export function MineralChips({ ids }: { ids: string[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {ids.map((id) => {
        const m = getMineral(id);
        if (!m) return null;
        return (
          <Pressable
            key={id}
            accessibilityRole="link"
            accessibilityLabel={`${m.name}. Open in the encyclopedia`}
            hitSlop={6}
            onPress={() => router.push({ pathname: '/mineral/[id]', params: { id } })}
            style={({ pressed }) => [styles.chip, { backgroundColor: colors.tealSoft, opacity: pressed ? 0.7 : 1 }]}>
            <Text style={[styles.chipText, { color: colors.teal }]}>{m.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Mineral page: "Used in" with one chip per theme. Renders nothing when the mineral has no listed use. */
export function UsedInRow({ mineralId }: { mineralId: string }) {
  const { colors } = useTheme();
  const uses = usedIn(mineralId);
  if (!uses.length) return null;
  return (
    <View style={[styles.usedIn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.usedHead}>
        <View style={[styles.smallIcon, { backgroundColor: colors.brandSoft }]}>
          <Ionicons name="construct-outline" size={18} color={colors.accent} />
        </View>
        <Text style={[styles.usedTitle, { color: colors.text }]}>Used in</Text>
      </View>
      <View style={styles.chips}>
        {uses.map(({ theme, materials }) => (
          <Pressable
            key={theme.id}
            accessibilityRole="button"
            accessibilityLabel={`${theme.title}: ${materials.join(', ')}`}
            hitSlop={4}
            onPress={() => router.push({ pathname: '/uses/[id]', params: { id: theme.id } })}
            style={({ pressed }) => [styles.useChip, { backgroundColor: colors.surfaceAlt, opacity: pressed ? 0.7 : 1 }]}>
            <Ionicons name={theme.icon} size={16} color={colors.accent} />
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>
              {theme.short}
              <Text style={{ color: colors.textMuted, fontWeight: '400' }}> · {materials[0]}</Text>
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Numbered discussion questions for classroom use. */
export function DiscussCard({ questions }: { questions: string[] }) {
  const { colors } = useTheme();
  if (!questions.length) return null;
  return (
    <View style={[styles.discuss, { backgroundColor: colors.surface, borderColor: colors.teal }]}>
      <View style={styles.usedHead}>
        <Ionicons name="chatbubbles-outline" size={20} color={colors.teal} />
        <T variant="label" style={{ color: colors.teal }}>
          Discuss in class
        </T>
      </View>
      {questions.map((q, i) => (
        <View key={i} style={styles.q}>
          <Text style={[styles.qNum, { color: colors.teal, backgroundColor: colors.tealSoft }]}>{i + 1}</Text>
          <T style={{ flex: 1 }} selectable>
            {q}
          </T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  discuss: { borderWidth: 2, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md },
  q: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  qNum: { width: 26, height: 26, borderRadius: 13, textAlign: 'center', lineHeight: 26, fontWeight: '800', fontSize: 14, overflow: 'hidden' },
  iconTile: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    minHeight: 60,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { minHeight: 40, paddingHorizontal: Spacing.md, borderRadius: 999, justifyContent: 'center' },
  chipText: { fontSize: 14, fontWeight: '700' },
  usedIn: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  usedHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  smallIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  usedTitle: { fontSize: 16, fontWeight: '700' },
  useChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: TapTarget - 8,
    paddingHorizontal: Spacing.md,
    borderRadius: 999,
    maxWidth: '100%',
  },
});
