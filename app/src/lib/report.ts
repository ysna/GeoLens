import { REPO_URL } from '@/constants/app-info';

/**
 * "Report a problem": a prefilled GitHub issue (no support email yet). The report carries only the
 * screen, mineral id(s) and app version — never photos, location or notes. Pure (unit-tested).
 * The link works only while REPO_URL points at a public repository with issues enabled.
 */

export type ReportContext = {
  /** Where the report was started. */
  screen: 'result' | 'mineral' | 'record';
  /** Encyclopedia id (or name) of the mineral shown, if any. */
  mineralId?: string | null;
  /** Display name, for the issue title. */
  mineralName?: string | null;
  /** Other candidate ids on a result, for "wrong ID" reports. */
  candidates?: (string | null)[];
  appVersion: string;
  platform?: string;
};

export function reportTitle(c: ReportContext): string {
  const what = c.mineralName || c.mineralId;
  return what ? `Problem report: ${what} (${c.screen})` : `Problem report (${c.screen})`;
}

export function reportBody(c: ReportContext): string {
  const cands = (c.candidates ?? []).filter((x): x is string => !!x);
  return [
    '**What was wrong?** (tick one)',
    '- [ ] Wrong identification',
    '- [ ] Wrong mineral data',
    '- [ ] App bug',
    '',
    '**Details** (what you expected, what you saw):',
    '',
    '',
    '---',
    `Screen: ${c.screen}`,
    `Mineral id: ${c.mineralId || 'n/a'}`,
    ...(cands.length ? [`Candidates: ${cands.join(', ')}`] : []),
    `App version: ${c.appVersion}`,
    ...(c.platform ? [`Platform: ${c.platform}`] : []),
    '',
    '_No photos or location are included. Please do not add personal details._',
  ].join('\n');
}

export function issueUrl(c: ReportContext, repoUrl: string = REPO_URL): string {
  const base = repoUrl.replace(/\/+$/, '');
  return `${base}/issues/new?title=${encodeURIComponent(reportTitle(c))}&body=${encodeURIComponent(reportBody(c))}`;
}

/** Plain text for "Copy report text". */
export function reportText(c: ReportContext): string {
  return `${reportTitle(c)}\n\n${reportBody(c)}`;
}
