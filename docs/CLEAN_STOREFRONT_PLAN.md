# Atabeh clean storefront rebuild

This document is the working map for the clean storefront branch. The production baseline is `migration/cloudflare-supabase` at `01b1997`; implementation work lives on `codex/clean-storefront` until it is reviewed.

```mermaid
flowchart TD
    A[Freeze the correct production baseline] --> B[Audit live site and reference patterns]
    B --> C[Remove customer authentication and email flows]
    C --> D[Create hidden admin-only login URL]
    D --> E[Repair checkout and inventory rules]
    E --> F[Simplify header, footer, home and shop navigation]
    F --> G[Reduce homepage database and browser work]
    G --> H[Verify admin image and video upload policy]
    H --> I[Automated tests: unit, build and Cloudflare]
    I --> J[Responsive browser review]
    J --> K[Deploy preview]
    K --> L[Production release and branch cleanup]

    B --> R[Reference: full-bleed hero, direct categories, product rails, story media, trust strip]
    R --> F
```

## Guardrails

- Preserve the Cloudflare Worker, Hyperdrive/Supabase, R2 media, secure session cookies, server-side pricing and private-page cache boundaries.
- Use manasra-carpet.com only for broad interaction and merchandising patterns. Do not copy its source code, text, images, branding or exact composition.
- Keep checkout available to guests. Only administrators may sign in.
- Do not delete customer records or email-related database columns during this cleanup; disable the public flows first so rollback is safe.
- Never deploy directly from an old migration, audit or experiment branch.

## Work checklist

- [x] Identify the deployed branch and verify live Supabase health.
- [x] Run the existing suite (59 tests), Next.js build and OpenNext Cloudflare build.
- [x] Audit the reference storefront's navigation and merchandising structure.
- [x] Disable registration, customer login, account and email verification/reset entry points.
- [x] Add a noindex admin login at `/admin-access` and remove all public links to it.
- [x] Prevent duplicate checkout lines from overselling a variant.
- [x] Restore stock correctly when orders are cancelled, refunded or deleted.
- [x] Replace the crowded header/footer/homepage with the clean storefront composition.
- [x] Remove the header session request and unnecessary homepage catalog queries.
- [x] Add deterministic image/video upload-policy tests and inspect bundled media.
- [x] Add lint configuration and run the full quality suite.
- [x] Test desktop public flow, admin access, and hero media controls; mobile CSS is covered by breakpoint rules but needs a real narrow viewport pass before release.
- [ ] Prepare a preview deployment; production deployment requires explicit review.
- [ ] Make the production lineage canonical and archive obsolete branches.

## Definition of done

The branch is ready for preview when guest browsing, product selection, cart, checkout, admin login, admin catalog editing and image/video uploads all pass; no customer authentication/email entry point is exposed; the full test/build suite passes; and desktop/mobile navigation has no overflow or dead links.

## Verification notes

- Local homepage and `/admin-access` were visually inspected in the in-app browser. `/admin` redirected to `/admin-access` while anonymous; `/login` redirected to `/`.
- Server-rendered route checks confirmed `/admin-access` is `noindex, nofollow, nocache`, while `/admin` and `/login` emit their expected redirect markers.
- The bundled hero MP4 is 605,082 bytes and the mobile MP4 is 317,040 bytes. Both have an MP4 `ftyp` container header; the browser loaded the desktop hero to `readyState: 4`, and pause/resume controls were verified.
- Bundled WebP hero/product assets were opened and inspected. Without production R2 credentials, an authenticated admin upload to Cloudflare R2 was not performed; policy, client compression, preview, and browser playback paths were verified instead.
- Mobile breakpoint rules were updated and should receive one final narrow-viewport browser pass before preview deployment.
