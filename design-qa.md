# Atabeh / Manasra-style preview QA

Final result: passed

## Reference

- Source homepage: https://manasra-carpet.com/
- Source catalog: https://manasra-carpet.com/shop/
- Source product flow: https://manasra-carpet.com/product/kashmir/
- Captured in the Codex browser during this task at desktop viewport.

## Implementation checked

- Local preview: `http://localhost:3101`
- Hosted private preview: `https://atabeh-manasra-preview-20261116.twiggymacaw2.chatgpt.site`
- Hosted deployment: Sites version 5, commit `82b345f95bd67405a324788d31fea79ebbc5c84f`
- The hosted URL was reached successfully and correctly showed the ChatGPT sign-in gate for this private preview.

## Visual checks

- Homepage hero preserves Atabeh imagery and video while adding the transparent campaign header, dense navigation, category rail, product rail, and editorial promo block.
- Catalog uses the reference pattern of a clear title, filters, product grid, sale pricing, wishlist controls, and cart actions, with Atabeh inventory/media.
- Product detail keeps gallery, size/variant selection, quantity, price, related products, texture zoom, cart, favorites behavior, and the new guided room studio: upload a room photo or select a preset, then move, rotate, zoom, reset, save/share, change room, change size, and order.
- Mobile-specific screenshot capture was not available through the direct browser surface; responsive rules were checked in code and desktop flows were exercised.

## Functional checks

- `/wishlist` renders and persists favorites through local storage.
- `/shop` renders the embedded Atabeh inventory fallback when no local `DATABASE_URL` is configured.
- `/product/preview-inv-001` renders product detail and related products without a database.
- Local image paths avoid broken Cloudflare transforms during local preview; deployed transforms remain available when `APP_URL` is configured.
- `npm run build` passed.
- `node --test tests/*.test.mjs` passed: 60 tests, 0 failures.
- No production deployment was performed.

## Known limitation

The hosted preview is private and requires the account's ChatGPT sign-in. This is intentional for review before any production release.
