import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { REPO_URL, appVersion } from '@/constants/app-info';
import { Spacing, TapTarget } from '@/constants/theme';
import { issueUrl, reportText, type ReportContext } from '@/lib/report';
import { copyText } from '@/lib/share';
import { useTheme } from '@/lib/use-theme';

import { T } from './ui';

/**
 * Small "Report a problem" link. Opens a prefilled GitHub issue, with "Copy report text" as the
 * fallback. Sends nothing by itself; the report holds no photos or location.
 */
export function ReportProblem(props: Omit<ReportContext, 'appVersion' | 'platform'>) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!REPO_URL) return null;
  const ctx: ReportContext = { ...props, appVersion: appVersion(), platform: Platform.OS };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel="Report a problem"
        onPress={() => setOpen((v) => !v)}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
        <Ionicons name="flag-outline" size={16} color={colors.textMuted} />
        <T variant="small" muted style={{ fontWeight: '700' }}>
          Report a problem
        </T>
      </Pressable>
      {open && (
        <View style={styles.actions}>
          <Action
            icon="logo-github"
            label="Open GitHub issue"
            onPress={() => Linking.openURL(issueUrl(ctx)).catch(() => undefined)}
          />
          <Action
            icon={copied ? 'checkmark' : 'copy-outline'}
            label={copied ? 'Copied' : 'Copy report text'}
            onPress={() =>
              copyText(reportText(ctx))
                .then(() => setCopied(true))
                .catch(() => undefined)
            }
          />
        </View>
      )}
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.action, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
      <Ionicons name={icon} size={16} color={colors.accent} />
      <T variant="small" style={{ color: colors.accent, fontWeight: '700' }}>
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: TapTarget, paddingHorizontal: Spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.sm },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.md,
    minHeight: 40,
  },
});
