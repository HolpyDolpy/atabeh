# Atabeh V25 — sale, low stock, icons and motion

This is a separate version built on the V24 visual redesign.

## What changed

- A dedicated `/sale` page and homepage sale section. The navigation and footer link to the sale page; the shop filter also includes offers.
- The `SALE!` badge appears only when a product has a previous per-square-meter price greater than its current base price. The product card shows the previous and current rates. The product page shows the old and current final totals for the selected size only when the old rounded total is higher.
- The product admin form now exposes the previous-price field on edit as well as create. Leave it blank to remove the sale. On edit, existing variants that used the old base rate are updated to the new base rate in the same database transaction. Custom variant rates are preserved and should be reviewed in the advanced editor.
- Selected sizes with exactly 1 or 2 pieces left show an exact low-stock message. A listing card shows a general low-stock badge only when every available size is down to 1 or 2. No badge appears for stock of 0 or 3 and above.
- The quantity stepper uses the selected size's stock as its cap, in addition to the server's existing stock check at checkout.
- A bag icon, tag icon, clearer shopping action and subtle state animations were added. Motion follows `prefers-reduced-motion`.
- A clean Arial/Tahoma sans-serif stack is used consistently across text and controls, guided by the supplied screenshots.

The Prisma schema is unchanged. The checkout continues to use server-authoritative variant rates and stock.

## Admin offer workflow

Open Admin > Products > Edit product. Enter the current price per m² and a higher previous price per m², then save. The product will appear in `/sale` with the `SALE!` badge. For sizes with customized variant rates, review their per-m² rates under the advanced size editor. Remove the previous price to remove the offer.

## Verification and limitations

The isolated sample preview completed a Next.js production build. Home, sale, filtered shop and product pages passed 16 route/viewport checks at 1440, 768, 390 and 320 px with no horizontal overflow, broken images or page errors. Product-size low-stock text, old size total, quantity cap and cart feedback passed. Sale/stock boundary checks and metric-price rounding passed.

The full application compiled, but this workspace does not have the real PostgreSQL connection for production prerendering or a live admin transaction check. The preview uses fictional sample prices and stock, with checkout/accounts/admin inactive. No live site or database was changed.
