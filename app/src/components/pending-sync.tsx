import { useEffect } from 'react';
import { AppState } from 'react-native';

import { pendingSync } from '@/lib/pending';

const RETRY_MS = 60_000;

/** Identifies specimens saved without signal: on launch, on return to the app, and every minute while open. */
export function PendingSync() {
  useEffect(() => {
    const go = () => {
      if (AppState.currentState !== 'background') pendingSync.auto().catch(() => undefined);
    };
    go();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && go());
    const timer = setInterval(go, RETRY_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);
  return null;
}
