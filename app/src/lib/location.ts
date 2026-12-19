import * as Location from 'expo-location';

import { roundCoord, type Coords } from './geo';

export class LocationError extends Error {}

/** Ask for foreground ("while using the app") permission and read the current position once. */
export async function getCurrentCoords(): Promise<Coords> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new LocationError('Location permission was not granted. You can still type the place.');
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return {
    lat: roundCoord(pos.coords.latitude),
    lon: roundCoord(pos.coords.longitude),
    accuracyM: pos.coords.accuracy != null ? Math.round(pos.coords.accuracy) : null,
    at: Date.now(),
  };
}
