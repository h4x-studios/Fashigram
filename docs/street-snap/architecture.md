# What I Wore · Technical design

[Feature brief](README.md) · [Clickable study](index.html)

**Status** — [Isolated implementation and runbook](development.md). The remainder describes the release design and future acceptance gates. The evidence below comes from the isolated Fashigram P1 copy on top of `5e4b21e` and the local Coordex staging checkout at `0a58bb6`. A read-only check confirmed the source columns and available sample. Verify all grants and policies separately before rollout. The only database writes in this work ran in disposable PostgreSQL.

## Existing integration points

| Source | Behavior and consequence |
|---|---|
| Fashigram `web/src/supabase/shared.ts` and `docs/shared-avatar-integration.md` | Fixed Coordex origin `https://co-or.de/x`. Host-only session cookie, server-side session header, publishable key. Keep both apps' cookies separate. |
| Coordex `supabase/migrations/20261217014353_shared_dressing_room_and_scoped_fashigram.sql` | `shared.app_memberships` maps the shared account to app-specific profile references. `fg_posts.user_id` is a Fashigram profile reference. A wardrobe owner is the underlying account. Comparing these IDs directly or matching usernames is incorrect. |
| Fashigram `web/src/app/create/page.tsx`, `api/posts/route.ts`, `supabase-store.ts` and P0/P1 migrations | Existing ordered photo publishing, replay key, author vote, substyle and description support. Preserve the path for ordinary posts. |
| Fashigram `web/src/app/post/PostDetailClient.tsx` and `post/Gallery.tsx` | Render credits on detail only. Use the actual selected photo and its visible content rectangle, never a feed crop. |
| Coordex `src/app/(public)/item/[itemId]/page.tsx` and `src/lib/services/publicClosetService.ts` | `/x/item/{itemId}` is the stable standalone destination for public, active, undeleted items. The standalone page currently supplies an empty coord usage list. |
| Coordex `src/app/(public)/closet/[username]/item/[itemId]/page.tsx` and `src/lib/services/publicItemCoordUsageService.ts` | The handle-scoped page can show public coord usage. Some handle-scoped paths allow unlisted items. Do not treat a working URL as publication consent. |
| Coordex `src/app/(public)/coord/[shareToken]/page.tsx`, `src/lib/services/coordShareService.ts` and `publicCoordShareService.ts` | `/x/coord/{shareToken}` can serve active unlisted shares. New shares default to unlisted. Republish can update the existing share record and snapshot. Require explicit public visibility and pin the approved publication version. |
| Coordex `src/lib/services/publicCoordItemCreditService.ts` | Existing server-side credit logic is a starting point for reverse links. Verify active ownership, visibility and snapshot membership, including the standalone route when a public closet is disabled. |

## Integration with the existing post screen

- Insert an optional `OutfitCredits` section between the gallery and voting in `post/PostDetailClient.tsx`. Keep one centered column. Place the **What I wore** button and optional **Coordinate name** with its approved title above a compact ordered list. Use buttons for the numbered labels and hide the section when there are no credits. Keep the declared style, votes and suggestion controls. Omit the voting help disclosure on this screen.
- Let `post/Gallery.tsx` report the active photo. Overlay numbered buttons as siblings of the full-screen trigger. Keep the full-screen image clean. Highlight a marker and its matching label together on hover and focus. The eye controls markers independently. Reserve the pencil for the owner.
- Use one native `<dialog>` with an accessible title. The heading and coordinate name open the overview. A marker, label or grid tile opens the corresponding piece. Track the selected piece by stable reference. Show the snap beside the numbered grid on wide screens. Give the grid the full available width on phones. For a coordinate alone, show the named look without the grid. Keep the close button reachable on short screens.
- In piece detail, use only an eligible thumbnail, approved category and approved display name. Fall back to the short label. Include previous and next buttons, arrow keys and **All pieces**. Keep focus inside the open dialog. Closing via Escape, backdrop or close button restores the opening control, scroll position and photo. Close or refresh on withdrawal or failed revalidation and use a surviving focus target. Browsing the dialog never changes the URL or adds history entries.
- Only the explicit **View in Coordex** and **View item in Coordex** actions should resolve the respective public destinations through the proposed routes below. In this offline study they show sample destinations inside the dialog. Keep a link back to the chosen coordinate from a piece only when membership is confirmed.
- Reuse the current icon set, theme variables and typography. Compose the credit editor with the app's existing dialog conventions. The static study uses a local copy of P1 CSS and the built Outfit font to work offline. In the app, use the actual shared components and CSS modules. Do not ship the study’s HTML, duplicate stylesheet, generated samples or preview controls.

## Recommended boundary

Coordex remains authoritative for wardrobe items, published coords and source visibility. Fashigram owns the approved editorial choices for each post. Use the existing shared Supabase database with a **private association layer**, narrow RPCs and same-origin Fashigram routes. Do not add wardrobe tables to the generic `/api/data/[table]` relay. Do not copy closets, source images or account identifiers into public post JSON. No new OAuth flow or service-role credential is needed.

```mermaid
flowchart LR
  A[Author in Fashigram] --> B[Owner-only picker and approval]
  B --> C[Scoped session and both memberships]
  C --> D[(Private credit sets and pins)]
  C --> E[(Coordex items and published snapshots)]
  V[Visitor on a snap] --> F[Public credit resolver]
  F --> D
  F --> E
  F --> G[Approved labels and opaque links]
  G --> H[Recheck on click]
  H --> I[Coordex public item]
  H --> J[Coordex public coord]
  I -->|Verified membership only| J
```

### Private records to propose

Names are illustrative. Use a non-exposed schema, explicit foreign keys and least-privilege grants. Deny direct client table access. Resolve the post author through the post rather than duplicating account data.

| Record | Key fields | Invariant |
|---|---|---|
| `snap_sets` | `post_id` primary key, `revision`, `approved_at`, optional `share_id`, `snapshot_id`, `publication_version`, `coord_label`, random `coord_ref` | Zero or one approved coord per post. All coord fields present together. References bind the exact published version. |
| `snap_pieces` | internal key, random `piece_ref`, `post_id`, `wardrobe_item_id`, `position`, `public_label`, optional approved display name, approved category, optional approved image reference, source visibility generation | Unique item and position per post. One row may have several photo pins. Piece need not belong to the coord. |
| `snap_pins` | `post_id`, piece key, `fg_post_images.id`, garment `x,y`, optional label `x,y` | Composite FKs enforce the same post on both sides. Unique per piece and photo. Finite coordinates in [0,1]. |
| `snap_approvals` or existing publish receipt | author-scoped request key, operation, payload digest, result revision | Exact retries return the original result. Changed payload with the same key conflicts. Avoid logging private content. |

Index item and share references for withdrawal, plus post and photo lookups. Cascade on post deletion and pin removal. A removed item must drop its own credits without deleting other rows. Clear coord fields together on share deletion. Keep withdrawals durable through source visibility generations or transactional invalidation, including membership revocation. Re-publication must require fresh approval. Never repoint an old public credit reference to a different target.

## Proposed request contracts

| Route | Authority | Work |
|---|---|---|
| `GET /api/credits/picker` | Valid scoped owner session | Search and paginate own eligible public items and shares. Return opaque selection handles, safe labels, eligible thumbnails and membership in a selected version. No private inventory in the browser response. |
| `POST /api/posts` | Current author, same origin | Optional approved credits payload. Validate against saved photos and sources in the same publication transaction. Preserve existing P1 operation when omitted. |
| `GET /api/posts/{id}/credits` | Visibility of the post, including guests | One batched resolution for the visible list, linked coord and pin placement. No hidden counts, owner status or internal IDs. |
| `PUT /api/posts/{id}/credits` | Author only, same origin | Replace the whole set with expected revision and request key. Empty set withdraws all. Return 409 if approval is stale. |
| `GET /go/piece/{ref}` and `GET /go/coord/{ref}` | Public, rechecked | Look up a random reference and re-evaluate eligibility. Construct an allowlisted Coordex URL server-side. Use a temporary redirect or a neutral unavailable page with a route back. |

No arbitrary URLs in writes, query strings or redirect targets. Set no-store on credit reads, picker results, thumbnails, redirects and error responses. Use no-referrer, avoid automatic link prefetch, suppress sensitive values in logs and analytics, validate write Origin, method and body size, and bound search and link request rates. Return the same unavailable response for unknown and inaccessible objects.

Example public read, with illustrative opaque references and one row shown:

```json
{
  "pieces": [{
    "label": "Star bag",
    "displayName": "Plush star bag",
    "category": "Bag",
    "href": "/go/piece/example-piece",
    "pins": [{"photoIndex": 0, "x": 0.82, "y": 0.63, "labelX": 0.91, "labelY": 0.58}],
    "inCoord": true
  }],
  "coord": {"title": "Lucky Star", "href": "/go/coord/example-coord"}
}
```

Use array order for numbers. Internal IDs, wardrobe URLs, raw share tokens, draft references, purchase data and other outfit history stay out of this response. The eventual browser navigation necessarily reveals the destination's public item ID or share token. Opaque references prevent exposing those identifiers in the feed and make withdrawal enforceable at Fashigram's boundary. They do not erase an already visited destination.

## Authorization and link resolution

1. **Write identity.** Derive the shared member from the existing scoped session, require both app memberships active, and verify the Fashigram profile owns the post. On public reads resolve the author from the post's profile reference, independent of visitor identity. Never trust an owner supplied by a client.
2. **Item.** Validate the member owns the exact item. Require public visibility, active lifecycle, no deletion and an anonymously readable standalone item page. Apply the public destination's actual policy. Do not broaden disabled closet access or fall back to a handle-scoped unlisted route. If a thumbnail cannot be served safely, show the text link alone. Serve only eligible derivatives via a revocable route, without exposing storage paths.
3. **Coord.** Require the same owner, active share, public visibility, no unpublish date, valid token and the exact approved snapshot and publication generation. Verify all visible snapshot pieces and media are safe for public linking, including pieces not separately credited. Withhold the coord if any would expose a now-ineligible piece. Do not assume the share's own RPC applies this stricter standard. A title or version change invalidates the coord approval. No automatic fallback to another outfit with similar items.
4. **Membership.** Only a matching `outfit_layout_snapshot_items` row for the specific approved snapshot and wardrobe item earns `inCoord`. The same item may belong to many outfits. Route the standalone item with an optional opaque snap context for included pieces. Add a small **Worn in** section to Coordex's public item page that resolves that context server-side, checking both references and membership again. Ignore invalid context and show the normal item. The existing general usage service on the handle-scoped page alone cannot guarantee this exact match.
5. **Withdrawal.** Recheck on every public fetch and click. Refresh open pages on focus and back/forward restoration, with a short revalidation interval while visible. Remove stale labels, numbers and thumbnails on lost eligibility or failed revalidation. A revoked coord leaves eligible item links intact. A revoked piece removes only its row and pins, plus a coord that would expose it. Revoke at the source and invalidate association generations transactionally. Changing a share to unlisted removes discovery, but previously copied token URLs may still resolve in Coordex. True access withdrawal requires unpublishing there. Explain this distinction to owners.
6. **Database boundary.** Use narrow invoker wrappers with exact grants. Any private elevated resolver must use a fixed empty search path, schema-qualified objects, explicit session checks for writes, no dynamic SQL and a restricted owner. Check grants against direct RPC calls, since hiding UI alone does not enforce policy. Public and owner projections must be separate.

## Publishing and rendering

- Resolve the approved picker handles again inside the author transaction. Lock relevant sources in deterministic order or validate their generations atomically. Enforce valid labels, unique items, valid image associations and any coord reference. Reject stale choices with a private review message.
- Extend the P1 transaction without breaking old RPC signatures. Include credits, order, pins and selected version in the replay digest. Map temporary photo handles to the inserted image IDs. Post, ordered images, initial declared vote and credits commit together. Storage uploads precede this transaction and still need existing retry and orphan cleanup behavior.
- On edits compare the expected revision, then replace all affected associations in one operation. Deleting a label does not change its source item. An edit that intentionally leaves a public coord intact must preview the complete destination again.
- Render a loaded gallery even if credits fail. The optional component should fail closed independently, with a private retry for the owner. Use one batched query per detail page, no per-tile wardrobe calls. Keep compact feed and archive paths unchanged.
- Use normalized coordinates relative to the oriented, uncropped image. For a contained image, scale by the smaller of frame width / natural width and frame height / natural height, then add the centered letterbox offsets. Recompute on resize and photo change. If 44 px hit targets collide, reposition the label with a leader line or fall back to the ordered list. Pin numbers and rows must agree after filtering, reorder and withdrawal.

## Staged acceptance gates

1. **Source contract.** On disposable fixtures test two owners with different handles, another signed-in member, a revoked member and a guest. Prove the active public item and public coord routes load anonymously. Test unlisted, private, disabled closet, missing media, drafts, deletion and an inactive share.
2. **Association and publish.** Test forged ownership, crossed post and image IDs, same item in several coords, extra non-member accessory, stale generation, repeated request, simultaneous edits, rollback and legacy posting. Confirm direct client access to private tables is denied.
3. **End to end.** Publish a two-photo snap, reorder photos, reload and follow every pin and row. Confirm the exact coord from the snap and from an included piece. Revoke an item while the page is open. Test changed snapshots, recycled share IDs, expired sessions, cached back navigation, blocked redirects and no automatic reappearance.
4. **Visual and accessibility.** Confirm that heading and coordinate name open one modal, all pins and text labels select the matching piece, and dismissal restores focus and scroll position without routing. Check 320–1440 px, dark and light surfaces, 200% zoom, long labels, touch, keyboard, screen reader, reduced motion and slow network. Verify no popularity, voting, archive, Circle, Spotlight, avatar or sign-in regressions.
5. **Release control.** Keep read and write switches off until paired staging tests pass. Deploy compatible contracts before enabling authoring. If necessary, disable the editor, public credit projection and redirects while keeping ordinary posts intact. No historical SQL replay, automatic sharing or production rollout is part of this design.
