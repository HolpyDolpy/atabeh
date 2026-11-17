ALTER TABLE "Product" ADD COLUMN "subtitle" TEXT;
ALTER TABLE "Product" ADD COLUMN "color" TEXT;

CREATE TABLE "Review" (
  "id" TEXT NOT NULL,
  "productId" TEXT,
  "name" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "photos" TEXT[] NOT NULL,
  "approved" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Review_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Review_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "Review_approved_createdAt_idx" ON "Review"("approved", "createdAt");
CREATE INDEX "Review_productId_approved_createdAt_idx" ON "Review"("productId", "approved", "createdAt");
