# Card Cutouts

A buildless browser tool for importing Magic deck lists and printing grouped, separate text pieces on A4 or US Letter. It lives independently of GTC-Tracker.

## Run

Serve `dist/` over HTTP, for example `python3 -m http.server 8765 --directory dist`.

Paste a list or import a `.txt` file, choose **Make cutouts**, then **Print / save PDF**. Use matching paper, 100% / Actual size, no browser headers or footers. Check the printed 50 mm ruler before cutting. Standard cutouts have a 56 mm strip width and are intended for 63 × 88 mm cards; this is an approximate modern-card layout, not a measurement of Playtest Proxies or an exact replica of any particular printing. Titles and type lines shrink to fit; long rules can shrink to about 6.5 pt. Text groups are packed in rows and kept unbroken across pages. Multiple faces are labeled separately and can appear on different sheets.

The list and settings persist in this browser's localStorage. Card lookups go directly to Scryfall; no deck storage server or analytics. Current English Oracle rules are used, and set codes can select flavor text. Card data is refreshed on a new page session. The example deck uses bundled card data.

## Sources

- Card text and symbol SVGs: https://scryfall.com/docs/api
- Beleren Proxy Bold, Plantin MT Pro Regular and Italic: https://github.com/Investigamer/Proxyshop/tree/main/fonts
- Font usage and provenance: https://docs.hexproof.io/proxyshop/user-guide/fonts/
- Fonts are reproduced by their source for noncommercial unofficial fan content; see that source for terms. Magic text, symbols, and related intellectual property belong to Wizards of the Coast. This is an unofficial personal fan tool.

## Verification

`node --test tests/*.test.js` tests deck parsing, quantity limits, printing selectors, and multi-face matching.

Browser checks: live Scryfall lookup, Arena set/collector number, duplicate quantities, invalid-card recovery and print blocking, split and double-faced cards, long rules and titles, multi-page A4 layout, Letter at 110%, default A4 restoration, and a 390 px wide layout. No observed text overflow or footer overlap in the checked examples. The in-app browser stalled at the native print dialog; the saved PDF, print driver, and physical paper output remain unverified.


## Background modes

- Plain white preserves the original text-only behavior.
- Matching card textures places the live text over local modern frame assets. Color follows the individual face; multicolor uses gold, artifacts and lands have neutral treatments. It is not a recreation of a chosen special printing. Assets are from https://github.com/wingedsheep/mtg-card-generator/tree/main/card-rendering/assets/img (boxes, frames, and pt_boxes), with original ownership retained by their creators and Wizards. Images are positioned through CSS without modifying the source bitmap files.
- Original card-image pieces use Scryfall PNGs of a selected English printing. Name/mana, type, rules/flavor, and stats are separate crops. The printing picker searches available printings and offers pagination. Each crop can be adjusted or disabled independently. Printing choices and per-face crop rectangles persist locally. These crops reproduce the printed wording, not updated Oracle text; flavor is part of the scan. Default positions target standard modern frames; unusual layouts require review and confirmation in the crop editor before printing. Users should check every image before cutting. Crop dimensions reference a 63 × 88 mm card at 100%.

Additional browser checks: colored, artifact, and multicolor textures; original crops for Llanowar Elves, Sol Ring, and dense Questing Beast rules; live printing search; changing from M19 to EMA; crop changes; saved choices after reload; a 390 px wide picker. All checked images loaded. These are digital checks only, not printer/PDF verification.

Final background checks also covered all five colors, multicolor, artifact, land, and colorless textures across a 20-card/two-page import. No missing image assets, horizontal text overflow, or footer overlap was observed. An adventure card correctly required crop review in original-image mode.

Original-image defaults include 1 mm of extra surrounding image on each edge at 100% scale. This enlarges only the crop area, not the text or artwork scale. Saved crop overrides remain unchanged; Reset this face applies the roomier defaults. Pagination uses the expanded piece heights.
