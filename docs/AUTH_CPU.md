# Authentication CPU report

Measured 17 November 2026 with Node.js Web Crypto on the development host. Production must be re-benchmarked in Cloudflare Workers Observability because billed Worker CPU is not identical to local wall time.

## Decision

Passwords use PBKDF2-HMAC-SHA256 with a random 16-byte salt, a 32-byte derived key and this stored format:

`pbkdf2$600000$salt-base64url$hash-base64url`

The selected work factor is **600,000 iterations**. This follows the current OWASP recommendation for PBKDF2-HMAC-SHA256. The comparison loop processes every derived byte and does not exit early.

## Measurements

| Iterations | Five local samples | Median |
| ---: | --- | ---: |
| 10,000 | 3.141–4.157 ms | 3.179 ms |
| 20,000 | 6.181–6.885 ms | 6.362 ms |
| 30,000 | 8.983–9.352 ms | 9.199 ms |
| 40,000 | 11.991–12.359 ms | 12.301 ms |
| 100,000 | 30.061–30.693 ms | 30.597 ms |
| **600,000** | **180.341–185.831 ms** | **181.962 ms** |

No currently defensible PBKDF2-SHA256 setting fits within the Workers Free 10 ms CPU allowance on this host. The application therefore does **not** reduce the work factor to 30,000 just to fit the free tier. Authentication should run on the **$5 Workers Paid plan** (and be confirmed under production load) before this PBKDF2 path is deployed.

Run `npm run auth:benchmark` on the deployment-class runtime to repeat the selected-setting benchmark.

## Migration and enumeration controls

- New registrations and password resets write PBKDF2 hashes.
- Login accepts both PBKDF2 and legacy bcrypt. A successful bcrypt login immediately writes a new PBKDF2 hash; bcrypt is dynamically imported only for that legacy path.
- `npm run auth:count-bcrypt` reports the number of legacy hashes using `DATABASE_URL` without printing user data.
- Login and registration rate-limit both IP and normalized-email hashes. Password reset rate-limits IP and the account email once the one-time token is resolved.
- Missing users verify against a fixed dummy PBKDF2 record. Login, unverified-account and wrong-role failures share the same Arabic error.
- Registration returns the same success shape for an existing address and a newly created account.

## Assumptions

- Customer registration remains email-free: newly registered customers are marked verified because the current storefront intentionally has no customer-verification email flow.
- The reset endpoint supports already-issued one-time reset tokens; the currently disabled email-request endpoint remains unchanged.
- Rate-limit rows continue using the existing `RateLimit` model; no schema change is required in this phase.
