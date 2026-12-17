# P1 visual refresh

Local development on `codex/p1-visual-refresh`, based on `5e4b21e` plus [P0](p0-visual-fixes.md). Covers items 07–14 of the December visual audit. No deployment, live migration or changes to Coordex.

## Behavior to review

- **07 · Identity.** The header uses the compact 40 px study with Outfit. Browser, Apple and sharing previews use matching assets. The original transparent master is unchanged. Review the mark at actual size before releasing.
- **08 · Discovery.** A 390 px screen has two 176 × 220 px tiles. Three columns start at 660 px. Desktop adds a filter rail. Full bylines wrap. An archive uses three columns even on mobile, with month headings.
- **09–10 · Images.** The cover uses a 4:5 crop. Detail and full screen contain the selected original aspect ratio. The shared image component reserves space in its parent and requests sized variants of local assets and public Fashigram storage images. Other URLs use the source directly. A failed optimized request retries the original. Ordered thumbnails, counter, Previous and Next, keyboard arrows, swipe, Escape and focus return are available as applicable.
- **11 · Voting.** Tap a chip to vote or undo. The declaration stays first. The plus is separate and disappears at two suggested styles. A suggestion casts its first vote. Counts can return to zero. Help explains the rules. A pending write blocks another tap. No voter names appear.
- **12 · New and Top.** Home and style pages default to New, newest first. Top uses the same calculation on both pages, `declared votes / log10(10 + age in hours)`, with newer posts first on a tie. Suggested votes are excluded. Changing the parent clears a dependent substyle. Country still defaults to Everywhere.
- **13 · Create.** Move or remove photos, choose an optional substyle, add optional descriptions of up to 240 characters and preview the ordered look. The first photo is the cover. Descriptions, paths and URLs move together. The editor adds no persistent local drafts. Existing uploads remain separate from publishing.
- **14 · Profile.** The archive stays chronological. Include suggested styles starts checked. Loading and failures have distinct states. Owner previews, link visibility and inclusion on the public profile remain separate. The active avatar, existing artwork and wardrobe come from the existing integration. Editing stays in the Dressing Room.

## Dependencies and checks

The updated reads and writes need [the P1 schema](../web/supabase/migrations/20261217050000_visual_refresh.sql) after P0 and before a future app rollout. It adds nullable fields for substyle and photo description and a six-argument publishing function. The original signature remains available. Keep the substyle constraint aligned with `data/styles.ts` in future migrations. The tests applied both migrations only to in-memory PostgreSQL.

Run TypeScript without emit, ESLint and a Next production build from `web/`. Use a credential-free build on `127.0.0.1:3261`. From the repository root run `node tests/p1-visual.cjs` and the P0 scripts listed in the P0 notes. Set `PW_TEST` to the local playwright-core installation and `CHROME_TEST` to Chrome. Optional `P1_PHOTOS` supplies a 3 × 2 study sheet and `P1_SHOTS` an existing output directory. Browser API calls are intercepted. The database suite separately exercises savePost through the Next route and a local RPC adapter.

The 390 px first tile retained its measured bounds while the image response was held and after decoding. For the six audit JPEG fixtures, Next's local 360 px WebP transformation at quality 75 produced 129,264 bytes from 559,704 bytes. This measures sample encoding only. Actual transfers depend on viewport, pixel density, originals and cache. The local optimizer endpoint also returned WebP for a static PNG.

Chrome covered 320, 390, 768 and 1440 px, dark and light Home, one to three photos, landscape and tall examples, keyboard and synthetic swipe, duplicate and failed votes, ordering, preview, a revoked viewer link, profile visibility and the monthly archive. Before release, check real devices, screen readers, live image delivery and the hosted API against the new schema in staging. No field performance or production account tests were run.
