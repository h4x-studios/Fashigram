# Coordex integration

The Next.js app runs from `web/`. The production login flow starts on `https://fashigram.com/auth/login` and uses the fixed Coordex origin `https://co-or.de/x`. It requires the server-side environment variable `FASHIGRAM_PUBLISHABLE_KEY` for the configured shared Supabase project. Do not supply a service-role key. Existing legacy Supabase configuration does not authorize shared app requests.

The legacy Vercel host remains supported during migration. Sign-in returns to the host that initiated the login; the allowlist contains only the custom domain and legacy host. The browser keeps a host-only HTTP-only session cookie. AuthContext resolves the current Fashigram member from `/api/session`. The Supabase query builder uses a same-origin adapter. Only allowlisted tables are forwarded to the new Fashigram tables. SQL policies check the opaque session against a live source session. Account IDs, email addresses, wardrobe contents and private looks from Coordex are never returned by the public avatar endpoints.

The in-app sign-in controls post directly to `/auth/connect`. The shared service at `/x/auth/fashigram/` presents one Fashigram screen. A returning member confirms the shared account, or a signed-out member enters their shared credentials there. Only Coordex receives the password. Both paths approve the same challenge and return a one-time code to Fashigram. Deploy the Coordex sign-in changes before the Fashigram app.

The owner uses `/profile/you` for avatar and sharing controls. Named profile URLs use public avatar data even when viewed by the owner. Public sharing starts hidden. The direct viewer permits portrait or full body. Appearing on the profile requires a second opt-in. The shared schema migration lives with the Coordex application. Keep the old Fashigram schema files as historical references.

Before enabling circle deletion, apply `web/supabase/migrations/20261218230908_circle_owner_delete.sql` to the shared database. The policy checks the Fashigram session and circle owner. Existing foreign keys remove invitations, members and Spotlight entries while preserving the original posts.

For testing, use an isolated login environment or a dedicated test account. The production origin checks intentionally reject authorizations from arbitrary preview hosts. Confirm setup, /profile/you, private saves, refresh, guest visibility, revocation and logout on both wide and narrow screens.
