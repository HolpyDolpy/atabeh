# Atabeh V26 — policies and empty cart

This separate version builds on V25. It adds original empty-cart art, separate `/returns` and `/shipping` pages, a fuller `/privacy` page, and links in the footer.

The storefront now uses gently rounded cards, search, filters, buttons, image frames and menus. Hover states add a small lift, warm outline and soft shadow; keyboard focus stays visible. Motion is disabled for reduced-motion preferences.

The homepage now has a full-width, muted video hero with smaller, heavier text over the footage. The video and poster still come from homepage settings. Categories, offers, best sellers, new products, and the two campaign cards use swipeable rows. Mouse dragging and accessible previous/next buttons move the rows; reduced-motion preferences keep jumps immediate.

The exchange text is a review draft. Set Atabeh's real report/exchange periods, transport charges, and custom-cut exclusions before publishing. The privacy page describes the current app flows; confirm contact details and local requirements. Shipping currently uses the API's 25 ₪ fee below 500 ₪ and 0 ₪ from 500 ₪, but service areas and timing need confirmation. Update the page and checkout logic together if pricing changes.

The Windows sample preview runs with `START-PREVIEW.cmd` from its separate ZIP. It has fictional products and a local cart; checkout, accounts, and admin are inactive. The full app requires its own database and environment values as explained in README.md.

The sample preview production build and 12 route/viewport browser checks at 1440, 390, and 320 px passed. The full app compiled, but database-dependent prerendering could not complete in this workspace without PostgreSQL.
