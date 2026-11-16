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
- Hosted deployment: private Sites version 7, commit `480d91c424c11f73da303bf4d9ea9d1da39ed9cb`
- The hosted URL was reached successfully and correctly showed the ChatGPT sign-in gate for this private preview.

## Visual checks

- Homepage hero preserves Atabeh imagery and video while adding the transparent campaign header, dense navigation, category rail, product rail, and editorial promo block.
- Catalog uses the reference pattern of a clear title, filters, product grid, sale pricing, wishlist controls, and cart actions, with Atabeh inventory/media.
- Product detail keeps gallery, size/variant selection, quantity, price, related products, texture zoom, cart, favorites behavior, and the new guided room studio: upload a room photo or select a preset, then place the transparent rug on a perspective floor plane, move, rotate, zoom, reset, save/share, change room, change size, and order.
- New products automatically request server-side PhotoRoom background removal during admin create, edit, and catalog import, store the transparent result in product media, and keep a safe fallback if the service is unavailable.
- Mobile-specific screenshot capture was not available through the direct browser surface; responsive rules were checked in code and desktop flows were exercised.

## Functional checks

- `/wishlist` renders and persists favorites through local storage.
- `/shop` renders the embedded Atabeh inventory fallback when no local `DATABASE_URL` is configured.
- `/product/preview-inv-001` renders product detail and related products without a database.
- Local image paths avoid broken Cloudflare transforms during local preview; deployed transforms remain available when `APP_URL` is configured.
- `npm run build` passed.
- `node --test tests/*.test.mjs` passed: 63 tests, 0 failures.
- Browser QA passed for the 3D preview: transparent room overlay, drag, toolbar rotation, zoom, reset controls, and saved preview image.
- Room preview calibration was tested with a 3 × 3 m floor and size switching; the visible rug scale and measurement labels changed with the selected dimensions.
- The PhotoRoom endpoint returned a successful transparent WebP in the server-side verification; the hosted private preview deployed with zero recent Worker errors.
- No `atabeh.ps` production deployment was performed; this version remains private for review.

## Known limitation

The hosted preview is private and requires the account's ChatGPT sign-in. This is intentional for review before any production release.
