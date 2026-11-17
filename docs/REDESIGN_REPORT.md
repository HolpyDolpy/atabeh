GATE: PASS WITH FOLLOW-UP — The storefront redesign was reviewed locally at desktop and mobile widths and verified in the private hosted preview after publishing the generated OpenNext artifact. Browser screenshots were inspected live; the current browser surface does not expose screenshot bytes as files, so PNG snapshots are not checked into the repository.

# Atabeh storefront redesign report

## Scope

This pass focused on the public storefront experience while preserving the existing authentication, checkout, product data, R2 media, Wrangler/OpenNext deployment path, and admin workflows.

## Shipped

- Warm premium Arabic-first visual system: cream canvas, burgundy brand color, oak/gold accents, restrained borders, soft corners, and quiet motion.
- Cleaner announcement bar and header with visible categories, search, account, wishlist, cart, and a direct mobile-friendly navigation path.
- Hero and homepage rails redesigned around room imagery, product discovery, category choices, trust points, branches, and a room-preview entry point.
- Product cards now use clearer price language (`من ... ₪`) and a concise “price finalized by size” note.
- Cart opens as a left-side viewport drawer on desktop and a full-width drawer on mobile, with thumbnails, quantity controls, totals, checkout, full cart, and WhatsApp actions.
- Product configurator preserves the chosen product image in the cart.
- Built-in promotional hero media is replaced by a quieter room fallback; custom admin-uploaded video remains supported.
- Default storefront video is not loaded when no custom video is configured, reducing unnecessary work on the homepage.

## Preserved behavior

- Admin entry remains hidden from public navigation and is accessible through `/admin-access`.
- Existing auth, checkout, R2 media, admin routes, database fallbacks, and Wrangler/OpenNext configuration remain in place.
- Existing room-studio/product visualization paths were not removed.
- Branch pages and sitemap-facing routes remain available.

## Verification

- `node --test tests/*.test.mjs`: 65 passing.
- `npm run build`: passing.
- `npx opennextjs-cloudflare build --dangerouslyUseUnsupportedNextVersion`: passing.
- Local responsive checks completed at 390×844 and 1440×900.
- Cart drawer checked at desktop and mobile sizes, including item thumbnail, quantity changes, totals, checkout, full cart, and WhatsApp actions.
- Product page and direct `/admin-access` route checked locally.
- Private hosted preview republished from the OpenNext output and checked for the redesigned public header/hero and direct admin route.
- The hosted source-build path is retained as the canonical preview fallback for this OpenNext project; the legacy checked-in `dist/` artifact is not used for the storefront preview.

## Non-blocking follow-up

The build continues to report pre-existing warnings from legacy CSS autoprefixing and existing `<img>` usage. Local builds also use the existing database fallback when `DATABASE_URL` is not configured. A production-environment Lighthouse run should be done after the real database/media credentials are present.

## Working branch

`codex/cart-drawer-admin-url-only`
