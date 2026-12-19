import Ionicons from '@expo/vector-icons/Ionicons';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { checkLinksFor, formatReference, referencesFor, SOURCES, type SourceScope } from '@/lib/sources';
import { useTheme } from '@/lib/use-theme';

import { Expandable, T } from './ui';

/**
 * Collapsed "Sources" row: the general references (data/sources.json) and, on a mineral page,
 * "check this mineral" links built from its name.
 */
export function SourcesRow({ scope, mineralName, intro }: { scope: SourceScope | 'all'; mineralName?: string; intro?: string }) {
  const refs = referencesFor(scope);
  const checks = mineralName ? checkLinksFor(mineralName) : [];
  if (refs.length === 0 && checks.length === 0) return null;
  return (
    <Expandable title="Sources" icon="library-outline">
      <T variant="small" muted>
        {intro ?? SOURCES.intro}
      </T>
      <View style={{ gap: Spacing.xs }}>
        {refs.map((r) => (
          <ExternalLink key={r.id} text={formatReference(r)} url={r.url} />
        ))}
      </View>
      {checks.length > 0 && (
        <View style={{ gap: Spacing.xs }}>
          <T variant="small" muted style={{ fontWeight: '700' }}>
            Check this mineral
          </T>
          {checks.map((c) => (
            <ExternalLink key={c.url} text={c.label} url={c.url} bold />
          ))}
        </View>
      )}
    </Expandable>
  );
}

function ExternalLink({ text, url, bold }: { text: string; url: string; bold?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={text}
      onPress={() => Linking.openURL(url).catch(() => undefined)}
      style={({ pressed }) => [styles.link, { opacity: pressed ? 0.7 : 1 }]}>
      <T variant="small" style={{ flex: 1, color: colors.accent, fontWeight: bold ? '700' : '400' }}>
        {text}
      </T>
      <Ionicons name="open-outline" size={14} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, minHeight: 36 },
});
