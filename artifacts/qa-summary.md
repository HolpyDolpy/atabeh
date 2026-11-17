# Storefront edit QA

## Lighthouse mobile

| Metric | Before | After |
| --- | ---: | ---: |
| Performance | 78 | 92 |
| Accessibility | 95 | 96 |
| Best practices | 100 | 100 |
| SEO | 92 | 100 |
| LCP | 6.0 s | 3.3 s |
| Total blocking time | 100 ms | 50 ms |
| CLS | 0 | 0 |

Both runs used the same local optimized Next.js production server and Lighthouse mobile defaults.

## Build budget

- Home first-load JavaScript: 117 KB (requested ceiling: 150 KB).
- Product page first-load JavaScript: 132 KB.
- Home data is cached for 300 seconds; the load-more endpoint returns at most 12 cards and sends shared-cache headers.

## Browser checks

- Home at 1440 × 900 and 390 × 844.
- Sale sorting, three discount ranges and top-deal ribbons.
- Product savings box using selected variant totals.
- Cart drawer total savings after adding a discounted variant.
- Lazy images after real scrolling, keyboard-accessible controls and no horizontal overflow.
