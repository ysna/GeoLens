/**
 * "Can I collect here?" — US collecting rules by land type (pure data).
 *
 * The app cannot tell which land type the user is standing on, so these are rules by land manager,
 * never a verdict for an exact spot. Every `url` was checked on the official site (Dec 2026);
 * see the report in the PR / commit for what each source says.
 */

export type Verdict = 'no' | 'limited' | 'ask';

export type CollectingRule = {
  id: string;
  /** Land type, as a short heading. */
  land: string;
  verdict: Verdict;
  /** One or two short sentences. */
  text: string;
  /** Regulation or law it rests on (shown small), '' when it is ordinary property law / varies. */
  cite: string;
  /** Official page confirmed to exist; '' when there is no single official page. */
  url: string;
};

export const COLLECTING_RULES: CollectingRule[] = [
  {
    id: 'nps',
    land: 'National Parks & NPS Monuments',
    verdict: 'no',
    text: 'Taking rocks, minerals or fossils is prohibited (a few rare, park-specific exceptions).',
    cite: '36 CFR 2.1',
    url: 'https://www.nps.gov/articles/recreational-collection-of-rocks-and-minerals-legal-instruments.htm',
  },
  {
    id: 'blm',
    land: 'BLM public land',
    verdict: 'limited',
    text:
      'Reasonable amounts of rocks and minerals for personal, non-commercial use are generally allowed — not in campgrounds, picnic sites or wilderness. Petrified wood: up to 25 lb plus one piece a day, 250 lb a year.',
    cite: '43 CFR 8365.1-5',
    url: 'https://www.blm.gov/Learn/Can-I-Keep-This',
  },
  {
    id: 'usfs',
    land: 'National Forests (US Forest Service)',
    verdict: 'limited',
    text: 'Small amounts of common rocks for personal hobby use are generally OK. Special areas may differ — ask the ranger district.',
    cite: '36 CFR 228',
    url: 'https://www.fs.usda.gov/sites/default/files/fs_media/fs_document/rhbrochureFS1091.pdf',
  },
  {
    id: 'claims',
    land: 'Mining claims',
    verdict: 'no',
    text: "Don't collect on an active claim without the claim holder's permission.",
    cite: '',
    url: 'https://www.blm.gov/programs/recreation/rockhounding',
  },
  {
    id: 'fossils',
    land: 'Vertebrate fossils (federal land)',
    verdict: 'no',
    text: 'Bones and teeth need a permit, issued only to qualified researchers.',
    cite: 'Paleontological Resources Preservation Act',
    url: 'https://www.fs.usda.gov/science-technology/geology/paleontology/casual-collecting',
  },
  {
    id: 'state',
    land: 'State parks',
    verdict: 'ask',
    text: 'Varies by state and often prohibited. Check with the park.',
    cite: '',
    url: '',
  },
  { id: 'private', land: 'Private land', verdict: 'ask', text: "Only with the owner's permission.", cite: '', url: '' },
  { id: 'tribal', land: 'Tribal lands', verdict: 'ask', text: "Only with the tribe's permission.", cite: '', url: '' },
];

/** Official USGS land-status map (PAD-US Data Explorer). The page links to the live map. */
export const LAND_STATUS_MAP_URL = 'https://www.usgs.gov/tools/pad-us-data-explorer';

export const COLLECTING_CAVEAT = 'Rules change and vary locally — check with the land manager before collecting.';

export const LEAVE_NO_TRACE = 'When in doubt, observe and photograph instead. Fill any holes and leave no trace.';

export const VERDICT_LABEL: Record<Verdict, string> = { no: 'No', limited: 'Limited', ask: 'Ask first' };
