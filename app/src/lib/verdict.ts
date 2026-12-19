import { appVersion } from '@/constants/app-info';

import { sendFeedback } from './api';
import { feedbackFromRecord } from './feedback';
import { history, type HistoryRecord } from './history';
import { settings } from './use-settings';
import type { UserVerdict, VerdictBasis } from './types';

/**
 * Save the user's verdict on a specimen. If (and only if) "Help improve accuracy" is ON, send the
 * anonymous feedback record once per specimen — fire-and-forget, failures ignored.
 */
export async function saveVerdict(
  id: string,
  input: { verdict: UserVerdict; labelId: string | null; labelName: string | null; basis?: VerdictBasis }
): Promise<HistoryRecord | null> {
  const { basis, ...rest } = input;
  const verdict = { ...rest, at: Date.now(), ...(basis && input.verdict !== 'unsure' ? { basis } : {}) };
  // The basis stays on the device: the /feedback contract has no field for it.
  let rec = await history.update(id, (r) => ({ ...r, verdict }));
  if (!rec) return null;
  const { shareAccuracy } = await settings.get();
  if (shareAccuracy && !rec.feedbackSent && !rec.sample) {
    const payload = feedbackFromRecord(rec, appVersion());
    if (payload) {
      sendFeedback(payload);
      rec = (await history.update(id, (r) => ({ ...r, feedbackSent: true }))) ?? rec;
    }
  }
  return rec;
}
