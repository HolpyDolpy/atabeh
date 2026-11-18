# Mobile storefront reference

The mobile structure follows the information rhythm observed on [Manasra Carpet](https://manasra-carpet.com/): a compact top bar, a full-height navigation drawer, an immediate hero, category discovery, horizontal product rails, and contact/store information near the end of the journey. This is a structural reference only; Atabeh keeps its own products, copy, branding, colors, and business details.

## Implemented structure

- Mobile-only header with logo, search, wishlist, cart, and a 44px hamburger target.
- Full-height slide-in menu with language switcher, home/shop/sale links, expandable product categories, guides, contact, and the two Nablus branches.
- Menu closes on Escape, restores body scrolling, and keeps the desktop header markup unchanged above 680px.
- Existing full-screen hero video stays first; the existing category chip row and product rails remain the next discovery steps.
- Existing product cards flow into two columns on narrow screens, with the product page's gallery, selections, sticky buying controls, and WhatsApp action preserved.
- Existing cart page/drawer and floating WhatsApp action remain available from the mobile chrome.

## Verification targets

The layout is designed around 360px, 390px, and 430px widths. The mobile header actions and menu controls use at least 44px hit areas; the menu and category list scroll internally so the document does not gain horizontal overflow.

## Localized route coverage

The English catch-all route now preserves `/en/cart`, `/en/checkout`, `/en/guides`, and `/en/guides/:slug` in addition to the existing home, shop, and product routes. Language links remain plain anchors, preserve the query string, and do not redirect crawlers based on cookies.
