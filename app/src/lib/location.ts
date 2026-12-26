import * as Location from 'expo-location';

import { roundCoord, type Coords } from './geo';

export class LocationError extends Error {}

const GPS_TIMEOUT_MS = 45_000;
const LAST_KNOWN_MAX_AGE_MS = 10 * 60_000;

/**
 * High accuracy uses the GPS chip. "Balanced" leans on cell towers and Wi-Fi, which are missing in
 * remote places. A first GPS fix without signal can be slow, so fall back to a recent known position.
 */
async function readPosition(): Promise<Location.LocationObject> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), GPS_TIMEOUT_MS);
      }),
    ]);
  } catch (e) {
    const last = await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS }).catch(() => null);
    if (last) return last;
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Ask for foreground ("while using the app") permission and read the current position once. */
export async function getCurrentCoords(): Promise<Coords> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new LocationError('Location permission was not granted. You can still type the place.');
  const pos = await readPosition();
  return {
    lat: roundCoord(pos.coords.latitude),
    lon: roundCoord(pos.coords.longitude),
    accuracyM: pos.coords.accuracy != null ? Math.round(pos.coords.accuracy) : null,
    at: Date.now(),
  };
}
