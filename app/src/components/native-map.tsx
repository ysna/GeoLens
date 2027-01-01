/**
 * Native map: Google Maps on Android; on iPhone Google Maps when the build has an iOS key, else Apple Maps.
 * Android's Google Maps SDK crashes without a key, so render this only when MAP_AVAILABLE is true.
 */
import Constants from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';

import type { Coords } from '@/lib/geo';
import type { Pin, Region } from '@/lib/places';
import { useTheme } from '@/lib/use-theme';

export type NativeMapProps = {
  pins: Pin[];
  region: Region;
  coords: Coords | null;
  onSelect: (pin: Pin) => void;
};

const keys = Constants.expoConfig?.extra?.googleMaps as { android?: boolean; ios?: boolean } | undefined;

export const MAP_AVAILABLE = Platform.OS === 'ios' || (Platform.OS === 'android' && keys?.android === true);
const USE_GOOGLE = Platform.OS === 'android' || keys?.ios === true;

export function NativeMap({ pins, region, coords, onSelect }: NativeMapProps) {
  const { colors, scheme } = useTheme();
  const map = useRef<MapView>(null);
  const [first] = useState(region);

  useEffect(() => {
    map.current?.animateToRegion(region, 500);
  }, [region]);

  return (
    <MapView
      ref={map}
      provider={USE_GOOGLE ? PROVIDER_GOOGLE : undefined}
      style={StyleSheet.absoluteFill}
      initialRegion={first}
      userInterfaceStyle={scheme === 'dark' ? 'dark' : 'light'}
      rotateEnabled={false}
      pitchEnabled={false}
      toolbarEnabled={false}
      accessibilityLabel="Map of notable mineral places in the United States">
      {pins.map((p) => (
        <Marker
          key={p.id}
          identifier={p.id}
          coordinate={{ latitude: p.lat, longitude: p.lon }}
          title={p.places[0]}
          description={p.minerals.map((m) => m.name).join(', ')}
          pinColor={colors.primary}
          onPress={() => onSelect(p)}
        />
      ))}
      {coords && (
        <Marker key="you" coordinate={{ latitude: coords.lat, longitude: coords.lon }} title="You are here" pinColor="#1a73e8" zIndex={10} />
      )}
    </MapView>
  );
}
