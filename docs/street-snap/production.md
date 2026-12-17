# P2.4 production release

Deployed December 16, 2026, Pacific time. The [public demo](https://fashigram.vercel.app/post/8d9bb07f-59b7-47f8-ab8b-c8533c925115) belongs to [@fashigram_demo](https://fashigram.vercel.app/profile/fashigram_demo). The [Lucky Star coordinate](https://co-or.de/x/coord/QJdnAeCOaBsCvqVkg_tuSySO11dyyLWBIT2Yo8yCyM-RCjtqjhhn0t7cOrKTobez/) and all nine public items belong to that same demo account.

## Deployment record

| App | Git base | Vercel production | Previous production |
| --- | --- | --- | --- |
| Fashigram | 5e4b21e125643031a38f83146a3b2593b2cd4428 | dpl_EzHWxTYuTPoVQNt2VjDt2usveHCP | dpl_9Ho5gbELPWj8EyhvAn5mahVJ81Yn |
| Coordex | 0a58bb6bb068bf73c7ac0beb66817f04c57f061c | dpl_5VeRXqZaXTRmxk9jHXdqmi8bvk87 | dpl_3j7RvAo4RPZT4x7ezYLiqWH3y42X |

Both apps were built and promoted directly through their separate Vercel projects. The Git bases identify the parent commits of this release. The deployment IDs refer to the initial promotion, before GitHub synchronization.

Supabase recorded `20261217054940_fashigram_publishing_visual_refresh_and_street_snap_credits` as a single migration. It combines the SQL in `web/supabase/migrations` for P0, P1 and P2.4 in order, with one transaction and one schema reload. **Do not reapply the three scripts to production.** Reconcile the combined history before a CLI database push. Use the individual files for labs with the shared baseline.

Production builds enable credits through `VERCEL_ENV=production`. The lab flag stays off on Vercel. For an application rollback, verify current IDs and use the previous Vercel builds above. Keep the additive database migration and demo data in place. Rolling back the apps hides the credit UI and leaves the public demo and its Coordex share online.

## Checks

- Both production builds passed. Both live domains resolved to the promoted deployments.
- Supabase confirmed row security with no direct client reads on private tables, seven invoker functions and five active withdrawal triggers. No new security advisor findings appeared.
- The demo account completed shared browser sign-in, consent, owner selection and reader preview. The saved post has three described images, one initial declared vote, nine pieces and nine pins. The signed-out picker and editor both returned 403.
- Desktop and mobile Chrome passed the feed, profile, gallery, pin, dialog and item checks. All nine thumbnail and item routes worked. Each item linked back to Lucky Star. The demo account has no public avatar.
- Production tests left the published post intact. Withdrawal, cross-user denial, replay and rollback were tested locally. High-volume traffic and concurrent production edits were not simulated.
