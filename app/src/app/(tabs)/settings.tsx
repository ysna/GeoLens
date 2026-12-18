import Ionicons from '@expo/vector-icons/Ionicons';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Button, Card, Section, T } from '@/components/ui';
import { APP_NAME, appVersion, LICENSE, PRIVACY_URL, REPO_URL } from '@/constants/app-info';
import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { buildFeedbackPayload } from '@/lib/feedback';
import { history } from '@/lib/history';
import { useSettings } from '@/lib/use-settings';
import { useTheme } from '@/lib/use-theme';

/** Example of exactly what "Help improve accuracy" sends — built with the real payload builder. */
const EXAMPLE = buildFeedbackPayload({
  appVersion: appVersion(),
  photosOnlyTop: 'quartz',
  finalTop: 'calcite',
  finalConfidence: 'medium',
  testsUsed: ['acid'],
  userLabel: 'calcite',
  verdict: 'confirmed',
});

export default function SettingsScreen() {
  const { colors } = useTheme();
  const [settings, setSettings] = useSettings();
  const on = settings?.shareAccuracy === true;

  const clearNotebook = () => {
    const go = () => history.clear().catch(() => undefined);
    if (Platform.OS === 'web') return void go();
    Alert.alert('Clear field notebook', 'Delete every specimen saved on this device? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete all', style: 'destructive', onPress: go },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Section label="Open accuracy">
        <Card>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: on, disabled: !settings }}
            accessibilityLabel="Help improve accuracy"
            disabled={!settings}
            onPress={() => setSettings({ shareAccuracy: !on })}
            style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <T variant="h2">Help improve accuracy</T>
              <T variant="small" muted>
                Off by default
              </T>
            </View>
            <Switch
              value={on}
              onValueChange={(v) => setSettings({ shareAccuracy: v })}
              disabled={!settings}
              trackColor={{ true: colors.accent, false: colors.surfaceAlt }}
              thumbColor={Platform.OS === 'android' ? colors.text : undefined}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          </Pressable>
          <T>
            When this is on and you mark a specimen as Confirmed, Something else or Not sure, the app sends
            one small anonymous record so the project can publish honest accuracy numbers: how often the
            photos-only guess was right, and how much the home tests helped.
          </T>
          <T variant="small" muted>
            Exactly what is sent — nothing else:
          </T>
          <View style={[styles.code, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <T variant="mono" selectable>
              {JSON.stringify(EXAMPLE, null, 2)}
            </T>
          </View>
          <View style={{ gap: Spacing.xs }}>
            <Fact icon="close-circle" text="No photos" />
            <Fact icon="close-circle" text="No notes or anything you typed" />
            <Fact icon="close-circle" text="No device id, account or location" />
          </View>
        </Card>
      </Section>

      <Section label="Privacy">
        <Card>
          <T>
            Your photos and observations are sent to the {APP_NAME} server only to identify the specimen. The
            server asks an AI model and returns the result; the project does not keep your photos.
          </T>
          <T>Your field notebook (photos, results, answers) is stored only on this device.</T>
          {!!PRIVACY_URL && (
            <Button title="Full privacy policy" variant="ghost" onPress={() => Linking.openURL(PRIVACY_URL)} />
          )}
          <Button title="Clear field notebook" variant="ghost" onPress={clearNotebook} />
        </Card>
      </Section>

      <Section label="About the results">
        <Card>
          <T>
            Results come from an AI model looking at photos. It can be wrong, especially between look-alikes.
            The confidence tag is meant to be honest — “Not sure yet” is a real answer — and a simple home
            test usually settles it.
          </T>
          <T>
            Geology only: the app gives safety warnings for toxic, radioactive or asbestos minerals and never
            makes healing or metaphysical claims. Never taste or heat specimens.
          </T>
        </Card>
      </Section>

      <Section label="About">
        <Card>
          <T variant="h2">
            {APP_NAME} <T muted>v{appVersion()}</T>
          </T>
          <View style={{ gap: Spacing.xs }}>
            <Fact icon="checkmark-circle" text="Free for good — no ads, no account, no subscription" good />
            <Fact icon="checkmark-circle" text={`Open source under the ${LICENSE} License`} good />
          </View>
          {REPO_URL ? (
            <Button
              title="Source code on GitHub"
              variant="secondary"
              icon={<Ionicons name="logo-github" size={20} color={colors.text} />}
              onPress={() => Linking.openURL(REPO_URL)}
            />
          ) : (
            <T variant="small" muted>
              Source code link coming soon.
            </T>
          )}
          <T variant="small" muted>
            Copyright © 2026 Yeseong. Released under the MIT License: you may use, copy, modify and share this
            software freely, provided the copyright notice is kept. It is provided “as is”, without warranty.
          </T>
        </Card>
      </Section>
    </ScrollView>
  );
}

function Fact({ icon, text, good }: { icon: keyof typeof Ionicons.glyphMap; text: string; good?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={18} color={good ? colors.confHigh : colors.textMuted} />
      <T style={{ flex: 1 }}>{text}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.xl, paddingBottom: Spacing.xxl * 2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TapTarget },
  code: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md },
  fact: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
