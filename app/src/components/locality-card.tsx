import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';

import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { formatCoords, geologicMapUrl } from '@/lib/geo';
import { history, type HistoryRecord } from '@/lib/history';
import { getCurrentCoords, LocationError } from '@/lib/location';
import { useTheme } from '@/lib/use-theme';

import { Button, Card, T } from './ui';

/**
 * Field notebook "Where found": optional locality text and optional current location.
 * Stored only on this device — never sent to the server or with accuracy feedback.
 */
export function LocalityCard({ record, onChange }: { record: HistoryRecord; onChange: (r: HistoryRecord) => void }) {
  const { colors } = useTheme();
  const [text, setText] = useState(record.locality ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => setText(record.locality ?? ''), [record.id, record.locality]);

  const save = async (patch: Partial<HistoryRecord>) => {
    const r = await history.update(record.id, (x) => ({ ...x, ...patch }));
    if (r) onChange(r);
  };

  const dirty = text.trim() !== (record.locality ?? '');

  const addLocation = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const coords = await getCurrentCoords();
      await save({ coords });
    } catch (e) {
      setMsg(e instanceof LocationError ? e.message : "Couldn't get your location. Try again outdoors, or type the place.");
    } finally {
      setBusy(false);
    }
  };

  const c = record.coords;
  return (
    <Card>
      <T variant="label">Where found</T>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="e.g. Riverbank below the old mill, Gapyeong"
        placeholderTextColor={colors.textMuted}
        maxLength={200}
        accessibilityLabel="Locality"
        onBlur={() => dirty && save({ locality: text.trim() || null }).catch(() => undefined)}
        style={[styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: colors.border }]}
      />
      {dirty && (
        <Button title="Save locality" variant="secondary" onPress={() => save({ locality: text.trim() || null }).catch(() => undefined)} />
      )}
      {c ? (
        <View style={{ gap: Spacing.sm }}>
          <View style={styles.row}>
            <Ionicons name="location" size={18} color={colors.accent} />
            <T variant="mono" selectable style={{ flex: 1 }}>
              {formatCoords(c)}
              {c.accuracyM != null ? `  ±${c.accuracyM} m` : ''}
            </T>
          </View>
          <Button
            title="Open geologic map"
            variant="secondary"
            icon={<Ionicons name="map-outline" size={20} color={colors.text} />}
            accessibilityHint="Opens the Macrostrat geologic map in your browser"
            onPress={() => Linking.openURL(geologicMapUrl(c)).catch(() => undefined)}
          />
          <Button title="Remove location" variant="ghost" onPress={() => save({ coords: null }).catch(() => undefined)} />
        </View>
      ) : (
        <Button
          title="Add current location"
          variant="secondary"
          loading={busy}
          icon={<Ionicons name="locate-outline" size={20} color={colors.text} />}
          onPress={addLocation}
        />
      )}
      {!!msg && (
        <T variant="small" style={{ color: colors.danger }}>
          {msg}
        </T>
      )}
      <T variant="small" muted>
        Optional. Stays on this device only — never sent with identifications or accuracy feedback. The map link
        opens Macrostrat in your browser with these coordinates.
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, minHeight: TapTarget, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
