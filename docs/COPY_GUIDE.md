# Copy and language guide

Arabic is the default customer language and keeps the store’s warm, direct Nablus voice. English is available under `/en` and `/en/shop`; it is a clear fallback for visitors who choose English, not an automatic redirect.

- Arabic: short, natural sentences; say “السجاد” for rugs/carpets and “المقاس” for size.
- English: plain commerce language; avoid literal Arabic translations and inflated claims.
- Prices keep tabular numerals and the store currency (`₪`).
- Product and category names remain the merchant’s existing Arabic data until an additive catalog translation field can be introduced without changing admin workflows or existing data.
- Every dictionary key must exist in both `messages/ar.json` and `messages/en.json`; `tests/i18n.test.mjs` enforces this.
