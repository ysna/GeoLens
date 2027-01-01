/** Near you: the map of notable finds (top of the screen), and the list of Google Maps links used when no map can be shown. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, T } from '@/components/ui';
import { MineralChips } from '@/components/uses-ui';
import { Radius, Spacing, TapTarget } from '@/constants/theme';
import type { Coords } from '@/lib/geo';
import { googleMapsUrl, PINS, regionFor, type Pin } from '@/lib/places';
import { stateName } from '@/lib/us-states';
import { useTheme } from '@/lib/use-theme';

import { MAP_AVAILABLE, NativeMap } from './native-map';

type Props = { state: string | null; coords: Coords | null; onState: (code: string) => void };

export function PlacesSection({ state, coords, onState }: Props) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<Pin | null>(null);
  const region = useMemo(() => regionFor(state), [state]);

  if (!MAP_AVAILABLE) return null;

  // A pin picked in another state stays on screen only until the state changes.
  const shown = picked && (!state || picked.state === state) ? picked : null;
  return (
    <View style={{ gap: Spacing.sm }}>
      <View style={[styles.map, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
        <NativeMap pins={PINS} region={region} coords={coords} onSelect={setPicked} />
      </View>
      {shown ? (
        <Card style={{ gap: Spacing.sm }}>
          <T variant="h2">{shown.places.join(' · ')}</T>
          <MineralChips ids={shown.minerals.map((m) => m.id)} />
          <T variant="small" muted>
            Approximate: the pin marks {shown.feature}, not a collecting spot. Many sites are closed or private.
          </T>
          <LinkRow icon="map-outline" label="Open in Google Maps" onPress={() => Linking.openURL(googleMapsUrl(shown)).catch(() => undefined)} />
          {shown.state !== state && (
            <LinkRow icon="list-outline" label={`All minerals in ${stateName(shown.state)}`} onPress={() => onState(shown.state)} />
          )}
        </Card>
      ) : (
        <T variant="small" muted>
          Tap a pin to see what is known from there. Pins are approximate.
        </T>
      )}
    </View>
  );
}

/** Fallback without a map: this state's places, each opening Google Maps. */
export function PlaceLinks({ state }: { state: string }) {
  const pins = PINS.filter((p) => p.state === state).sort((a, b) => a.places[0].localeCompare(b.places[0], 'en'));
  if (MAP_AVAILABLE || !pins.length) return null;
  return (
    <Card style={{ gap: Spacing.xs }}>
      <T variant="h2">See places on a map</T>
      <T variant="small" muted>
        Opens Google Maps. Locations are approximate, and many sites are closed or private.
      </T>
      {pins.map((p) => (
        <LinkRow
          key={p.id}
          icon="location-outline"
          label={p.places.join(' · ')}
          onPress={() => Linking.openURL(googleMapsUrl(p)).catch(() => undefined)}
        />
      ))}
    </Card>
  );
}

function LinkRow({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.link, { opacity: pressed ? 0.7 : 1 }]}>
      <Ionicons name={icon} size={18} color={colors.accent} />
      <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '700', flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  map: { height: 320, borderWidth: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: TapTarget },
});
