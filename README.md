# Card Cutouts

A buildless browser tool for importing Magic deck lists and printing grouped, separate text pieces on A4 or US Letter. It lives independently of GTC-Tracker.

## Run

Serve `dist/` over HTTP, for example `python3 -m http.server 8765 --directory dist`.

Paste a list or import a `.txt` file, choose **Make cutouts**, then **Print / save PDF**. Use matching paper, 100% / Actual size, no browser headers or footers. Check the printed 50 mm ruler before cutting. Standard cutouts have a 56 mm strip width and are intended for 63 × 88 mm cards; this is an approximate modern-card layout, not a measurement of Playtest Proxies or an exact replica of any particular printing. Titles and type lines shrink to fit; long rules can shrink to about 6.5 pt. Text groups are packed in rows and kept unbroken across pages. Multiple faces are labeled separately and can appear on different sheets.

The list and settings persist in this browser's localStorage. Card lookups go directly to Scryfall; no deck storage server or analytics. Current English Oracle rules are used, and set codes can select flavor text. Card data is refreshed on a new page session. The example deck uses bundled card data.

## Sources

- Card text and symbol SVGs: https://scryfall.com/docs/api
- Beleren Proxy Bold, Matrix Bold, Magic the Gathering, and Plantin MT Pro Regular and Italic: https://github.com/Investigamer/Proxyshop/tree/main/fonts
- Font usage and provenance: https://docs.hexproof.io/proxyshop/user-guide/fonts/
- Fonts are reproduced by their source for noncommercial unofficial fan content; see that source for terms. Magic text, symbols, and related intellectual property belong to Wizards of the Coast. This is an unofficial personal fan tool.

## Verification

`node --test tests/*.test.js` tests deck parsing, quantity limits, printing selectors, and multi-face matching.

Browser checks: live Scryfall lookup, Arena set/collector number, duplicate quantities, invalid-card recovery and print blocking, split and double-faced cards, long rules and titles, multi-page A4 layout, Letter at 110%, default A4 restoration, and a 390 px wide layout. No observed text overflow or footer overlap in the checked examples. The in-app browser stalled at the native print dialog; the saved PDF, print driver, and physical paper output remain unverified.


## Background modes

- Plain white preserves the original text-only behavior.
- Matching card textures places the live text over printable panel images. Modern panels use local frame assets from https://github.com/wingedsheep/mtg-card-generator/tree/main/card-rendering/assets/img (boxes, frames, and pt_boxes), with original ownership retained by their creators and Wizards. Classic parchment panels are locally generated SVG approximations of older colored bands and text boxes. Color follows each card face; multicolor uses gold, and artifacts and lands have neutral treatments. Neither panel style recreates a chosen special printing.
- Original card-image pieces use Scryfall PNGs of a selected English printing. Name/mana, type, rules/flavor, and stats are separate crops. The printing picker searches available printings and offers pagination. Each crop can be adjusted or disabled independently. Printing choices and per-face crop rectangles persist locally. These crops reproduce the printed wording, not updated Oracle text; flavor is part of the scan. Default positions target standard modern frames; unusual layouts require review and confirmation in the crop editor before printing. Users should check every image before cutting. Crop dimensions reference a 63 × 88 mm card at 100%.

Additional browser checks: colored, artifact, and multicolor textures; original crops for Llanowar Elves, Sol Ring, and dense Questing Beast rules; live printing search; changing from M19 to EMA; crop changes; saved choices after reload; a 390 px wide picker. All checked images loaded. These are digital checks only, not printer/PDF verification.

Final background checks also covered all five colors, multicolor, artifact, land, and colorless textures across a 20-card/two-page import. No missing image assets, horizontal text overflow, or footer overlap was observed. An adventure card correctly required crop review in original-image mode.

Original-image defaults include 1 mm of extra surrounding image on each edge at 100% scale. This enlarges only the crop area, not the text or artwork scale. Trim controls target one piece or all pieces, then set all sides together or adjust top, right, bottom, and left individually from 0–3 mm, including custom crops. Crops stop at image edges. Saved custom crops record the margins at which they were edited; older shared-margin saves load into every piece. Reset this face applies defaults at the current margins. Pagination uses expanded piece widths and heights.

Matching-texture mode exposes the per-card printing picker with a flavor preview. Applying a printing changes the flavor text while retaining current Oracle rules and the selected texture style; it does not save or approve image crop areas. Printing selections are shared across modes and persist locally.

## Text and panel styles

For Plain and Matching textures, Appearance offers Modern (Beleren), 2003 (Matrix Bold), and Classic (old Magic title lettering) text styles. Titles and type lines change font; stats keep Beleren numerals at a consistent height in every generated style, and rules and italic text stay in Plantin. Matching textures separately offers Modern panels and Classic parchment panels, so typography and background can be mixed. These choices apply to any card regardless of its release date and do not change Oracle text, flavor selection, mana symbols, or the size setting. Original card-image pieces keep the lettering and panels in the chosen scan; these generated styles do not alter those images. The classic panels are inspired by older frames rather than exact copies. Fit right edge to text is an optional generated-piece setting: short name, type, and rules strips end near their content while long lines may use the full 56 mm strip. Original card-image crops continue to use their own trim margins. After making cutouts, Style individual cards opens a compact editor. Each card can follow the deck or choose Plain, Matching textures, or Original image pieces, plus its own lettering and panel texture where applicable. The optional piece section lets name/type lettering and every textured piece’s panel differ. Rules retain Plantin and stats retain Beleren. One card choice covers all copies and faces. Card and piece overrides persist locally. Mixed-mode A4 sheets reserve column space for the widest original crop while generated pieces retain their own 56 mm strip width. Original image pieces use the card’s chosen printing and crop review workflow.

Style verification used the seven-name example, including newer cards, in all three font styles with classic panels. The fonts and printable panel images loaded, title and type strips had no measured overflow, and Print remained ready. A 390 px layout had no horizontal overflow, and a saved Plain/Classic choice survived reload. Original-image mode still used only card scans. Physical paper output remains unverified.

Checks for these controls: eight core tests pass, including physical margin expansion, image-edge bounds, and legacy/custom crop preservation without cumulative expansion. Browser checks covered 11 cards at 1–3 mm, repagination, 90% scale, a saved custom crop, margin restoration after reload, M19-to-EMA flavor selection and reload persistence, and the 390 px printing picker. No measured piece overflow or footer overlap in these checks. Physical print and PDF output remain unverified.

## Printing dates

The main Appearance panel can apply newest, oldest, or closest-to-date printings to the entire imported deck in either textured or original-image mode. It searches released English paper printings; the per-card picker handles overrides. A four-digit year targets July 1 of that year, and an exact date uses YYYY-MM-DD. Closest-date search compares the last release on or before the target with the first on or after it; equal distances prefer the earlier date. Cards first printed after the target still receive their closest available printing. Searches run four card names concurrently, with a shared 125 ms spacing between request starts and a 20-second timeout per request. Results apply together after the search finishes; cancellation or a request error preserves current choices. Cards without an eligible paper printing keep their existing selection and are named in the status. Date preferences and chosen printings persist locally. Selecting old or unusual frames still requires crop review in original-image mode.

Date verification: ten core tests pass, including year/date validation, nearest-before/after, exact matches, ties, and missing-sided candidates. Browser checks exercised all three modes with live Scryfall data, the year 2000 across Llanowar Elves and Questing Beast, invalid date recovery, cancellation, manual override after bulk selection, original-image crop review, persistence after reload, and the 390 px picker without horizontal overflow.

Per-side margin verification: All sides increased a checked cutout by 1 mm on each edge; changing Left changed only width and horizontal crop offset, and changing Top changed only height and vertical offset. The mixed values display a blank All sides field. Eleven core tests pass, including asymmetric crop edges and persistence calculations.
