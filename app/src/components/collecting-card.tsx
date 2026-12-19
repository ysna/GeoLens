/**
 * "Can I collect here?" — rules by US land type. Never claims to know the user's exact spot.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing, TapTarget } from '@/constants/theme';
import {
  COLLECTING_CAVEAT,
  COLLECTING_RULES,
  LAND_STATUS_MAP_URL,
  LEAVE_NO_TRACE,
  VERDICT_LABEL,
  type Verdict,
} from '@/lib/collecting';
import { useTheme } from '@/lib/use-theme';

import { Card, T, Tag } from './ui';

const open = (url: string) => Linking.openURL(url).catch(() => undefined);

export function CollectingCard() {
  const { colors } = useTheme();
  const [more, setMore] = useState(false);
  const tone = (v: Verdict) => (v === 'no' ? colors.danger : v === 'limited' ? colors.confMedium : colors.confLow);
  const rules = more ? COLLECTING_RULES : COLLECTING_RULES.filter((r) => ['nps', 'blm', 'usfs', 'private'].includes(r.id));

  return (
    <Card style={{ gap: Spacing.sm }}>
      <View style={styles.row} accessibilityRole="header">
        <View style={[styles.icon, { backgroundColor: colors.brandSoft }]}>
          <Ionicons name="hand-left-outline" size={20} color={colors.accent} />
        </View>
        <T variant="h2" style={{ flex: 1 }}>
          Can I collect here?
        </T>
      </View>
      <T variant="small" muted>
        It depends on who manages the land. This app can't tell which land you're on.
      </T>

      {rules.map((r) => (
        <View key={r.id} style={styles.rule}>
          <View style={styles.row}>
            <T style={{ fontWeight: '700', flex: 1 }}>{r.land}</T>
            <Tag label={VERDICT_LABEL[r.verdict]} color={tone(r.verdict)} />
          </View>
          {(more || r.verdict !== 'ask') && (
            <T variant="small" muted>
              {r.text}
            </T>
          )}
          {more &&
            r.details?.map((d) => (
              <T key={d} variant="small" muted>
                {'• '}
                {d}
              </T>
            ))}
          {more && (!!r.cite || !!r.url) && (
            <View style={styles.row}>
              {!!r.cite && (
                <T variant="small" muted style={{ flex: 1 }}>
                  {r.cite}
                </T>
              )}
              {!!r.url && <LinkText label="Official page" onPress={() => open(r.url)} />}
            </View>
          )}
          {more && !!r.links?.length && (
            <View style={[styles.row, { flexWrap: 'wrap', columnGap: Spacing.md }]}>
              {r.links.map((l) => (
                <LinkText key={l.url} label={l.label} onPress={() => open(l.url)} />
              ))}
            </View>
          )}
        </View>
      ))}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: more }}
        onPress={() => setMore((m) => !m)}
        style={({ pressed }) => [styles.link, { opacity: pressed ? 0.7 : 1 }]}>
        <Ionicons name={more ? 'chevron-up' : 'chevron-down'} size={18} color={colors.accent} />
        <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '700' }}>{more ? 'Show less' : 'All land types & sources'}</Text>
      </Pressable>

      {more && <LinkText icon="map-outline" label="Who manages this land? (USGS map)" onPress={() => open(LAND_STATUS_MAP_URL)} />}

      <T variant="small" style={{ fontWeight: '700' }}>
        {COLLECTING_CAVEAT}
      </T>
      <T variant="small" muted>
        {LEAVE_NO_TRACE}
      </T>
    </Card>
  );
}

function LinkText({ label, onPress, icon = 'open-outline' }: { label: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Opens in your browser"
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.inlineLink, { opacity: pressed ? 0.7 : 1 }]}>
      <Ionicons name={icon} size={16} color={colors.accent} />
      <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rule: { gap: 2, paddingVertical: Spacing.xs },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: TapTarget, alignSelf: 'flex-start' },
  inlineLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36 },
});
