## P2.4 in isolated development

The app implementation is in [the Fashigram credits components](../../web/src/app/credits/), the Next routes and [the local SQL migration](../../web/supabase/migrations/20261217050335_street_snap_credits.sql). Coordex staging adds a verified **Worn in** link and a fallback for an empty image slot. The offline [design study](index.html) remains available separately.

### What to try

- Open the local post and select **What I wore** or **Coordinate name**. Choose the numbered piece in the dialog, the caption or the photo. The popup stays on the post. Only an explicit Coordex action opens a separate tab.
- In the item tab, **Worn in** leads to the exact test coordinate. There is no coordinate reference on a piece outside that saved layout. A revoked item or share stops resolving.
- The preview is signed out. The automated author flow uses a disposable scoped session. On Create, add photos and choose **What I wore · Add from Coordex**. Search eligible public pieces, choose the optional full coordinate separately, edit the short labels, reorder and place pins, then review and confirm. The pencil edits existing credits. Removing the last link restores the plain post.
- Reordering photos moves their pins. A removed photo drops its pins and keeps the list when other photos remain. If markers overlap, the app tries nearby positions and retains the numbered caption as a fallback. The full-screen gallery stays clean.

### What was tested

A read-only source check found one eligible public wardrobe item, one saved layout with a single piece, and zero published coordinate shares. The local sample used the public item name, ID, category and displayed photo, plus the layout placement and membership. No owner account, credentials, private notes or draft title were copied. The layout has no selected image. The test creates a disposable share called **Studio test look**, first unlisted and then public locally. The linked coordinate uses the approved item's primary image for the empty slot. The original saved layout and visibility stay unchanged. Eight synthetic accessories exercise the nine-label design.

Two real Next.js apps ran against a local HTTP adapter and in-memory PostgreSQL. The new RPCs, scoped membership, author vote and credit writes use SQL. The adapter emulates the subset of PostgREST and Storage needed by the apps. Auth uses synthetic users, a scoped exchange and a browser cookie. Chrome intercepts uploads. The lab substitutes the loopback image origin in the baseline policy. It does not exercise hosted login, live uploads, Supabase's hosted grants or a real published link.

The tests cover publishing two photos, moving a pinned photo, editing credits, keyboard and phone interactions, item and coordinate tabs, an unrelated accessory, the image fallback, unrelated users, anonymous readers, wrong origins, rollback, replay, disabled closets, revoked memberships, unpublished coordinates and private items. The earlier P0 and P1 tests cover ordinary publishing, navigation, votes, filters, profiles, avatars, Circles and Spotlight.

### Repeat locally

Use the P1 web dependencies and the isolated Coordex checkout. Leave hosted environment files out of both. In Fashigram set `FASHIGRAM_SNAP_LAB=1` at **build and run time**. The feature is disabled by default and on Vercel. The local endpoints are fixed to Fashigram `127.0.0.1:3271`, Coordex `localhost:3272/x` and adapter `127.0.0.1:3273`.

1. Point `FASHIGRAM_FIXTURE` and `FASHIGRAM_BASELINE` to the shared lab fixture and shared login SQL as described in [the P0 notes](../p0-visual-fixes.md). Set `PGLITE_TEST`, `PW_TEST` and `CHROME_TEST` as needed. Optional `SNAP_SAMPLE` and `SNAP_PHOTO` are local files outside Git. Omit them for synthetic data. Set `SNAP_OUT` to an existing directory for screenshots.
2. In Fashigram `web/` run the TypeScript and lint checks, then `npm run build -- --webpack` and `npm start -- -H 127.0.0.1 -p 3271`. For an offline build use the P1 font mock.
3. In Coordex staging set `FASHIGRAM_SNAP_LAB=1`, `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3273` and `NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_local_only`. Start `npm run dev -- --webpack -H 127.0.0.1 -p 3272`.
4. From the Fashigram root run `node tests/p24-db.cjs` and `node tests/p24-e2e.cjs`. Run `node tests/p24-preview.cjs` **after** the tests for the guest preview. Both the preview and browser tests use port 3273. Stop the preview before re-running the browser suite. All Postgres state disappears when the runner exits.

### Production

See the [release record](production.md) for the live demo, migration history and checks. Keep the lab flag off outside local development. Use a disposable database for the scripts above. Production already has the combined migration.

Further testing should cover simultaneous edits, large wardrobes, thumbnail traffic and rate limits.
