import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useEnsureAiConsent } from '@/components/ai-consent';
import { Radius, Spacing, TapTarget } from '@/constants/theme';
import {
  bestFieldTest,
  fieldHazards,
  fieldMatches,
  LOOK_COLORS,
  LOOK_LUSTERS,
  type FieldMatch,
  type Look,
} from '@/lib/field-match';
import { capitalize } from '@/lib/formula';
import { history, type HistoryRecord } from '@/lib/history';
import type { PendingInfo } from '@/lib/history-core';
import { MINERALS } from '@/lib/minerals';
import { pendingSync } from '@/lib/pending';
import { HAZARD_LABEL } from '@/lib/safety';
import type { Observations } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

import { HazardCard } from './hazard-card';
import { ChipGroup, OBSERVATION_GROUPS, ObservationChips } from './observation-groups';
import { Button, Card, T } from './ui';

const COLOR_SWATCH: Record<(typeof LOOK_COLORS)[number], string> = {
  colorless: '#f4f8fa',
  white: '#ffffff',
  gray: '#9aa0a6',
  black: '#222222',
  red: '#b3392f',
  pink: '#eba0b5',
  orange: '#e08a3c',
  yellow: '#f2c94c',
  brown: '#7a5230',
  green: '#3f8f5a',
  blue: '#3f6fd1',
  purple: '#8457c2',
};
const SHOWN = 6;

/** A specimen saved without signal: its status, plus tests that narrow it down on the phone meanwhile. */
export function WaitingSpecimen({
  record,
  pending,
  busy,
  onChange,
}: {
  record: HistoryRecord;
  pending: PendingInfo;
  /** Being identified right now: answers are locked because they were already sent. */
  busy: boolean;
  onChange: (r: HistoryRecord) => void;
}) {
  const { colors } = useTheme();
  const ensureConsent = useEnsureAiConsent();
  const [offline, setOffline] = useState(false);
  const { observations } = record;
  const { look } = pending;

  const save = (patch: { observations?: Partial<Observations>; look?: Partial<Look> }) => {
    if (busy) return;
    history
      .update(record.id, (r) =>
        r.pending
          ? {
              ...r,
              observations: { ...r.observations, ...patch.observations },
              pending: { ...r.pending, look: { ...r.pending.look, ...patch.look } },
            }
          : r,
      )
      .then((r) => r && onChange(r))
      .catch(() => undefined);
  };

  const identifyNow = async () => {
    setOffline(false);
    if (!(await ensureConsent())) return;
    if ((await pendingSync.identifyNow(record.id)) === 'offline') setOffline(true);
  };

  const suggested = useMemo(() => bestFieldTest(observations, look), [observations, look]);

  return (
    <>
      <Card style={{ borderColor: colors.brand }}>
        <View style={styles.row} accessibilityLiveRegion="polite">
          {busy ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            <Ionicons name="cloud-offline-outline" size={24} color={colors.accent} />
          )}
          <T variant="h2" style={{ flex: 1 }}>
            {busy ? 'Identifying…' : 'Saved on your phone'}
          </T>
        </View>
        {pending.error && !busy ? (
          <T style={{ color: colors.danger }}>{pending.error}</T>
        ) : (
          <T muted>
            {busy
              ? 'Usually 10–30 seconds'
              : offline
                ? 'Still no connection. Your photos are safe here.'
                : 'GeoLens will identify it when you open the app with a connection.'}
          </T>
        )}
        <Button title="Identify now" variant="secondary" loading={busy} onPress={identifyNow} />
      </Card>

      <FieldMatches record={record} look={look} />

      <View style={{ gap: Spacing.md, opacity: busy ? 0.6 : 1 }} pointerEvents={busy ? 'none' : 'auto'}>
        <T variant="label">What do you see?</T>
        <ChipGroup
          label="Color"
          hint="A weak clue"
          icon="color-fill"
          options={LOOK_COLORS}
          labelOf={capitalize}
          swatches={COLOR_SWATCH}
          value={look.color}
          onChange={(color) => save({ look: { color } })}
        />
        <ChipGroup
          label="Shine"
          hint="Like metal, or not?"
          icon="sparkles"
          options={LOOK_LUSTERS}
          value={look.luster}
          suggested={suggested === 'luster'}
          onChange={(luster) => save({ look: { luster } })}
        />
        <T variant="label">What do tests say?</T>
        {OBSERVATION_GROUPS.map((g) => (
          <ObservationChips
            key={g.key}
            group={g}
            value={observations[g.key]}
            suggested={suggested === g.key}
            onChange={(v) => save({ observations: { [g.key]: v } })}
          />
        ))}
      </View>
    </>
  );
}

function FieldMatches({ record, look }: { record: HistoryRecord; look: Look }) {
  const { colors } = useTheme();
  const [all, setAll] = useState(false);
  const found = useMemo(() => fieldMatches(record.observations, look), [record.observations, look]);
  const none = found.matches.length === 0;
  const list = none ? found.nearly : found.matches;

  if (!found.answers) {
    return (
      <Card>
        <T variant="h2">Narrow it down now</T>
        <T muted>Answer what you can below. GeoLens compares it with {MINERALS.length} minerals, no signal needed.</T>
      </Card>
    );
  }
  return (
    <>
      <HazardCard minerals={fieldHazards(found)} />
      <Card style={{ gap: Spacing.sm }}>
        <T variant="h2" accessibilityLiveRegion="polite">
          {none ? 'Nothing fits every answer' : `${found.matches.length} of ${MINERALS.length} minerals fit`}
        </T>
        <T variant="small" muted>
          {none
            ? list.length
              ? 'Recheck your tests. These miss by one answer:'
              : 'Recheck your tests.'
            : 'Based on your answers, not your photos. This is a shortlist, not an identification.'}
        </T>
        {(all ? list : list.slice(0, SHOWN)).map((m) => (
          <MatchRow key={m.mineral.id} match={m} answers={found.answers} />
        ))}
        {list.length > SHOWN && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setAll((v) => !v)}
            style={({ pressed }) => [styles.more, { opacity: pressed ? 0.7 : 1 }]}>
            <T style={{ color: colors.accent, fontWeight: '700' }}>{all ? 'Show fewer' : `Show all ${list.length}`}</T>
          </Pressable>
        )}
      </Card>
    </>
  );
}

function MatchRow({ match, answers }: { match: FieldMatch; answers: number }) {
  const { colors } = useTheme();
  const { mineral } = match;
  const hazard = mineral.hazard !== 'none' ? HAZARD_LABEL[mineral.hazard] : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${mineral.name}, matches ${match.fits} of ${answers} answers${hazard ? `, ${hazard}` : ''}`}
      onPress={() => router.push({ pathname: '/mineral/[id]', params: { id: mineral.id } })}
      style={({ pressed }) => [styles.match, { borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
      <T style={{ flex: 1, fontWeight: '700' }}>{mineral.name}</T>
      {hazard && (
        <T variant="small" style={{ color: colors.danger, fontWeight: '700' }}>
          {hazard}
        </T>
      )}
      <T variant="small" muted>
        {match.fits}/{answers}
      </T>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TapTarget,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
  },
  more: { minHeight: TapTarget, alignItems: 'center', justifyContent: 'center' },
});
