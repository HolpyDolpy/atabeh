import { NextResponse } from "next/server";
import { requireAdmin } from "../../../../../../lib/auth";
import { prisma } from "../../../../../../lib/db";
import { sameOriginOrThrow } from "../../../../../../lib/security";
import { cleanImageValue } from "../../../../../../lib/imageInput";
import {
  parseRoomPreview,
  setRoomPreview,
} from "../../../../../../lib/variantDetails";
import { generateRoomPreview } from "../../../../../../lib/roomPreview";
import { invalidateCatalog } from "../../../../../../lib/cacheInvalidation";

export async function POST(request, { params }) {
  try {
    sameOriginOrThrow(request);
  } catch {
    return NextResponse.json({ error: "طلب غير مسموح." }, { status: 403 });
  }
  if (!(await requireAdmin()))
    return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  const { id } = await params;
  const f = await request.formData();
  const current = await prisma.product.findUnique({
    where: { id },
    select: { gallery: true, basePrice: true, image: true },
  });
  if (!current)
    return NextResponse.json({ error: "المنتج غير موجود." }, { status: 404 });
  let image;
  try {
    image = cleanImageValue(f.get("image"));
  } catch {
    return NextResponse.json(
      { error: "الصورة غير صالحة أو كبيرة جداً." },
      { status: 400 },
    );
  }
  const hasGalleryField = f.has("gallery");
  const gallery = hasGalleryField
    ? String(f.get("gallery") || "")
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 20)
    : current.gallery;
  const imageChanged = image !== current.image;
  const currentRoomPreview = parseRoomPreview(current.gallery || []);
  const cleanGallery = imageChanged ? setRoomPreview(gallery, "") : gallery;
  const data = {
    name: String(f.get("name") || "")
      .trim()
      .slice(0, 120),
    subtitle: String(f.get("subtitle") || "").trim().slice(0, 160) || null,
    color: String(f.get("color") || "").trim().slice(0, 80) || null,
    description: String(f.get("description") || "")
      .trim()
      .slice(0, 5000),
    categoryId: String(f.get("categoryId") || ""),
    basePrice: Number(f.get("basePrice") || 0),
    compareAt: f.get("compareAt") ? Number(f.get("compareAt")) : null,
    image,
    gallery: cleanGallery,
    featured: f.get("featured") === "true",
    bestseller: f.get("bestseller") === "true",
    isNew: f.get("isNew") === "true",
    active: f.get("active") === "true",
  };
  if (
    !data.name ||
    !data.categoryId ||
    !Number.isFinite(data.basePrice) ||
    data.basePrice < 0 ||
    !data.image
  )
    return NextResponse.json(
      { error: "أكمل اسم المنتج والنوع والسعر والصورة الأساسية." },
      { status: 400 },
    );
  if (
    data.compareAt !== null &&
    (!Number.isFinite(data.compareAt) || data.compareAt <= data.basePrice)
  )
    return NextResponse.json(
      { error: "السعر السابق يجب أن يكون أعلى من السعر الحالي." },
      { status: 400 },
    );
  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id }, data });
      if (Number(current.basePrice) !== data.basePrice) {
        await tx.variant.updateMany({
          where: { productId: id, price: current.basePrice },
          data: { price: data.basePrice },
        });
      }
    });
    const shouldGenerate =
      imageChanged ||
      !currentRoomPreview?.image ||
      currentRoomPreview.source !== image;
    if (shouldGenerate) {
      const roomPreview = await generateRoomPreview({
        request,
        productId: id,
        source: image,
        gallery: cleanGallery,
      });
      if (roomPreview.image)
        await prisma.product.update({
          where: { id },
          data: { gallery: roomPreview.gallery },
        });
    }
    invalidateCatalog();
    return NextResponse.redirect(
      new URL(`/admin/products/${id}`, request.url),
      303,
    );
  } catch {
    return NextResponse.json({ error: "تعذر حفظ المنتج." }, { status: 400 });
  }
}
