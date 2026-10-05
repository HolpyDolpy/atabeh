# Atabeh V24 — storefront redesign

V23 retained the V22 page composition. V24 changes the composition itself.

## Visible changes

- A split homepage hero: a light editorial panel for the headline and shopping action, beside the existing admin-configurable video and poster.
- Burgundy utility and navigation bars, with a higher-contrast search header.
- Category tiles with photo panels and separate white labels.
- Product cards with a bordered surface, a stronger price hierarchy and a full-width action.
- A dark three-step section and a dark catalog heading.
- Responsive arrangements for desktop, tablet and phones.

The full application retains its Prisma schema, API routes, admin controls, authorization, order flow, and metric pricing logic. The admin-selected hero video/poster and promotional content still work. No production database or deployment was changed.

## Local testing

For a no-database visual check, use `Atabeh-V24-Local-Preview.zip` and double-click `START-PREVIEW.cmd` on Windows after extraction. The sample catalog is fictional; checkout, accounts and admin are inactive.

For the full application, extract this ZIP to a new folder. Place your working `.env.local` with a valid `DATABASE_URL` in that folder, run `npm install` and `npm run dev`. Do not run migrations or seed commands against an existing database merely to preview the UI.

## Verification

The isolated sample preview completed a Next.js production build. The homepage, shop and product page rendered at 1440, 768, 390 and 320 px without horizontal document overflow, broken images or uncaught page errors. The preview used sample catalog fixtures and did not verify real database access, checkout or admin actions.
