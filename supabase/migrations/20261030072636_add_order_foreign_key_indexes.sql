-- Cover foreign keys used by account history, relation loading, and deletes.
-- All statements are idempotent so a restored database can safely reapply them.

create index if not exists "Order_userId_createdAt_idx"
  on public."Order" ("userId", "createdAt");

create index if not exists "OrderItem_orderId_idx"
  on public."OrderItem" ("orderId");

create index if not exists "OrderItem_productId_idx"
  on public."OrderItem" ("productId");
