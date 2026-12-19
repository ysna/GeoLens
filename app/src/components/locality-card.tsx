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
 * Field notebook "Where found": optional place text and optional current location.
 * Stored only on this device — never sent to the server or with accuracy feedback.
 */
export function LocalityCard({ record, onChange }: { record: HistoryRecord; onChange: (r: HistoryRecord) => void }) {
  const { colors } = useTheme();
  const [text, setText] = useState(record.locality ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => setText(record.locality ?? ''), [record.id, record.locality]);

  const save = async (patch: Partial<HistoryRecord>) => {
    const r = await history.update(record.id, (x) => ({ ...x, ...patch }));
    if (r) onChange(r);
  };

  const dirty = text.trim() !== (record.locality ?? '');
  const saveText = () => save({ locality: text.trim() || null }).catch(() => undefined);

  const addLocation = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const coords = await getCurrentCoords();
      await save({ coords });
    } catch (e) {
      setMsg(e instanceof LocationError ? e.message : "Couldn't get your location. Type the place instead.");
    } finally {
      setBusy(false);
    }
  };

  const c = record.coords;
  const hasAny = !!record.locality || !!c;
  const openMap = () => c && Linking.openURL(geologicMapUrl(c)).catch(() => undefined);

  if (hasAny && !editing) {
    return (
      <Card style={{ gap: Spacing.sm }}>
        <View style={styles.row}>
          <View style={[styles.pin, { backgroundColor: colors.tealSoft }]}>
            <Ionicons name="location" size={20} color={colors.teal} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontWeight: '700' }} selectable>
              {record.locality || 'Location saved'}
            </T>
            {c && (
              <T variant="small" muted selectable>
                {formatCoords(c)}
                {c.accuracyM != null ? ` ±${c.accuracyM} m` : ''}
              </T>
            )}
          </View>
        </View>
        <View style={styles.row}>
          {c && (
            <Button
              title="Map"
              variant="secondary"
              style={[styles.small, { flex: 1 }]}
              icon={<Ionicons name="map-outline" size={18} color={colors.text} />}
              accessibilityHint="Opens a geologic map of this spot in your browser"
              onPress={openMap}
            />
          )}
          {!c && (
            <Button
              title="Add current location"
              variant="secondary"
              style={[styles.small, { flex: 1 }]}
              loading={busy}
              icon={<Ionicons name="locate-outline" size={18} color={colors.text} />}
              onPress={addLocation}
            />
          )}
          <Button title="Edit" variant="ghost" style={styles.small} onPress={() => setEditing(true)} />
        </View>
        {!!msg && (
          <T variant="small" style={{ color: colors.danger }}>
            {msg}
          </T>
        )}
      </Card>
    );
  }

  return (
    <Card style={{ gap: Spacing.sm }}>
      <T variant="label">Where found</T>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Place (optional)"
        placeholderTextColor={colors.textMuted}
        maxLength={200}
        accessibilityLabel="Locality"
        onBlur={() => dirty && saveText()}
        onSubmitEditing={() => dirty && saveText()}
        style={[styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: colors.border }]}
      />
      {c ? (
        <View style={styles.row}>
          <Ionicons name="location" size={18} color={colors.teal} />
          <T variant="small" style={{ flex: 1 }} selectable>
            {formatCoords(c)}
          </T>
          <Button title="Remove" variant="ghost" style={styles.small} onPress={() => save({ coords: null }).catch(() => undefined)} />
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
      {editing && (
        <Button
          title="Done"
          variant="ghost"
          onPress={() => {
            if (dirty) saveText();
            setEditing(false);
          }}
        />
      )}
      {!!msg && (
        <T variant="small" style={{ color: colors.danger }}>
          {msg}
        </T>
      )}
      <T variant="small" muted>
        Stays on this device.
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, minHeight: TapTarget, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  pin: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: 44, paddingHorizontal: Spacing.md },
});
