# P0 visual audit fixes

This branch targets the six P0 items in the 16 December 2026 review. It starts from Fashigram release `5e4b21e`. The tests use the shared-login schema in a disposable database, synthetic accounts and a local Next server. They do not need a Supabase key, a hosted database connection or a live Coordex session.

## Acceptance checks

| Audit item | Implementation | Regression coverage |
| --- | --- | --- |
| 01 · Layout | One global sticky header and bottom navigation. Local headings retain their own hierarchy. Direct entries have a Home fallback. | Home, Style, Settings and Circles. Check header starts at zero, one nav, one header, no width overflow and direct-entry Back. |
| 02 · Themes | Theme-aware surfaces, legible text and outlines, labelled fields, pink accents and reduced motion. | Computed contrast on Home controls in light and dark. Chrome viewport checks at 320, 390, 768 and 1440 px. |
| 03 · Controls | Native links and buttons, current-page labels, keyboard-operable style search, dismissible dialogs and drawer. Hide the Settings entry until it is useful. | Search, dependent parent and substyle, keyboard activation, Escape and focus return, real tile navigation. |
| 04 · Feed | Separate pending, first post, no matches and failed request states. Retry keeps selections. Preserve time-decayed declared votes on Top. | Empty and populated data, incorrect filters, failed reads, ranking failure and successful retry. |
| 05 · Posting | Gate the picker, allow only a fixed Create return through shared sign-in, keep photo order and retry individual failures. Block double submit. Publish the post, ordered records and initial vote in a single database call. | Invalid file, failed upload, retry, failed submission, unchanged key replay, edited content, initial vote rollback and successful redirect. Check both Post and Retry post above navigation on a short 320 px screen. |
| 06 · Circles | Fetch memberships for the signed-in user. An invitee may accept only their own pending invitation. Respect owner-only description edits. Show success only after Spotlight writes return a row. | Guest, unrelated, owner, invitee and member. Failed Accept, blocked role changes, creation retry, duplicates, add/remove failures, reload, attribution and ordered cover. |

## Database dependency

The isolated migration is [20261217040000_fashigram_p0.sql](../web/supabase/migrations/20261217040000_fashigram_p0.sql). It depends on the shared Fashigram schema in `20261217014353_shared_dressing_room_and_scoped_fashigram.sql`. The historic unprefixed SQL in `web/` defines a different schema.

The new `/api/posts` endpoint calls `fg_publish_post`. Existing row policies still verify the scoped member, image ownership, URL and vote. The database assigns the post ID. An author-scoped UUID identifies one submission, so a lost response can be retried without duplicating a post or reapplying an undone vote. Reusing that key with different content fails. Uploaded objects remain separate from this database transaction. Closing the tab or abandoning an upload does not save a draft or clean up storage.

The invitation change grants update only on status and join time. Its policy permits a transition from an invited member to an active member for the current scoped identity. No owner, invitee ID or role can be changed through that grant. This migration has been exercised only in memory. Any future release needs the database change before the matching web app.

## Repeating the tests

Use the locked web dependencies with Node. The test runner looks for `playwright-core` and `@electric-sql/pglite` in the test environment. Set `PW_TEST` and `PGLITE_TEST` to local module paths when using separate tools, and `CHROME_TEST` to the Chrome executable. No runtime packages were added.

1. From `web/`, run `npx tsc --noEmit --incremental false`, `npm run lint` and `npm run build -- --webpack`. The offline check used the existing local Outfit font through Next’s Google font mock. Start that build with `npm start -- --hostname 127.0.0.1 --port 3261` in a credential-free environment.
2. From the repository root run `node tests/p0-auth.cjs`, `node tests/p0-home.cjs`, `node tests/p0-create.cjs` and `node tests/p0-circles.cjs`. Set `P0_SHOTS` to an existing directory for optional screenshots. The in-browser network fixtures model API and upload responses. Application routes, rendering, controls and navigation run in Chrome.
3. Set `FASHIGRAM_FIXTURE` to the synthetic shared-login lab’s `fixture.sql` and `FASHIGRAM_BASELINE` to the baseline SQL path above. Run `node tests/p0-db.cjs`. It creates and closes a fresh in-memory Postgres instance, exercises the scoped session exchange and policies, injects failures at each insert, and links the real TypeScript store and publish handler to SQL through a local RPC adapter.

These tests leave hosted account handoff, hosted storage, PostgREST and real-device testing for a future staged release. Original wardrobe artwork, the grid redesign, logo work, new gallery features, style-page ranking and saved substyles remain outside P0.
