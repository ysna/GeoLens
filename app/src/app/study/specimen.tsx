import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ChipGroup, confirmAction } from '@/components/study-ui';
import { Button, Section, T } from '@/components/ui';
import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { newId } from '@/lib/history-core';
import { getMineral, searchMinerals } from '@/lib/minerals';
import {
  DEFAULT_SPECIMEN_SET,
  nextSpecimenCode,
  SPECIMEN_SET_LABEL,
  SPECIMEN_SETS,
  SPECIMEN_BASES,
  SPECIMEN_BASIS_LABEL,
  study,
  useStudy,
  type SpecimenBasis,
  type SpecimenSet,
  type StudySpecimen,
} from '@/lib/study';
import { useTheme } from '@/lib/use-theme';

/** Create or edit a study specimen (code, true mineral, source, notes). */
export default function SpecimenScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { colors } = useTheme();
  const { data } = useStudy();
  const existing = data?.specimens.find((s) => s.id === id) ?? null;

  const [loaded, setLoaded] = useState(false);
  const [code, setCode] = useState('');
  const [trueId, setTrueId] = useState<string | null>(null);
  const [other, setOther] = useState(false);
  const [otherName, setOtherName] = useState('');
  const [q, setQ] = useState('');
  const [source, setSource] = useState('');
  const [notes, setNotes] = useState('');
  const [basis, setBasis] = useState<SpecimenBasis | null>(null);
  /** null = unspecified (older specimens); new specimens default to Evaluation. */
  const [studySet, setStudySet] = useState<SpecimenSet | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!data || loaded) return;
    if (existing) {
      setCode(existing.code);
      setTrueId(existing.trueId);
      setOther(!existing.trueId);
      setOtherName(existing.trueId ? '' : existing.trueName);
      setSource(existing.source);
      setNotes(existing.notes);
      setBasis(existing.basis ?? null);
      setStudySet(existing.set ?? null);
    } else {
      setCode(nextSpecimenCode(data.specimens));
      setStudySet(DEFAULT_SPECIMEN_SET);
    }
    setLoaded(true);
  }, [data, existing, loaded]);

  const matches = useMemo(() => (q.trim() ? searchMinerals(q).slice(0, 8) : []), [q]);
  const picked = getMineral(trueId);

  const save = async () => {
    const c = code.trim();
    if (!c) return setErr('Enter a specimen code, e.g. S01.');
    if (data?.specimens.some((s) => s.code.toLowerCase() === c.toLowerCase() && s.id !== existing?.id))
      return setErr(`Code ${c} is already used.`);
    const name = other ? otherName.trim() : (picked?.name ?? '');
    if (!name) return setErr(other ? 'Type the mineral name.' : 'Pick the true mineral, or choose “Other”.');
    if (!basis) return setErr('Choose how the true mineral is known.');
    const now = Date.now();
    const s: StudySpecimen = {
      id: existing?.id ?? newId(),
      code: c,
      trueId: other ? null : (picked?.id ?? null),
      trueName: name,
      basis,
      ...(studySet ? { set: studySet } : {}),
      source: source.trim(),
      notes: notes.trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await study.putSpecimen(s);
    router.back();
  };

  const remove = () => {
    if (!existing) return;
    const n = data?.trials.filter((t) => t.specimenId === existing.id).length ?? 0;
    confirmAction(
      `Delete ${existing.code}`,
      n ? `This also deletes its ${n} ${n === 1 ? 'trial' : 'trials'}. This cannot be undone.` : 'This cannot be undone.',
      'Delete',
      () => {
        study.removeSpecimen(existing.id).then(() => router.back()).catch(() => undefined);
      }
    );
  };

  const inputStyle = [styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: existing ? `Specimen ${existing.code}` : 'New specimen' }} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <Section label="Specimen code">
          <TextInput
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={20}
            accessibilityLabel="Specimen code"
            style={inputStyle}
          />
          <T variant="small" muted>
            Write the same code on the specimen&apos;s label. Trials show only this code, so they stay blind.
          </T>
        </Section>

        <Section label="True mineral">
          {!other && picked ? (
            <View style={[styles.picked, { borderColor: colors.accent, backgroundColor: colors.surface }]}>
              <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '700' }}>{picked.name}</T>
                <T variant="small" muted>
                  {picked.formula} · id: {picked.id}
                </T>
              </View>
              <Button title="Change" variant="ghost" onPress={() => setTrueId(null)} />
            </View>
          ) : !other ? (
            <>
              <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="search" size={20} color={colors.textMuted} />
                <TextInput
                  value={q}
                  onChangeText={setQ}
                  placeholder="Search the encyclopedia (e.g. calcite)"
                  placeholderTextColor={colors.textMuted}
                  autoCorrect={false}
                  autoCapitalize="none"
                  accessibilityLabel="Search the encyclopedia for the true mineral"
                  style={[styles.searchInput, { color: colors.text }]}
                />
              </View>
              {matches.map((m) => (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={`True mineral: ${m.name}`}
                  onPress={() => {
                    setTrueId(m.id);
                    setQ('');
                    setErr(null);
                  }}
                  style={({ pressed }) => [
                    styles.pickRow,
                    { borderColor: colors.border, backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 },
                  ]}>
                  <T style={{ flex: 1, fontWeight: '700' }}>{m.name}</T>
                  <T variant="small" muted>
                    {m.formula}
                  </T>
                </Pressable>
              ))}
              <Button title="Other (not in the encyclopedia)" variant="ghost" onPress={() => setOther(true)} />
            </>
          ) : (
            <>
              <TextInput
                value={otherName}
                onChangeText={setOtherName}
                placeholder="Mineral or rock name"
                placeholderTextColor={colors.textMuted}
                maxLength={60}
                accessibilityLabel="Other mineral name"
                style={inputStyle}
              />
              <T variant="small" muted>
                Scored correct only when GeoLens names it exactly (case and spaces ignored).
              </T>
              <Button title="Pick from the encyclopedia instead" variant="ghost" onPress={() => setOther(false)} />
            </>
          )}
        </Section>

        <ChipGroup
          label="How is it known?"
          hint="Tentative specimens are left out of accuracy numbers."
          options={SPECIMEN_BASES.map((b) => SPECIMEN_BASIS_LABEL[b])}
          value={basis ? SPECIMEN_BASIS_LABEL[basis] : null}
          onChange={(l) => {
            setBasis(SPECIMEN_BASES.find((b) => SPECIMEN_BASIS_LABEL[b] === l) ?? null);
            setErr(null);
          }}
        />

        <ChipGroup
          label="Study set"
          hint={
            studySet
              ? 'Development = used to tune the app. Evaluation = held out for the final numbers.'
              : 'Not set yet (older specimen). Counted under “All” only.'
          }
          options={SPECIMEN_SETS.map((x) => SPECIMEN_SET_LABEL[x])}
          value={studySet ? SPECIMEN_SET_LABEL[studySet] : null}
          onChange={(l) => setStudySet(SPECIMEN_SETS.find((x) => SPECIMEN_SET_LABEL[x] === l) ?? null)}
        />

        <Section label="Source">
          <TextInput
            value={source}
            onChangeText={setSource}
            placeholder="e.g. bought labelled at a mineral show; teacher's collection"
            placeholderTextColor={colors.textMuted}
            maxLength={120}
            accessibilityLabel="Source"
            style={inputStyle}
          />
        </Section>
        <Section label="Notes">
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="How the identity was confirmed (label, streak, hardness, expert…)"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={500}
            accessibilityLabel="Notes"
            style={[...inputStyle, { minHeight: 96, textAlignVertical: 'top', paddingTop: Spacing.md }]}
          />
          <T variant="small" muted>
            Stays on this device. Never sent to the server, even during trials.
          </T>
        </Section>

        {!!err && <T style={{ color: colors.danger }}>{err}</T>}
        <Button title="Save specimen" onPress={() => save().catch(() => setErr("Couldn't save."))} />
        {existing && <Button title="Delete specimen" variant="ghost" onPress={remove} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.xl, paddingBottom: Spacing.xxl * 2 },
  input: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, minHeight: TapTarget, fontSize: 16 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    minHeight: TapTarget,
  },
  searchInput: { flex: 1, fontSize: 17, paddingVertical: Spacing.sm },
  pickRow: {
    minHeight: TapTarget,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  picked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1.5,
    borderRadius: Radius.md,
    paddingLeft: Spacing.md,
    minHeight: TapTarget,
  },
});
