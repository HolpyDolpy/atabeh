# Archived: Atabeh Password Reset — Deployment notes

> This historical document is retained for reference only. Customer email login and password-reset flows are disabled in the clean storefront. Do not configure Resend or deploy this flow without explicitly changing the admin-only access model.

This patch is based on the user-provided `atabeh-main.zip` snapshot (dated 2026-10-17).
It is **not** a change to your live Cloudflare Worker or current GitHub branch.
Reconcile any subsequent commits before deployment.

## What changed

- `/login` links to `/forgot-password`.
- `/api/auth/forgot-password` emails a one-time 30-minute link through **Resend**.
- `/reset-password?token=...` sets a new password.
- Successful reset updates bcrypt password hash and revokes every existing session.
- New `PasswordResetToken` Prisma model, storing only a SHA-256 token hash.
- Email sending doesn't reveal whether an account exists. Per-IP and per-email rate limits.
- No change to your existing registration or login method, no phone-login activation.

## Before deployment

1. Merge the changes into your CURRENT Cloudflare source of truth; the zip may be older than production.
2. Back up PostgreSQL and review the Prisma schema diff.
3. Add the `PasswordResetToken` table in production before deploying code.
   - This repository snapshot has no existing Prisma migrations.
   - For a development DB: `npx prisma db push` and `npx prisma generate`.
   - For production: generate/review a migration SQL against the actual production schema. The SQL below is for the NEW table only; inspect schema drift before applying. Don't run a destructive reset.
4. Ensure Cloudflare production variables `RESEND_API_KEY` (secret), `EMAIL_FROM` (verified sender), and `APP_URL=https://atabeh.ps` exist and survive deployment.
5. Deploy application code, then test the flow on a test account.

## Additive Postgres DDL for PasswordResetToken

```sql
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");
CREATE INDEX "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

## Manual acceptance checklist

- Known email receives reset link and can choose a new password.
- Unknown email displays the SAME success message.
- Link is invalid after one use, after 30 minutes, and when requesting a fresh link.
- Existing sessions from other devices fail after the reset.
- Login with old password fails; login with new password works.
- Verify sender domain and reset link host; never leak reset links in logs.
- Validate rate limits with repeated requests.
- Ensure deployment preserves encrypted secrets and database settings.

## Phone login: not enabled

Existing `User.phone` is nullable, not unique, and unverified. Do NOT authenticate based on matching this field.
Add a verified, unique E.164 phone identity and OTP provider only after proving delivery on target Palestinian networks. Keep admin login separate.
