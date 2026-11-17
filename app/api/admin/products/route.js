import { NextResponse } from "next/server";
import { requireAdmin } from "../../../../lib/auth";
import { prisma } from "../../../../lib/db";
import { sameOriginOrThrow } from "../../../../lib/security";
import { cleanImageValue } from "../../../../lib/imageInput";
import { setCustomSizeConfig } from "../../../../lib/variantDetails";
import { invalidateCatalog } from "../../../../lib/cacheInvalidation";
import { generateRoomPreview } from "../../../../lib/roomPreview";
function makeSlug(name) {
  const base = String(name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 90);
  return base || `product-${Date.now().toString(36)}`;
}
export async function POST(request) {
  try {
    sameOriginOrThrow(request);
  } catch {
    return NextResponse.json({ error: "طلب غير مسموح." }, { status: 403 });
  }
  if (!(await requireAdmin()))
    return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const f = await request.formData();
  const name = String(f.get("name") || "")
      .trim()
      .slice(0, 120),
    subtitle = String(f.get("subtitle") || "").trim().slice(0, 160) || null,
    color = String(f.get("color") || "").trim().slice(0, 80) || null,
    description = String(f.get("description") || "")
      .trim()
      .slice(0, 5000),
    categoryId = String(f.get("categoryId") || ""),
    basePrice = Number(f.get("basePrice")),
    compareAt = f.get("compareAt") ? Number(f.get("compareAt")) : null;
  let image = null;
  try {
    image = cleanImageValue(f.get("image"), { optional: true });
  } catch {
    return NextResponse.json(
      { error: "الصورة غير صالحة أو كبيرة جداً." },
      { status: 400 },
    );
  }
  const customSizeEnabled = f.get("customSizeEnabled") === "true";
  const customBounds = {
    customSizeMinWidth: Number(f.get("customSizeMinWidth") || 0.5),
    customSizeMaxWidth: Number(f.get("customSizeMaxWidth") || 5),
    customSizeMinLength: Number(f.get("customSizeMinLength") || 0.5),
    customSizeMaxLength: Number(f.get("customSizeMaxLength") || 50),
  };
  if (
    customSizeEnabled &&
    (!Object.values(customBounds).every(Number.isFinite) ||
      customBounds.customSizeMinWidth <= 0 ||
      customBounds.customSizeMinLength <= 0 ||
      customBounds.customSizeMaxWidth < customBounds.customSizeMinWidth ||
      customBounds.customSizeMaxLength < customBounds.customSizeMinLength ||
      customBounds.customSizeMaxWidth > 20 ||
      customBounds.customSizeMaxLength > 50)
  )
    return NextResponse.json(
      { error: "حدود القياس الخاص غير صحيحة." },
      { status: 400 },
    );
  if (!name)
    return NextResponse.json({ error: "اكتب اسم المنتج." }, { status: 400 });
  if (!categoryId)
    return NextResponse.json(
      { error: "اختر النوع / المنشأ." },
      { status: 400 },
    );
  if (!Number.isFinite(basePrice) || basePrice < 0)
    return NextResponse.json(
      { error: "اكتب سعر المتر المربع بشكل صحيح." },
      { status: 400 },
    );
  if (!image)
    return NextResponse.json(
      { error: "أضف الصورة الأساسية للمنتج." },
      { status: 400 },
    );
  if (
    compareAt !== null &&
    (!Number.isFinite(compareAt) || compareAt <= basePrice)
  )
    return NextResponse.json(
      { error: "السعر السابق يجب أن يكون أعلى من السعر الحالي." },
      { status: 400 },
    );
  const customConfig = {
    enabled: customSizeEnabled,
    minWidth: customBounds.customSizeMinWidth,
    maxWidth: customBounds.customSizeMaxWidth,
    minLength: customBounds.customSizeMinLength,
    maxLength: customBounds.customSizeMaxLength,
  };
  let slug = makeSlug(name);
  for (let i = 0; i < 4; i++) {
    try {
      const created = await prisma.product.create({
        data: {
          name,
          subtitle,
          color,
          slug,
          description,
          categoryId,
          basePrice,
          compareAt,
          image,
          gallery: setCustomSizeConfig([image], customConfig),
          featured: f.get("featured") === "true",
          bestseller: f.get("bestseller") === "true",
          isNew: f.get("isNew") === "true",
          active: true,
        },
        select: { id: true, gallery: true },
      });
      const roomPreview = await generateRoomPreview({
        request,
        productId: created.id,
        source: image,
        gallery: created.gallery,
      });
      if (roomPreview.image)
        await prisma.product.update({
          where: { id: created.id },
          data: { gallery: roomPreview.gallery },
        });
      invalidateCatalog();
      return request.headers.get("x-requested-with") === "fetch"
        ? NextResponse.json({
            ok: true,
            id: created.id,
            roomPreview: roomPreview.status,
          })
        : NextResponse.redirect(new URL("/admin/products", request.url), 303);
    } catch (e) {
      if (e?.code === "P2002") {
        slug = `${makeSlug(name)}-${Math.random().toString(36).slice(2, 6)}`;
        continue;
      }
      return NextResponse.json(
        { error: "تعذر إضافة المنتج. حاول مرة أخرى." },
        { status: 400 },
      );
    }
  }
  return NextResponse.json(
    { error: "تعذر إنشاء معرف داخلي للمنتج." },
    { status: 400 },
  );
}
