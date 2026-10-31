# Manar Al Atabeh Carpets — brand identity and search rollout

## Canonical identity (confirmed by owner)
- **Official English business name:** Manar Al Atabeh Carpets
- Arabic identity already used on the website: منار عتبة للسجاد والموكيت
- Official website / canonical domain: https://atabeh.ps/
- Main storefront reference: شارع يافا، نابلس، فلسطين
- Second location mentioned on existing site: شارع غرناطة، نابلس (verify independently before listing)
- Known official social links already published on the website: https://www.instagram.com/manar_atabeh_company/ and https://www.facebook.com/manaralatabeh/
- Keep product pages and existing URLs intact. Do not rename social handles without provider account confirmation.

## Website implemented in the branding branch
- Make the `lib/seo.js` business and website names exactly **Manar Al Atabeh Carpets**.
- Use consistent Next.js titles, social preview metadata, author/publisher data, website structured data, business structured data, manifest, visible branding, and email fallback sender display names.
- Align `/business-info`, `/about`, `/contact`, `/llms.txt`, and `/entitymap.json` with the same entity.
- Preserve only legitimate Arabic/short-brand aliases, not similarly named unrelated companies.
- Keep the permanent domain and canonical URLs at `atabeh.ps`; preview builds must not be indexed under preview domains.

## Outside the repository: account-level edits still required
These are NOT automatically changed by deploying code:
1. **Google Business Profile:** Edit the existing claimed profile (do not make a duplicate). Enter **Manar Al Atabeh Carpets** only if this matches actual permanent signage, business cards, and other real-world branding. Verify category, main Yafa Street pin, hours, contact number, website `https://atabeh.ps/`, photos, and primary storefront. Follow Google's business-name rules; do not stuff keywords or combine unrelated shops.
2. **Facebook Page:** Change the Page display name (not necessarily the @handle) and About details to **Manar Al Atabeh Carpets**. Keep the existing page and history.
3. **Instagram professional account:** Change the profile display name and bio to **Manar Al Atabeh Carpets**, while keeping the existing @username unless it is intentionally rebranded.
4. **TikTok / WhatsApp Business and other claimed profiles:** Align their display name and linked website after checking control of each account.
5. **Google Search Console:** Inspect `https://atabeh.ps/`, `/business-info`, `/about` and `/contact`, then request reindexing after deployment; continue monitoring branded and Arabic searches. Recrawl and site-name display are decided by Google and can take time.
6. **Bing Webmaster Tools:** Verify/submit the existing sitemap and request recrawl. Check official directory citations and local listings only when their identity is verified.
7. **Search/AI discovery:** Use the site content, business structured data and crawlable source pages as primary evidence. `llms.txt` and `entitymap.json` are supplemental reference files, not guaranteed indexing/ranking signals.

## Verification checklist
- Fetch the real HTML at `https://atabeh.ps/` and validate one `WebSite` site name and a matching `Store` organization node.
- Check canonical URLs, robots.txt, sitemap.xml, OG/Twitter cards, manifest, business-info page, branded text, and profile links.
- Validate Google structured data (Rich Results Test and Schema.org Validator), and compare production vs preview indexing behavior.
- Check mobile/desktop layout, header/footer, emails and product pages after deployment.
- Never claim that external profiles were renamed until their own dashboards confirm the change.

## Audit observations (2026-10-31)
- Connected Google Search Console for `sc-domain:atabeh.ps` reports the submitted sitemap at `https://atabeh.ps/sitemap.xml`: 82 submitted URLs, **68 warnings**, zero errors, last downloaded October 30. The connector does not reveal warning details, so investigate them in Search Console rather than claiming a cause.
- `robots.txt` previously blocked `/api/` including publicly served product image URLs. This branch explicitly permits public `/api/media/` while leaving the remainder of `/api/` private. Recheck image indexing after Google recrawls.
- The currently copied store settings use `socialInstagram=https://www.instagram.com/ameeratabeh/`, while the source code Contact page and organization structured data identify `https://www.instagram.com/manar_atabeh_company/`. **Confirm ownership and the official profile** before changing the storefront Instagram destination or company profile. The Facebook URL matches in both places.
- The Cloudflare production `EMAIL_FROM` secret, if configured, overrides the rebranded fallback sender in `lib/email.js`. Inspect and update its *display name* in Cloudflare before considering mail branding complete; keep the same verified sending domain/address.
- Google Business Profile display name must match the real-world business identity and may require provider verification. Do not create another listing.

## Ready-to-use profile wording (pending owner/admin access)
- **Google Business Profile name:** `Manar Al Atabeh Carpets` only if confirmed as the real-world name on storefront signage.
- **Google Business Profile description:** `Manar Al Atabeh Carpets (منار عتبة للسجاد والموكيت) متجر للسجاد والموكيت في نابلس، شارع يافا. نوفر مجموعة متنوعة من التصاميم والألوان والمقاسات المتاحة، ونساعد الزبائن في اختيار السجاد المناسب لبيوتهم. يمكن تصفح المنتجات والمقاسات عبر موقعنا الرسمي atabeh.ps.`
- **Facebook Page name:** `Manar Al Atabeh Carpets`
- **Facebook About:** `منار عتبة للسجاد والموكيت | Manar Al Atabeh Carpets. سجاد وموكيت في نابلس، شارع يافا. تصاميم ومقاسات متنوعة. الموقع الرسمي: https://atabeh.ps/`
- **Instagram display name:** `Manar Al Atabeh Carpets`
- **Instagram bio:** `منار عتبة للسجاد والموكيت\nCarpets & rugs | نابلس – شارع يافا\nتشكيلات ومقاسات متنوعة\natabeh.ps`
- **WhatsApp Business / TikTok:** `Manar Al Atabeh Carpets` with Arabic descriptor `منار عتبة للسجاد والموكيت`, website `https://atabeh.ps/` and only a verified phone/account.
- Do not alter usernames and handles without verifying actual account ownership and preserving redirects or links. A new English business name does not imply a new domain.
