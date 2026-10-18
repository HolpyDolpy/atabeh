-- Applied on 2026-10-18 to project kvcyjmqdzxegtckfdpxv. No business data inserted.

DO $$ BEGIN CREATE TYPE public."Role" AS ENUM ('CUSTOMER','ADMIN'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public."OrderStatus" AS ENUM ('PENDING','PAID','PROCESSING','SHIPPED','DELIVERED','CANCELLED','REFUNDED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS public."User" ("id" text PRIMARY KEY,"email" text NOT NULL UNIQUE,"name" text,"phone" text,"passwordHash" text NOT NULL,"role" public."Role" NOT NULL DEFAULT 'CUSTOMER',"createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"emailVerifiedAt" timestamp(3));
CREATE TABLE IF NOT EXISTS public."EmailVerificationToken" ("id" text PRIMARY KEY,"tokenHash" text NOT NULL UNIQUE,"userId" text NOT NULL REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,"expiresAt" timestamp(3) NOT NULL,"createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS public."Session" ("id" text PRIMARY KEY,"tokenHash" text NOT NULL UNIQUE,"userId" text NOT NULL REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,"expiresAt" timestamp(3) NOT NULL,"createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"ipHash" text,"userAgent" text);
CREATE TABLE IF NOT EXISTS public."Category" ("id" text PRIMARY KEY,"name" text NOT NULL,"slug" text NOT NULL UNIQUE,"image" text,"sortOrder" integer NOT NULL DEFAULT 0,"active" boolean NOT NULL DEFAULT true);
CREATE TABLE IF NOT EXISTS public."Product" ("id" text PRIMARY KEY,"name" text NOT NULL,"slug" text NOT NULL UNIQUE,"description" text NOT NULL,"categoryId" text NOT NULL REFERENCES public."Category"("id") ON DELETE CASCADE ON UPDATE CASCADE,"basePrice" decimal(10,2) NOT NULL,"compareAt" decimal(10,2),"image" text NOT NULL,"gallery" text[] NOT NULL DEFAULT ARRAY[]::text[],"featured" boolean NOT NULL DEFAULT false,"bestseller" boolean NOT NULL DEFAULT false,"isNew" boolean NOT NULL DEFAULT false,"active" boolean NOT NULL DEFAULT true,"createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS public."Variant" ("id" text PRIMARY KEY,"productId" text NOT NULL REFERENCES public."Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,"sku" text NOT NULL UNIQUE,"size" text NOT NULL,"color" text,"colorHex" text,"pattern" text,"image" text,"price" decimal(10,2) NOT NULL,"stock" integer NOT NULL DEFAULT 0,"active" boolean NOT NULL DEFAULT true,"createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS public."Order" ("id" text PRIMARY KEY,"orderNumber" text NOT NULL UNIQUE,"userId" text REFERENCES public."User"("id") ON DELETE SET NULL ON UPDATE CASCADE,"customerName" text NOT NULL,"email" text NOT NULL,"phone" text NOT NULL,"addressLine1" text NOT NULL,"addressLine2" text,"city" text NOT NULL,"notes" text,"subtotal" decimal(10,2) NOT NULL,"shipping" decimal(10,2) NOT NULL,"total" decimal(10,2) NOT NULL,"currency" text NOT NULL DEFAULT 'ILS',"status" public."OrderStatus" NOT NULL DEFAULT 'PENDING',"paymentRef" text,"createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS public."OrderItem" ("id" text PRIMARY KEY,"orderId" text NOT NULL REFERENCES public."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,"productId" text REFERENCES public."Product"("id") ON DELETE SET NULL ON UPDATE CASCADE,"variantId" text,"sku" text NOT NULL,"name" text NOT NULL,"size" text,"color" text,"pattern" text,"quantity" integer NOT NULL,"unitPrice" decimal(10,2) NOT NULL,"lineTotal" decimal(10,2) NOT NULL);
CREATE TABLE IF NOT EXISTS public."RateLimit" ("id" text PRIMARY KEY,"key" text NOT NULL UNIQUE,"count" integer NOT NULL DEFAULT 0,"resetAt" timestamp(3) NOT NULL,"updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS public."SiteSetting" ("id" text PRIMARY KEY,"key" text NOT NULL UNIQUE,"value" text NOT NULL,"updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS "EmailVerificationToken_userId_idx" ON public."EmailVerificationToken"("userId");
CREATE INDEX IF NOT EXISTS "EmailVerificationToken_expiresAt_idx" ON public."EmailVerificationToken"("expiresAt");
CREATE INDEX IF NOT EXISTS "Session_userId_idx" ON public."Session"("userId");
CREATE INDEX IF NOT EXISTS "Session_expiresAt_idx" ON public."Session"("expiresAt");
CREATE INDEX IF NOT EXISTS "Product_categoryId_active_idx" ON public."Product"("categoryId","active");
CREATE INDEX IF NOT EXISTS "Product_active_updatedAt_idx" ON public."Product"("active","updatedAt");
CREATE INDEX IF NOT EXISTS "Product_active_categoryId_createdAt_idx" ON public."Product"("active","categoryId","createdAt");
CREATE INDEX IF NOT EXISTS "Product_active_bestseller_createdAt_idx" ON public."Product"("active","bestseller","createdAt");
CREATE INDEX IF NOT EXISTS "Product_active_isNew_createdAt_idx" ON public."Product"("active","isNew","createdAt");
CREATE INDEX IF NOT EXISTS "Variant_productId_active_idx" ON public."Variant"("productId","active");
CREATE INDEX IF NOT EXISTS "Variant_active_size_pattern_idx" ON public."Variant"("active","size","pattern");
CREATE INDEX IF NOT EXISTS "Order_status_createdAt_idx" ON public."Order"("status","createdAt");
CREATE INDEX IF NOT EXISTS "Order_email_idx" ON public."Order"("email");
CREATE INDEX IF NOT EXISTS "RateLimit_resetAt_idx" ON public."RateLimit"("resetAt");
DO $$ DECLARE name text; BEGIN
 FOREACH name IN ARRAY ARRAY['User','EmailVerificationToken','Session','Category','Product','Variant','Order','OrderItem','RateLimit','SiteSetting']
 LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',name);
 EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated',name);
 END LOOP;
END $$;
