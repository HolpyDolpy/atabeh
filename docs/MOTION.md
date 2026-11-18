# Motion budget

The storefront uses Motion only in client islands. `LazyMotion` loads `domAnimation`, while the server-rendered page, CSS hover states, and the lazy 3D scene remain unchanged.

- Product cards: one-time reveal when a card enters the viewport.
- Homepage editorial block: one-time reveal when the block enters the viewport.
- Product prices: a short count-up on first render, with the final value still rendered from the server-provided price.
- Reduced motion: `prefers-reduced-motion` disables movement and shows final values immediately.

Skipped for now: Lenis and a separate cart drawer animation. The current cart is a route, and adding a scroll-jacking layer or rewriting cart behavior would add risk without improving the requested edit.

Measured from the production build on 2026-11-18: the Motion client chunk is 115,898 bytes raw / 38,914 bytes gzip. The homepage route is 155 KB First Load JS (baseline 115 KB); product is 172 KB (baseline 133 KB). This is just under the 40 KB gzip target, so the count-up stays intentionally small and Lenis remains skipped.
