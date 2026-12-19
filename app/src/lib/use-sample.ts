import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { loadSamplePhotos } from './sample-photos';
import { useSession } from './session';

/** Start the offline "Try a sample specimen" demo (Identify tab, Lessons). */
export function useStartSample(): { start: () => void; busy: boolean } {
  const { startSample } = useSession();
  const [busy, setBusy] = useState(false);
  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      startSample(await loadSamplePhotos());
      router.push('/result');
    } catch {
      Alert.alert('Sample unavailable', "Couldn't load the sample specimen.");
    } finally {
      setBusy(false);
    }
  };
  return { start: () => void start(), busy };
}
