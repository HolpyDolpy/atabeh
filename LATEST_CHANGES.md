# Latest changes — V26.4

## Safer, cleaner admin deletion

- Added a reusable confirmation dialog for destructive admin actions.
- Raw JSON/browser error pages are replaced with friendly Arabic errors inside the dialog.
- Products can now be deleted even when they appeared in old orders.
  - Historical order lines keep their copied name, SKU, price, size, color and pattern.
  - The direct Product relation on old order items becomes nullable and uses `onDelete: SetNull`.
- Categories can be deleted with their current products via database cascade.
- Variants can be deleted even when their ID appears in historical order-item snapshots.
- Orders can be deleted after confirmation.
- Users can be deleted after confirmation, including the currently signed-in admin. Deleting the current account signs it out because its sessions are deleted by cascade.
- Every delete action remains protected by server-side admin authorization and same-origin checks.

## Required database update

This version changes Prisma relations. Before relying on the new deletion behavior in production, apply the schema to the same production database used by Vercel:

```powershell
npx.cmd prisma db push
```

Run it only with `DATABASE_URL` pointing at the intended database. The important schema changes are:

- `Product.category` -> `onDelete: Cascade`
- `OrderItem.productId` -> nullable
- `OrderItem.product` -> `onDelete: SetNull`
