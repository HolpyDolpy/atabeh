# Security audit and hardening report

Date: 2026-11-27  
Scope: this repository, `https://staging.atabeh.ps`, and passive GET checks against `https://atabeh.ps` only. No production writes, brute force, load testing, customer data, or destructive testing were used.

## Executive summary

The audit found and fixed public health-probe disclosure, missing CSRF/origin enforcement on two admin media mutations, a fail-open missing-origin policy shared by state-changing routes, IP-only login throttling, unsafe default admin seed credentials, and missing security headers on Worker fast paths. The supported Next/OpenNext/Wrangler toolchain was updated. No database schema or migration was changed, and checkout pricing/authentication semantics were not redesigned.

One high-severity dependency chain remains intentionally deferred: Prisma 6 pulls vulnerable `@prisma/config`, `deepmerge-ts`, and `effect`; npm's available remediation is Prisma 7.10.1, a major upgrade that needs its own compatibility/migration review. The application runtime dependencies have no remaining production audit findings after the safe toolchain update; the remaining Prisma finding is also present in the dev audit because `prisma` is a direct development dependency.

## Tools and coverage

Used:

- ESLint 9 with the Next 16 Core Web Vitals config.
- `npm audit --omit=dev` and full `npm audit`.
- Repository `git grep`/`rg` review for secrets, auth, admin routes, mutations, uploads, redirects, headers, cache paths, and unsafe workflow patterns.
- Real-browser staging inspection with the browser automation tool, including accessibility-tree inspection and browser warning/error logs.
- Read-only HTTP checks for public pages, API validation, anonymous admin access, robots, sitemap, media, private files, and health endpoints.
- Repository Node tests: `node --test tests/*.test.mjs`.

Unavailable in this environment: `semgrep`, `gitleaks`, `trufflehog`, OWASP ZAP, Docker, and the attempted Secretlint package (`@secretlint/secretlint` was not available from the configured npm registry). Their absence is recorded rather than hidden.

## Findings and fixes

| ID | Severity | Location | Evidence / impact | Fix | Verification |
|---|---|---|---|---|---|
| SEC-001 | Medium | `app/api/health/database/route.js`, `app/api/health/hyperdrive*.js` | Anonymous health responses disclosed provider names, backend state, ORM readiness, and catalog/order readability. This gives an external caller deployment and data-shape information. | Health probes now return only `{ok:true}` or `{ok:false}`, use `no-store`, and run a minimal `SELECT 1`. Server logs retain an internal error code without returning it. | `tests/security.test.mjs`; staging GET checks after deployment. Commit `7c351c5`. |
| SEC-002 | High | `lib/security.js`; all state-changing routes using it | Missing `Origin` was accepted. A no-origin `POST /api/auth/logout` on the pre-fix staging build returned a redirect instead of being rejected, allowing a browser-compatible CSRF edge case. | Require same-origin `Origin` or same-origin `Referer`; compare against the request origin; reject missing, malformed, and cross-origin candidates. Cloudflare's `cf-connecting-ip` is preferred for rate-limit identity. | Static regression test; anonymous POST validation after deployment. Commit `9f1d624`. |
| SEC-003 | High | `app/api/admin/media/migrate/route.js`, `app/api/admin/upload/r2/route.js` | These two admin mutations required admin authentication but skipped the shared origin guard. A compromised admin session could be targeted by cross-site form requests. | Added the same-origin guard before `requireAdmin()` to both routes. | Static regression test; unauthenticated staging POST returns 403/401 without executing a mutation. Commit `9f1d624`. |
| SEC-004 | Medium | `app/api/auth/login/route.js` | Login throttling was keyed only by source IP. A distributed attacker could rotate IPs against one account. | Added a normalized-email hash bucket in addition to the IP bucket, with the same generic Arabic response. No account-existence response was introduced. | Lint/build/tests; do not brute force real accounts. Commit `9f1d624`. |
| SEC-005 | High | `prisma/seed.js` | The seed script had documented default credentials and overwrote an existing admin password on every seed. | Require explicit `ADMIN_EMAIL` and a unique 16+ character `ADMIN_PASSWORD`; existing users are promoted/verified without changing their password; only new users receive a hash. | Static regression test; build. Commit `3279722`. |
| SEC-006 | Medium | `next.config.mjs`, `cloudflare-worker.mjs` | CSP allowed `unsafe-eval`; Worker redirects, fast paths, and rendered responses did not all receive the security header set. | Removed `unsafe-eval`; added HSTS and applied the security header wrapper to all Worker response paths. | Static regression test; post-deploy header checks. Commit `3279722`. |
| SEC-007 | Medium | `package.json`, `package-lock.json` | Next/PostCSS/OpenNext and Wrangler transitive advisories were stale. | Updated Next to 16.4.6, `eslint-config-next` to 16.4.6, OpenNext to 1.20.19, and Wrangler to 4.168.0. | `npm audit` after update; build. Commit `857ed82`. |
| SEC-008 | High, deferred | Prisma 6 toolchain dependency chain | `npm audit --omit=dev` reports 4 high findings through `@prisma/config`, `deepmerge-ts`, `effect`, and `prisma`. npm offers Prisma 7.10.1 as a major-version fix. | Not force-upgraded: Prisma 7 may require config/client/schema and adapter changes; no DB schema change was authorized in this audit. Plan a separate Prisma 7 compatibility/migration task. | `npm audit --omit=dev --json` on 2026-11-27; no safe non-major fix available. |
| SEC-009 | Low | `.gitignore` | Ignore rules did not broadly cover `.env*` files. | Ignore `.env*` while explicitly retaining the tracked `.env.example`; keep `.dev.vars*` protection. | Manual repository secret scan and diff. Commit `3279722`. |

## Dynamic checks

Before the fix, anonymous staging checks confirmed:

- `/api/health/database` and its backend query disclosed provider information.
- `/api/health/hyperdrive` and `/api/health/hyperdrive-orm` disclosed backend/ORM/catalog/order state.
- Anonymous admin API access returned 401; `/admin` redirected to `/login`.
- `/.env`, `/.env.local`, and `/.git/config` returned 404.
- Robots and sitemap were reachable and did not expose private admin/customer paths.
- Empty login/register/checkout payloads returned validation errors rather than executing work.
- Home browser inspection showed no console errors or warnings in the tested session.

The final deployed staging build was verified at version `f4efa991-54a9-4d54-a33c-e821dfb0b70f`, timestamp `2026-11-26T23:57:32.326637Z`: the redacted health payloads, HSTS, CSP without `unsafe-eval`, private-file 404s, anonymous admin 401/307 protections, public route status, cache checks, and asset checks all passed. The smoke script is read-only and waits for `/api/health/version` before checking the route set. `/login` and `/register` intentionally redirect to `/` while the URL-only admin entry remains `/admin-access`.

## Secrets and sensitive data

No live secret value was found in tracked files or the manual pattern scan. No secret is reproduced here. If any of the following were ever pasted into chat, browser forms, logs, or a public repository, rotate the value in the relevant provider: `DATABASE_URL`, `ADMIN_PASSWORD`, `PAYMENT_SECRET_KEY`, `PAYMENT_WEBHOOK_SECRET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_API_TOKEN`, and any deployment-specific `CF_API_TOKEN`. Review Cloudflare and payment-provider audit logs after rotation.

## Not verified or intentionally excluded

- OWASP ZAP baseline, Semgrep, Gitleaks, and TruffleHog could not run because the tools were unavailable.
- No brute-force test was run against a real account; rate-limit behavior was reviewed statically and through empty/invalid validation only.
- No real checkout, payment, webhook, customer record, admin mutation, upload, or database write was performed.
- No production mutation or deployment was performed. Production received only passive GET checks.
- Cloudflare dashboard WAF/rate-limit rules, R2 bucket policy, payment-provider webhook configuration, and account-level MFA cannot be proved from this repository.

## Cloudflare dashboard actions

Configure these as dashboard rules without changing Worker code: rate-limit `/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`, `/api/auth/reset-password`, and `/api/checkout`; protect `/admin` and staging with Access or an equivalent policy; restrict R2 write credentials to the deployment service; verify webhook signatures and allowlisted payment-provider origins; enable account MFA and review API tokens. Keep staging credentials and database URLs separate from production.

## Prioritized follow-up

1. Schedule a Prisma 7.10.1 compatibility branch, run its official upgrade checks, and validate the generated client and adapter without changing the production schema until approved.
2. Install and run Semgrep plus a secret scanner in CI, then add an OWASP ZAP baseline job against staging with a safe request budget.
3. Add Cloudflare WAF/rate-limit and Access controls listed above, then verify them from the dashboard and record rule IDs.
4. Add a monthly security routine: dependency audit, secret scan, public-file probe, anonymous admin/API probe, security-header check, staging smoke, and review of Cloudflare/payment logs.

## Verification commands

```text
npm run lint
npm run build
node --test tests/*.test.mjs
npm audit --omit=dev
```

All application lint, build, repository tests, and the live staging smoke suite passed. The non-zero `npm audit --omit=dev` result is the deferred Prisma major-upgrade finding documented above.

## Commit and deployment record

- `7c351c5` — minimize health-probe disclosures.
- `9f1d624` — require same-origin mutations and add email rate limits.
- `3279722` — harden seed credentials and response headers.
- `857ed82` — update supported Next/OpenNext/Wrangler tooling.
- `db8cc9f` — add audit regression coverage and this report.
- `efeae46` — align and verify the staging smoke redirect checks.
- Cloudflare staging version verified: `f4efa991-54a9-4d54-a33c-e821dfb0b70f` (application artifact from `d93502c`; the follow-up report commit is documentation-only).
