import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { PRIVACY_URL } from '@/constants/app-info';
import { Radius, Spacing } from '@/constants/theme';
import { settings } from '@/lib/use-settings';
import { useTheme } from '@/lib/use-theme';

/**
 * One-time permission before any photo leaves the phone (App Review Guideline 5.1.2(i):
 * ask before sharing data with a third-party AI service, and name it). The sample demo
 * never calls the server, so it never asks.
 */
export const AI_CONSENT_TITLE = 'Before we identify your specimen';
export const AI_CONSENT_POINTS = [
  'Your photos, plus any observations and test answers you enter, are sent to the GeoLens server.',
  "The server asks Anthropic's Claude AI to suggest which mineral it is.",
  'GeoLens does not store your photos. Your location is never sent.',
] as const;

type Ensure = () => Promise<boolean>;
const Ctx = createContext<Ensure>(async () => true);

/** Resolves true once the person has allowed photo identification (asks the first time). */
export function useEnsureAiConsent(): Ensure {
  return useContext(Ctx);
}

export function AiConsentProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const pending = useRef<((ok: boolean) => void)[]>([]);

  const ensure = useCallback<Ensure>(async () => {
    const s = await settings.get();
    if (s.aiConsent) return true;
    return new Promise<boolean>((resolve) => {
      pending.current.push(resolve);
      setOpen(true);
    });
  }, []);

  const finish = async (ok: boolean) => {
    if (ok) await settings.set({ aiConsent: true });
    setOpen(false);
    const waiting = pending.current;
    pending.current = [];
    waiting.forEach((r) => r(ok));
  };

  return (
    <Ctx.Provider value={ensure}>
      {children}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => finish(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ScrollView contentContainerStyle={{ gap: Spacing.md }}>
              <View style={[styles.icon, { backgroundColor: colors.brandSoft }]}>
                <Ionicons name="shield-checkmark" size={24} color={colors.accent} />
              </View>
              <T variant="h2">{AI_CONSENT_TITLE}</T>
              {AI_CONSENT_POINTS.map((p) => (
                <View key={p} style={styles.row}>
                  <T style={{ color: colors.accent }}>•</T>
                  <T style={{ flex: 1 }}>{p}</T>
                </View>
              ))}
              {!!PRIVACY_URL && (
                <Pressable accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>
                  <T style={{ color: colors.accent, fontWeight: '600' }}>Privacy policy</T>
                </Pressable>
              )}
              <T muted>You can turn this off any time in About.</T>
              <Button title="Allow and identify" onPress={() => finish(true)} />
              <Button title="Not now" variant="ghost" onPress={() => finish(false)} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Ctx.Provider>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,16,40,0.45)', justifyContent: 'center', padding: Spacing.lg },
  sheet: { borderRadius: Radius.lg, borderWidth: 1, padding: Spacing.xl, maxHeight: '90%' },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: Spacing.sm },
});
