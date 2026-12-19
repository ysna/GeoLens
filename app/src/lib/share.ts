import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type ShareOutcome = 'shared' | 'downloaded' | 'copied';

/**
 * Share text as a file through the OS share sheet. On web, download the file (and fall back to the
 * clipboard). Where file sharing is unavailable on a device, copy the text to the clipboard.
 */
export async function shareTextFile(filename: string, text: string, mimeType: string): Promise<ShareOutcome> {
  if (Platform.OS === 'web') {
    try {
      const doc = (globalThis as { document?: Document }).document;
      if (doc && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
        const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
        const a = doc.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return 'downloaded';
      }
    } catch {
      // fall through to the clipboard
    }
    await Clipboard.setStringAsync(text);
    return 'copied';
  }
  if (await Sharing.isAvailableAsync()) {
    const file = new File(Paths.cache, filename);
    if (file.exists) file.delete();
    file.create();
    file.writeSync(text);
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
    return 'shared';
  }
  await Clipboard.setStringAsync(text);
  return 'copied';
}

export async function copyText(text: string): Promise<void> {
  await Clipboard.setStringAsync(text);
}
