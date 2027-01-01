import type { NativeMapProps } from './native-map';

/** No native map on the web build; PlacesSection shows the list instead. */
export const MAP_AVAILABLE = false;

export function NativeMap(_: NativeMapProps) {
  return null;
}
