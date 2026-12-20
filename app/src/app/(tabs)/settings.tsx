import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { SourcesRow } from '@/components/sources-row';
import { Button, Card, Chip, Expandable, T } from '@/components/ui';
import { APP_NAME, appVersion, DEVELOPER, EVIDENCE_LINE, HOW_BUILT, HOW_CHECKED, LICENSE, MOTTO, PILLARS, PRIVACY_URL, REPO_URL, TAGLINE, WHY_GEOLENS } from '@/constants/app-info';
import { Spacing, TapTarget } from '@/constants/theme';
import { history } from '@/lib/history';
import type { ThemePref } from '@/lib/settings';
import { useSettings } from '@/lib/use-settings';
import { useTheme } from '@/lib/use-theme';

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

export default function SettingsScreen() {
  const { colors } = useTheme();
  const [settings, setSettings] = useSettings();
  const on = settings?.shareAccuracy === true;
  const studyOn = settings?.studyMode === true;
  const theme = settings?.theme ?? 'light';

  const clearNotebook = () => {
    const go = () => history.clear().catch(() => undefined);
    if (Platform.OS === 'web') return void go();
    Alert.alert('Clear notebook', 'Delete every saved specimen? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete all', style: 'destructive', onPress: go },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <Image source={require('../../../assets/images/logo.png')} style={styles.logo} contentFit="cover" />
        <T variant="h2">
          {APP_NAME} <T muted>v{appVersion()}</T>
        </T>
        <T style={{ textAlign: 'center', fontWeight: '700' }}>{TAGLINE}</T>
        <T muted style={{ textAlign: 'center' }}>
          {MOTTO}
        </T>
        <T style={{ textAlign: 'center', fontWeight: '800', color: colors.accent }}>{EVIDENCE_LINE}</T>
      </View>

      <Expandable title="Why GeoLens?" icon="sparkles-outline">
        {WHY_GEOLENS.map((p) => (
          <T key={p.slice(0, 20)}>{p}</T>
        ))}
        <View style={{ gap: Spacing.sm, marginTop: Spacing.xs }}>
          {PILLARS.map((p) => (
            <View key={p.title} style={styles.pillar}>
              <Ionicons name={p.icon} size={20} color={colors.accent} />
              <T style={{ flex: 1 }}>
                <T style={{ fontWeight: '700' }}>{p.title}</T>
                {` — ${p.text}`}
              </T>
            </View>
          ))}
        </View>
      </Expandable>

      <Expandable title="How GeoLens was built" icon="construct-outline">
        {HOW_BUILT.map((p) => (
          <T key={p.slice(0, 20)}>{p}</T>
        ))}
      </Expandable>

      <Expandable title="How accuracy is checked" icon="analytics-outline">
        {HOW_CHECKED.map((p) => (
          <T key={p.slice(0, 20)}>{p}</T>
        ))}
      </Expandable>

      <SourcesRow scope="all" intro="Mineral data and everyday uses are compiled from these references:" />

      <Card style={{ gap: Spacing.xs }}>
        <Row icon="person-circle-outline" text={`Developed by ${DEVELOPER}`} />
        <Row
          icon="logo-github"
          text={`Free & open source (${LICENSE})`}
          onPress={REPO_URL ? () => Linking.openURL(REPO_URL) : undefined}
        />
        <Row icon="warning-outline" text="Safety guide" internal onPress={() => router.push('/safety')} />
        {!!PRIVACY_URL && (
          <Row icon="shield-checkmark-outline" text="Privacy policy" onPress={() => Linking.openURL(PRIVACY_URL)} />
        )}
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <Toggle
          label="Photo identification"
          hint="Sends photos to the GeoLens server and Anthropic's Claude AI. Asked before first use."
          value={settings?.aiConsent === true}
          disabled={!settings}
          onChange={(v) => setSettings({ aiConsent: v })}
        />
        <View style={[styles.sep, { backgroundColor: colors.border }]} />
        <Toggle
          label="Help improve accuracy"
          hint="Shares anonymous results — never photos."
          value={on}
          disabled={!settings}
          onChange={(v) => setSettings({ shareAccuracy: v })}
        />
        <View style={[styles.sep, { backgroundColor: colors.border }]} />
        <Toggle
          label="Study mode"
          hint="Test accuracy on your own specimens."
          value={studyOn}
          disabled={!settings}
          onChange={(v) => setSettings({ studyMode: v })}
        />
        {studyOn && <Button title="Open validation study" variant="secondary" onPress={() => router.push('/study')} />}
        {studyOn && <Button title="Accuracy Lab" variant="ghost" onPress={() => router.push('/study/analysis')} />}
        <View style={[styles.sep, { backgroundColor: colors.border }]} />
        <View style={{ gap: Spacing.sm }}>
          <T style={{ fontWeight: '700' }}>Appearance</T>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
            {THEMES.map((t) => (
              <Chip
                key={t.value}
                label={t.label}
                selected={theme === t.value}
                onPress={() => setSettings({ theme: t.value })}
              />
            ))}
          </View>
        </View>
      </Card>

      <Button title="Clear notebook" variant="ghost" onPress={clearNotebook} />
    </ScrollView>
  );
}

function Row({
  icon,
  text,
  onPress,
  internal,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  onPress?: () => void;
  /** Opens a screen in the app (chevron) instead of an external link. */
  internal?: boolean;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      <Ionicons name={icon} size={22} color={colors.brand} />
      <T style={{ flex: 1, fontWeight: onPress ? '700' : '500', color: onPress ? colors.accent : colors.text }}>
        {text}
      </T>
      {onPress && <Ionicons name={internal ? 'chevron-forward' : 'open-outline'} size={18} color={colors.textMuted} />}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      accessibilityRole={internal ? 'button' : 'link'}
      accessibilityLabel={text}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      {body}
    </Pressable>
  );
}

function Toggle({
  label,
  hint,
  value,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  value: boolean;
  disabled: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={styles.switchRow}>
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: '700' }}>{label}</T>
        <T variant="small" muted>
          {hint}
        </T>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={Platform.OS === 'android' ? '#ffffff' : undefined}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pillar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
  hero: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.md },
  logo: { width: 84, height: 84, borderRadius: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 48 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TapTarget },
  sep: { height: StyleSheet.hairlineWidth },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
