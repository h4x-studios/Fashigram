# Coordex integration

The Next.js app runs from `web/`. The production login flow starts on `https://fashigram.com/auth/login` and uses the fixed Coordex origin `https://co-or.de/x`. It requires the server-side environment variable `FASHIGRAM_PUBLISHABLE_KEY` for the configured shared Supabase project. Do not supply a service-role key. Existing legacy Supabase configuration does not authorize shared app requests.

The legacy Vercel host remains supported during migration. Sign-in returns to the host that initiated the login; the allowlist contains only the custom domain and legacy host. The browser keeps a host-only HTTP-only session cookie. AuthContext resolves the current Fashigram member from `/api/session`. The Supabase query builder uses a same-origin adapter. Only allowlisted tables are forwarded to the new Fashigram tables. SQL policies check the opaque session against a live source session. Account IDs, email addresses, wardrobe contents and private looks from Coordex are never returned by the public avatar endpoints.

Profiles present the active fitting above the chronological archive. The owner sees the private appearance and a link to the existing editor. Public sharing starts hidden. The direct viewer permits portrait or full body. Appearing on the profile requires a second opt-in. The shared schema migration lives with the Coordex application. Keep the old Fashigram schema files as historical references.

For testing, use an isolated login environment or a dedicated test account. The production origin checks intentionally reject authorizations from arbitrary preview hosts. Confirm setup, /profile/you, private saves, refresh, guest visibility, revocation and logout on both wide and narrow screens.
