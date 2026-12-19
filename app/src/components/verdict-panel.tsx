import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Radius, Spacing, TapTarget } from '@/constants/theme';
import type { VerdictRecord } from '@/lib/history-core';
import { BASIS_LABEL, BASIS_OPTIONS, basisLabel, VERDICT_LABEL } from '@/lib/labels';
import { matchMineralId, searchMinerals } from '@/lib/minerals';
import type { UserVerdict, VerdictBasis } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import { Button, Card, T } from './ui';

export type VerdictInput = { verdict: UserVerdict; labelId: string | null; labelName: string | null; basis?: VerdictBasis };

const BASIS_ICON: Record<VerdictBasis, keyof typeof Ionicons.glyphMap> = {
  tests: 'flask-outline',
  label: 'pricetag-outline',
  expert: 'school-outline',
  guess: 'help-circle-outline',
};

/**
 * "Done" path: the user marks the final answer — Confirmed / It's something else / Not sure.
 * Confirmed and corrected answers then ask "How do you know?" (stored as `basis`).
 * A correction can be picked from the encyclopedia or typed; typed text maps to an id only on an
 * exact name/alias match (and the text itself never leaves the device).
 */
export function VerdictPanel({
  verdict,
  topName,
  topId,
  sharing,
  onSubmit,
}: {
  verdict: VerdictRecord | null;
  topName: string;
  topId: string | null;
  sharing: boolean;
  onSubmit: (v: VerdictInput) => void;
}) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<'view' | 'choose' | 'pick' | 'basis'>(verdict ? 'view' : 'choose');
  const [pending, setPending] = useState<VerdictInput | null>(null);
  const [q, setQ] = useState('');
  const matches = useMemo(() => (q.trim() ? searchMinerals(q).slice(0, 6) : []), [q]);

  const submit = (v: VerdictInput) => {
    onSubmit(v);
    setMode('view');
    setPending(null);
    setQ('');
  };
  /** Confirmed / corrected: ask how the user knows before saving. */
  const ask = (v: VerdictInput) => {
    setPending(v);
    setMode('basis');
  };

  if (mode === 'view' && verdict) {
    const color =
      verdict.verdict === 'confirmed' ? colors.confHigh : verdict.verdict === 'corrected' ? colors.accent : colors.confLow;
    return (
      <Card>
        <T variant="label">Your answer</T>
        <View style={styles.row}>
          <Ionicons
            name={verdict.verdict === 'unsure' ? 'help-circle' : verdict.verdict === 'confirmed' ? 'checkmark-circle' : 'swap-horizontal'}
            size={24}
            color={color}
          />
          <T variant="h2" style={{ flex: 1 }}>
            {VERDICT_LABEL[verdict.verdict]}
            {verdict.labelName && verdict.verdict !== 'unsure' ? ` — ${verdict.labelName}` : ''}
          </T>
        </View>
        {verdict.verdict !== 'unsure' && (
          <T variant="small" muted>
            How you know: {basisLabel(verdict.basis)}
          </T>
        )}
        <Button title="Change answer" variant="ghost" onPress={() => setMode('choose')} />
      </Card>
    );
  }

  return (
    <Card>
      <T variant="label">Done? Mark the answer</T>

      {mode === 'basis' && pending ? (
        <View style={{ gap: Spacing.sm }}>
          <T variant="h2">How do you know?</T>
          <T variant="small" muted>
            {pending.verdict === 'confirmed' ? 'Confirmed' : 'It’s'}: {pending.labelName}
          </T>
          {BASIS_OPTIONS.map((b) => (
            <Pressable
              key={b}
              accessibilityRole="button"
              accessibilityLabel={BASIS_LABEL[b]}
              onPress={() => submit({ ...pending, basis: b })}
              style={({ pressed }) => [
                styles.pickRow,
                { borderColor: colors.border, backgroundColor: colors.background, opacity: pressed ? 0.8 : 1 },
              ]}>
              <Ionicons name={BASIS_ICON[b]} size={20} color={b === 'guess' ? colors.textMuted : colors.accent} />
              <T style={{ flex: 1, fontWeight: '700' }}>{BASIS_LABEL[b]}</T>
            </Pressable>
          ))}
          <Button
            title="Back"
            variant="ghost"
            onPress={() => {
              setMode(pending.verdict === 'corrected' ? 'pick' : 'choose');
              setPending(null);
            }}
          />
        </View>
      ) : mode === 'choose' ? (
        <View style={{ gap: Spacing.sm }}>
          <Button
            title={`Confirmed: ${topName}`}
            icon={<Ionicons name="checkmark-circle" size={20} color={colors.accentText} />}
            onPress={() => ask({ verdict: 'confirmed', labelId: topId, labelName: topName })}
          />
          <Button
            title="It's something else"
            variant="secondary"
            icon={<Ionicons name="swap-horizontal" size={20} color={colors.text} />}
            onPress={() => setMode('pick')}
          />
          <Button
            title="Not sure"
            variant="ghost"
            onPress={() => submit({ verdict: 'unsure', labelId: null, labelName: null })}
          />
          {verdict && <Button title="Cancel" variant="ghost" onPress={() => setMode('view')} />}
        </View>
      ) : (
        <View style={{ gap: Spacing.sm }}>
          <View style={[styles.search, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Ionicons name="search" size={20} color={colors.textMuted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              autoFocus
              placeholder="What is it? (e.g. calcite)"
              placeholderTextColor={colors.textMuted}
              autoCorrect={false}
              autoCapitalize="none"
              maxLength={60}
              accessibilityLabel="Search the encyclopedia for the correct mineral"
              style={[styles.input, { color: colors.text }]}
            />
          </View>
          {matches.map((m) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={`It's ${m.name}`}
              onPress={() => ask({ verdict: 'corrected', labelId: m.id, labelName: m.name })}
              style={({ pressed }) => [
                styles.pickRow,
                { borderColor: colors.border, backgroundColor: colors.background, opacity: pressed ? 0.8 : 1 },
              ]}>
              <T style={{ flex: 1, fontWeight: '700' }}>{m.name}</T>
              <T variant="small" muted>
                {m.formula}
              </T>
            </Pressable>
          ))}
          {q.trim().length > 0 && (
            <Button
              title={`Use “${q.trim()}”`}
              variant="secondary"
              onPress={() =>
                ask({ verdict: 'corrected', labelId: matchMineralId(q), labelName: q.trim() })
              }
            />
          )}
          <Button title="Back" variant="ghost" onPress={() => setMode(verdict ? 'view' : 'choose')} />
        </View>
      )}

      <T variant="small" muted>
        {sharing ? 'Accuracy sharing on — no photos or text are sent.' : 'Saved on this device only.'}
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    minHeight: TapTarget,
  },
  input: { flex: 1, fontSize: 17, paddingVertical: Spacing.sm },
  pickRow: {
    minHeight: TapTarget,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
});
