# US localities — notes and caveats

`us_localities` (0–6 per mineral) lists well-known US mining districts, mines or collecting areas for
that mineral. `us_states_common` lists states where the mineral is common in ordinary rocks;
`["*"]` means widespread nationwide. Both were compiled from general mineralogical knowledge
(classic US localities in standard references), not from a database query. Checked by
`node data/validate.mjs` (USPS codes incl. DC, ≤ 6 entries, no duplicates, no Hangul).

Status: 104 of 146 minerals have at least one locality; 32 have `us_states_common`.

## Caveats

- **Empty means "not listed", not "absent".** Where no single US locality is clearly famous for a mineral
  (e.g. orthoclase, biotite, zircon, grossular, andradite, actinolite, allanite, xenotime, crocoite),
  the list is left empty rather than guessed.
- **`["*"]` is a simplification.** Quartz, feldspars, micas, chlorite, hornblende, calcite, hematite,
  magnetite (black sand), goethite/limonite, kaolinite, pyrite and chalcedony (chert/flint) occur in
  every state, but in a few places (e.g. Florida, the Gulf Coast, Delaware) bedrock is buried
  under young sediment and good specimens are scarce.
- **State lists for `us_states_common` are indicative, not complete.** E.g. augite follows basalt
  provinces (Pacific Northwest, Hawaii, Keweenawan and Newark-basin basalts), almandine/staurolite/kyanite
  follow the Appalachian and Idaho–Montana metamorphic belts, sanidine follows young western volcanic fields.
- **Many famous localities are closed, mined out or on private land**: e.g. Elmwood mine (TN), the
  Tri-State district, Bisbee, Butte, Climax, Homestake, Getchell, Sweet Home, Red Cloud. Some are
  protected and **forbid collecting**: White Sands, Petrified Forest (national parks). Crater of Diamonds
  (AR), Great Salt Plains (OK) and Fairy Stone State Park (VA) allow limited public collecting under park rules.
  The app always shows "Collect only where it's legal".
- **Hazardous minerals are listed for information**, not as collecting suggestions: chrysotile
  (Belvidere Mtn VT, New Idria CA, Salt River Canyon AZ), tremolite-group asbestos at Libby MT,
  uraninite in the Grants district NM, cinnabar, realgar/orpiment. The app tags them on every row.
- **Name choices**: "Wolframite" at Boulder County CO is ferberite (Fe end-member); "Lake Superior agate"
  is chalcedony; Oregon sunstone is labradorite; Herkimer "diamonds" are quartz; red beryl (Wah Wah Mts.)
  and Pikes Peak amazonite are given under beryl and microcline.
- **Moderate-confidence entries** worth a second look by a mineralogist: Webster (NC) olivine/dunite,
  Robbins (NC) pyrophyllite, Mullica Hill (NJ) vivianite, Litchfield (ME) sodalite, Italian Mountain (CO)
  lazurite, Clear Creek (CA) jadeite, Shelby-area (NC) monazite placers, Dillon area (MT) talc,
  Coosa County (AL) graphite belt, Amity (NY) spinel.

## Map pins (`places.json`)

The Near you map uses `data/places.json`: one entry per `ST|place`, with coordinates copied from a named
feature in the USGS Geographic Names Information System (GNIS, public domain, December 2026 files). GNIS
no longer lists mines, so a mine is pinned at the nearest listed town, mountain or stream; `feature` says which one
and the app shows it ("Approximate: the pin marks ..."). The choice of feature was made by hand and is
worth a second look. Areas too large for one honest pin (Coast Ranges, Mother Lode, Gulf Coast salt domes...)
are listed under `regions` and get no pin. Checked by `node data/validate-places.mjs`.

## State outlines

`app/assets/us-states.json` (≈112 KB) is built by `app/scripts/build-us-states.js` from the `us-atlas`
package (`states-10m`, U.S. Census Bureau cartographic boundaries, public domain; package ISC),
simplified and rounded to 0.01°. Points within ~20 km of a simplified coastline still match the
nearest state; points near a state line may resolve to the neighbouring state, so the app always
shows the state and lets the user change it.
