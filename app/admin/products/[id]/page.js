import { requireAdmin } from "../../../../lib/auth";
import { redirect } from "next/navigation";
import AdminImagePicker from "../../../../components/AdminImagePicker";
import VariantCreateForm from "../../../../components/VariantCreateForm";
import AdminDeleteButton from "../../../../components/AdminDeleteButton";
import CustomSizeSettingsForm from "../../../../components/CustomSizeSettingsForm";
import ProductOptionsSettingsForm from "../../../../components/ProductOptionsSettingsForm";
import ProductGalleryManager from "../../../../components/ProductGalleryManager";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "../../../../lib/db";
import {
  detailKey,
  parseCustomSizeConfig,
  parseDetailEntries,
  parseProductOptions,
  parseRoomPreview,
} from "../../../../lib/variantDetails";
import { parseGalleryImages } from "../../../../lib/productGallery";

function groupVariants(variants, detailImages) {
  const groups = new Map();
  for (const v of variants) {
    const key = `${v.color || ""}||${v.pattern || ""}`;
    if (!groups.has(key))
      groups.set(key, {
        key,
        color: v.color || "",
        colorHex: v.colorHex || "#c9b99b",
        pattern: v.pattern || "",
        image: v.image || "",
        detailImage:
          detailImages.get(detailKey(v.color || "", v.pattern || "")) || "",
        variants: [],
      });
    groups.get(key).variants.push(v);
  }
  return [...groups.values()];
}

export default async function EditProduct({ params }) {
  if (!(await requireAdmin())) redirect("/admin-access");
  const { id } = await params;
  const [product, categories] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        variants: {
          orderBy: [{ color: "asc" }, { pattern: "asc" }, { size: "asc" }],
        },
      },
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  if (!product) notFound();
  const detailImages = parseDetailEntries(product.gallery || []),
    customSize = parseCustomSizeConfig(product.gallery || []),
    productOptions = parseProductOptions(product.gallery || []),
    simpleVariant = product.variants.find(
      (v) => v.sku === productOptions.simpleVariantSku,
    ),
    galleryImages = parseGalleryImages(product.gallery || []),
    roomScene = parseRoomPreview(product.gallery || []);
  const displayVariants = product.variants.filter(
      (v) => v.sku !== productOptions.simpleVariantSku,
    ),
    groups = groupVariants(displayVariants, detailImages);
  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>إدارة: {product.name}</h1>
          <p className="small">
            فكّر فيها كشجرة: المنتج الرئيسي أولاً، ثم تحته كل لون/نقشة مع عدة
            مقاسات.
          </p>
        </div>
        <div className="admin-actions">
          <Link className="btn btn-soft" href={`/product/${product.slug}`}>
            عرض المنتج
          </Link>
          <Link className="btn btn-soft" href="/admin/products">
            رجوع
          </Link>
        </div>
      </div>

      <div className="admin-card-v6 admin-primary-step">
        <div className="admin-step-banner">
          <b>1 — المنتج الرئيسي</b>
          <span>
            هذه هي السجادة الأساسية. ارفع صورة عامة واحدة تظهر قبل أن يختار
            الزبون لوناً أو نقشة.
          </span>
        </div>
        <form action={`/api/admin/products/${product.id}/update`} method="post">
          <div className="admin-form-grid">
            <div className="field">
              <label>اسم السجادة الرئيسية</label>
              <input name="name" defaultValue={product.name} required />
            </div>
            <div className="field">
              <label>العنوان الفرعي (اختياري)</label>
              <input name="subtitle" defaultValue={product.subtitle || ""} maxLength="160" />
            </div>
            <div className="field">
              <label>اللون العام (اختياري)</label>
              <input name="color" defaultValue={product.color || ""} maxLength="80" />
            </div>
            <div className="field full">
              <label>الوصف</label>
              <textarea
                name="description"
                rows="5"
                defaultValue={product.description}
              />
            </div>
            <div className="field">
              <label>النوع / المنشأ</label>
              <select name="categoryId" defaultValue={product.categoryId}>
                {categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>السعر الحالي للمتر المربع (₪/م²)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="basePrice"
                defaultValue={Number(product.basePrice)}
                required
              />
            </div>
            <div className="field">
              <label>السعر السابق للمتر المربع (لإظهار SALE)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="compareAt"
                defaultValue={
                  product.compareAt != null ? Number(product.compareAt) : ""
                }
              />
              <span className="small">
                ضع سعراً سابقاً أعلى من الحالي لإضافة المنتج إلى قسم العروض.
                المقاسات التي تستخدم السعر الأساسي تتحدث معه؛ عدّل الأسعار
                المخصصة من قسم المقاسات المتقدم. اترك الحقل فارغاً لإزالة العرض.
              </span>
            </div>
            <AdminImagePicker
              name="image"
              label="الصورة الأساسية للمنتج — تظهر قبل اختيار اللون/النقشة"
              defaultValue={product.image}
              required
            />
          </div>
          <div className="admin-checkboxes">
            <label>
              <input
                type="checkbox"
                name="featured"
                value="true"
                defaultChecked={product.featured}
              />{" "}
              مميز
            </label>
            <label>
              <input
                type="checkbox"
                name="bestseller"
                value="true"
                defaultChecked={product.bestseller}
              />{" "}
              الأكثر مبيعاً
            </label>
            <label>
              <input
                type="checkbox"
                name="isNew"
                value="true"
                defaultChecked={product.isNew}
              />{" "}
              جديد
            </label>
            <label>
              <input
                type="checkbox"
                name="active"
                value="true"
                defaultChecked={product.active}
              />{" "}
              ظاهر في المتجر
            </label>
          </div>
          <button className="btn btn-primary">حفظ بيانات المنتج الرئيسي</button>
        </form>
      </div>

      <ProductGalleryManager
        productId={product.id}
        initialImages={galleryImages}
        hasRoomScene={Boolean(roomScene?.image)}
      />

      {!productOptions.simpleProductEnabled && (
        <>
          <div className="admin-card-v6">
            <div className="admin-step-banner">
              <b>2 — السجاد الموجود تحت المنتج</b>
              <span>
                كل بطاقة هنا تمثل لون + نقشة. المقاسات الموجودة داخلها تستخدم
                نفس الصورة، لذلك تكبير المقاس لا يبدّل الصورة.
              </span>
            </div>
            {groups.length === 0 ? (
              <div className="admin-empty">
                لا توجد سجادات فرعية بعد. أضف أول لون/نقشة من النموذج التالي.
              </div>
            ) : (
              <div className="carpet-branch-list">
                {groups.map((g) => (
                  <div className="carpet-branch-card" key={g.key}>
                    <div className="carpet-branch-images">
                      <img
                        src={g.image || product.image}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                      {g.detailImage && (
                        <img
                          className="detail-thumb"
                          src={g.detailImage}
                          alt="تفاصيل"
                          loading="lazy"
                          decoding="async"
                        />
                      )}
                    </div>
                    <div className="carpet-branch-info">
                      <div className="branch-title">
                        <span
                          className="branch-color"
                          style={{ background: g.colorHex }}
                        />
                        <b>{g.color || "بدون لون"}</b>
                        <span>•</span>
                        <span>{g.pattern || "النقشة الأصلية"}</span>
                      </div>
                      <div className="branch-sizes">
                        {g.variants.map((v) => (
                          <span key={v.id}>{v.size}</span>
                        ))}
                      </div>
                      <small>
                        {g.variants.length} مقاس/مقاسات — الصورة تتبع اللون +
                        النقشة فقط
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="admin-card-v6">
            <div className="admin-step-banner">
              <b>3 — أضف سجادة فرعية جديدة</b>
              <span>
                اختر اللون والنقشة، ارفع صورتها وصورة التفاصيل إن أردت، ثم اضغط
                كل المقاسات المتوفرة مرة واحدة.
              </span>
            </div>
            <VariantCreateForm
              productId={product.id}
              basePrice={Number(product.basePrice)}
            />
          </div>

          {displayVariants.length > 0 && (
            <details className="admin-card-v6 advanced-variant-editor">
              <summary>تعديل متقدم للمقاسات الموجودة</summary>
              <p className="small">
                استخدم هذا القسم فقط إذا أردت تغيير مخزون أو سعر أو مقاس موجود
                بشكل منفصل.
              </p>
              {displayVariants.map((v) => (
                <form
                  className="variant-row"
                  action={`/api/admin/variants/${v.id}/update`}
                  method="post"
                  key={v.id}
                >
                  <div className="field">
                    <label>اللون</label>
                    <input name="color" defaultValue={v.color || ""} required />
                  </div>
                  <div className="field color-picker-field">
                    <label>لون الدائرة</label>
                    <input
                      type="color"
                      name="colorHex"
                      defaultValue={
                        /^#[0-9a-f]{6}$/i.test(v.colorHex || "")
                          ? v.colorHex
                          : "#c9b99b"
                      }
                    />
                  </div>
                  <div className="field">
                    <label>النقشة</label>
                    <input name="pattern" defaultValue={v.pattern || ""} />
                  </div>
                  <AdminImagePicker
                    name="image"
                    label="صورة اللون / النقشة"
                    defaultValue={v.image || ""}
                  />
                  <AdminImagePicker
                    name="detailImage"
                    label="صورة التفاصيل المقرّبة"
                    defaultValue={
                      detailImages.get(
                        detailKey(v.color || "", v.pattern || ""),
                      ) || ""
                    }
                  />
                  <div className="field">
                    <label>المقاس</label>
                    <input name="size" defaultValue={v.size} required />
                  </div>
                  <div className="field">
                    <label>سعر المتر المربع</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      name="price"
                      defaultValue={Number(v.price)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>المخزون</label>
                    <input
                      type="number"
                      min="0"
                      name="stock"
                      defaultValue={v.stock}
                      required
                    />
                  </div>
                  <div className="admin-table-actions">
                    <input type="hidden" name="productId" value={product.id} />
                    <label className="small">
                      <input
                        type="checkbox"
                        name="active"
                        value="true"
                        defaultChecked={v.active}
                      />{" "}
                      نشط
                    </label>
                    <button className="btn btn-soft">حفظ</button>
                    <AdminDeleteButton
                      endpoint={`/api/admin/variants/${v.id}/delete`}
                      label="حذف"
                      title="حذف المقاس؟"
                      message="سيتم حذف هذا المقاس نهائياً من المنتج. الطلبات القديمة تحتفظ بالمعلومات التي سُجلت وقت الشراء."
                      itemName={`${v.color || "بدون لون"} • ${v.pattern || "النقشة الأصلية"} • ${v.size}`}
                      redirectTo={`/admin/products/${product.id}`}
                    />
                  </div>
                </form>
              ))}
            </details>
          )}
        </>
      )}

      <div className="admin-card-v6">
        <h2>منطقة خطرة</h2>
        <p className="small">
          يمكنك حذف المنتج نهائياً. الطلبات القديمة ستحتفظ بنسخة الاسم والسعر
          والخصائص التي كانت موجودة وقت الطلب.
        </p>
        <AdminDeleteButton
          endpoint={`/api/admin/products/${product.id}/delete`}
          label="حذف المنتج نهائياً"
          title="حذف المنتج؟"
          message="سيتم حذف المنتج وكل المقاسات التابعة له نهائياً."
          itemName={product.name}
          redirectTo="/admin/products"
        />
      </div>
      <div className="admin-card-v6 custom-measure-admin">
        <div className="admin-step-banner">
          <b>لوحة القياس الخاص</b>
          <span>
            فعّلها للمنتجات التي تُقص حسب الطلب مثل العشب. سيكتب الزبون العرض
            والطول ويرى السعر فوراً.
          </span>
        </div>
        <CustomSizeSettingsForm
          productId={product.id}
          config={customSize}
          requiredBySimpleProduct={productOptions.simpleProductEnabled}
        />
      </div>
      <div className="admin-card-v6">
        <div className="admin-step-banner">
          <b>خيارات الزبون</b>
          <span>
            يمكنك استخدام منتج بسيط بلا سجادات فرعية، إخفاء النقشة، أو تفعيل
            السماكة بأسعار مستقلة.
          </span>
        </div>
        <ProductOptionsSettingsForm
          productId={product.id}
          config={productOptions}
          simpleStock={simpleVariant?.stock ?? 10}
        />
      </div>
    </>
  );
}
