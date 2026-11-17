# Atabeh storefront redesign plan

Kind: local rug showroom with an online catalog and WhatsApp-assisted ordering.

The redesign keeps the existing Arabic-first RTL storefront, server-authoritative
checkout, media routes, catalog data, room preview, and admin boundaries. The
visual direction is a quiet showroom: cream paper, deep burgundy, warm oak,
large rug photography, restrained borders, and one clear action per section.

## Design decisions

- Palette: `#FBF8EF` paper, `#FFFFFF` surface, `#2B1B17` ink,
  `#8E1B14` Atabeh red, `#D4AF4F` gold accent, and `#E8DFC1` lines.
- Type: retain the system Arabic stack for deterministic builds; use generous
  Arabic line-height and tabular numerals rather than adding a runtime font
  download to the Cloudflare worker.
- Layout: equal container edges, image-led hero, horizontally scrollable
  discovery rails, practical filter controls, and a left cart drawer that stays
  available without taking customers away from the catalog.
- Voice: simple verbs and specific shopping language. Prices say `من X ₪` on
  cards and per-square-metre details stay inside the size picker.

## Phases

1. Establish tokens/base/components/pages styles while keeping the legacy CSS
   available for protected admin pages.
2. Simplify header, category discovery, footer, and cart drawer chrome.
3. Recompose the home page around shop-by-type, size, room, trust, room preview,
   and branches below the product rails.
4. Refine catalog cards, filters, sort affordances, and honest sale/stock states.
5. Refine product detail hierarchy, size selection, WhatsApp action, and mobile
   purchase bar without changing pricing or inventory logic.
6. Align cart drawer and checkout presentation while preserving checkout APIs.
7. Bring contact, guides, shipping, returns, privacy, and branch pages into the
   same content rhythm.
8. Run tests, build, Cloudflare packaging, responsive browser review, and the
   design finish gate. Publish the exact pushed branch to the private preview.

## Files and boundaries

- New design system: `app/styles/tokens.css`, `base.css`, `components.css`,
  `pages.css`.
- Storefront surfaces: `app/page.js`, `app/shop/page.js`, `components/Header.js`,
  `Footer.js`, `ProductCard.js`, `CarouselRail.js`, `CartDrawer.js`, and the
  related storefront components.
- Protected files intentionally unchanged: `app/admin/**`, `app/api/admin/**`,
  auth, checkout/server pricing, Prisma schema/migrations, R2 routes,
  `wrangler.jsonc`, cron, and existing tests.

## Risks and mitigations

- The existing CSS stack is shared with admin and route-specific components, so
  the first pass layers a scoped system instead of deleting styles blindly.
- No database connection is available during static generation; fallback catalog
  data and browser checks cover rendering, while live pricing and inventory stay
  server-authoritative.
- The private preview requires account sign-in, so public Google crawling is
  evaluated from source SEO metadata and local route output, not the preview
  gate.
- The browser surface can display screenshots but cannot write screenshot bytes
  to the workspace. Captures are visually inspected in-browser; this limitation
  is recorded in the final report.
