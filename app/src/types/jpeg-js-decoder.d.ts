/** The decoder alone: the package entry also loads an encoder that expects Node's Buffer. */
declare module 'jpeg-js/lib/decoder' {
  export default function decode(
    data: Uint8Array,
    options: { useTArray: true; formatAsRGBA?: boolean },
  ): { width: number; height: number; data: Uint8Array };
}
