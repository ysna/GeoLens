import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { ConfidenceTag } from '@/components/result-view';
import { SampleBadge } from '@/components/sample-ui';
import { notify } from '@/components/study-ui';
import { Button, T, Tag } from '@/components/ui';
import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { formatDate, plural } from '@/lib/format';
import { history, type HistoryRecord, type HistorySummary } from '@/lib/history';
import { VERDICT_LABEL } from '@/lib/labels';
import { notebookToCsv } from '@/lib/notebook-csv';
import { pendingSync } from '@/lib/pending';
import { shareTextFile } from '@/lib/share';
import { useTheme } from '@/lib/use-theme';

export default function HistoryScreen() {
  const { colors } = useTheme();
  const [items, setItems] = useState<HistorySummary[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      const load = () => {
        history
          .list()
          .then((l) => alive && setItems(l))
          .catch(() => alive && setItems([]));
      };
      load();
      pendingSync.auto().catch(() => undefined);
      const unsub = pendingSync.subscribe(load);
      return () => {
        alive = false;
        unsub();
      };
    }, [])
  );

  if (items && items.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.background }]}>
        <Ionicons name="journal-outline" size={48} color={colors.brand} />
        <T variant="h2">No specimens yet</T>
        <T muted style={{ textAlign: 'center' }}>
          Identified specimens appear here.
        </T>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.md }}
      data={items ?? []}
      keyExtractor={(i) => i.id}
      ListHeaderComponent={items && items.length > 0 ? <ExportBar items={items} /> : undefined}
      renderItem={({ item }) => <Row item={item} />}
    />
  );
}

/** "Export" the notebook as CSV. Location is left out unless the user turns it on. */
function ExportBar({ items }: { items: HistorySummary[] }) {
  const { colors } = useTheme();
  const [withLocation, setWithLocation] = useState(false);
  const [busy, setBusy] = useState(false);
  const hasLocation = items.some((i) => i.hasCoords || !!i.locality);

  const doExport = async () => {
    setBusy(true);
    try {
      const recs = (await Promise.all(items.map((i) => history.get(i.id)))).filter((r): r is HistoryRecord => !!r);
      const csv = notebookToCsv(recs, { includeLocation: hasLocation && withLocation });
      const out = await shareTextFile(`geolens-notebook-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
      if (out === 'copied') notify('Copied', 'Sharing is not available here, so the CSV was copied to the clipboard.');
    } catch {
      notify('Export failed', 'Could not export the notebook.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.export}>
      {hasLocation && (
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: withLocation }}
          accessibilityLabel="Include location"
          onPress={() => setWithLocation((v) => !v)}
          style={styles.locToggle}>
          <T variant="small" style={{ fontWeight: '600' }}>
            Include location?
          </T>
          <Switch
            value={withLocation}
            onValueChange={setWithLocation}
            trackColor={{ true: colors.primary, false: colors.border }}
            thumbColor={Platform.OS === 'android' ? '#ffffff' : undefined}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        </Pressable>
      )}
      <View style={{ flex: hasLocation ? 0 : 1, alignItems: 'flex-end' }}>
        <Button
          title="Export CSV"
          variant="secondary"
          loading={busy}
          icon={<Ionicons name="share-outline" size={18} color={colors.accent} />}
          onPress={doExport}
        />
      </View>
    </View>
  );
}

function Row({ item }: { item: HistorySummary }) {
  const { colors } = useTheme();
  const identifying = !!item.pending && pendingSync.activeId() === item.id;
  const meta = [formatDate(item.createdAt), item.testsUsed > 0 ? plural(item.testsUsed, 'test') : null]
    .filter(Boolean)
    .join(' · ');
  const place = item.locality || (item.hasCoords ? 'Location saved' : '');
  const extra = (item.photoCount ?? 1) - 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.sample ? 'Sample, ' : ''}${item.title}, ${meta}${place ? `, ${place}` : ''}${item.verdict ? `, ${VERDICT_LABEL[item.verdict]}` : ''}`}
      onPress={() => router.push({ pathname: '/record/[id]', params: { id: item.id } })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={[styles.photo, { backgroundColor: colors.surfaceAlt }]}>
        {item.thumbnail ? (
          <Image source={{ uri: item.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Ionicons name="image-outline" size={40} color={colors.textMuted} />
        )}
        {extra > 0 && (
          <View style={styles.count}>
            <Ionicons name="images" size={14} color="#fff" />
            <T variant="small" style={{ color: '#fff', fontWeight: '700' }}>
              +{extra}
            </T>
          </View>
        )}
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <T variant="h2" numberOfLines={1} style={{ flex: 1 }}>
            {item.title}
          </T>
          {item.sample && <SampleBadge />}
          {item.pending && (
            <Tag
              label={identifying ? 'Identifying…' : 'Waiting'}
              color={colors.accent}
              icon={<Ionicons name="cloud-offline-outline" size={14} color={colors.accent} />}
              accessibilityLabel={identifying ? 'Being identified now' : 'Waiting for a connection'}
            />
          )}
          {item.isMineral && item.finalTop && !item.sample && <ConfidenceTag confidence={item.confidence} />}
        </View>
        {!!place && (
          <View style={styles.metaRow}>
            <Ionicons name="location" size={14} color={colors.teal} />
            <T variant="small" numberOfLines={1} style={{ flex: 1, fontWeight: '600' }}>
              {place}
            </T>
          </View>
        )}
        <T variant="small" muted numberOfLines={1}>
          {meta}
          {item.verdict
            ? ` · ${VERDICT_LABEL[item.verdict]}${item.verdict === 'corrected' && item.verdictLabel ? `: ${item.verdictLabel}` : ''}`
            : ''}
        </T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  card: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  photo: { height: 180, alignItems: 'center', justifyContent: 'center' },
  count: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(34,48,74,0.75)',
    borderRadius: 999,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  body: { padding: Spacing.md, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  export: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  locToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: TapTarget },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
