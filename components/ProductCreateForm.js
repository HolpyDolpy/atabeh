"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import AdminImagePicker from "./AdminImagePicker";
export default function ProductCreateForm({ categories }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const router = useRouter();
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const f = e.currentTarget,
      fd = new FormData(f);
    const name = String(fd.get("name") || "").trim(),
      cat = String(fd.get("categoryId") || ""),
      price = Number(fd.get("basePrice")),
      previous = String(fd.get("compareAt") || "").trim(),
      image = String(fd.get("image") || "").trim();
    if (!name) {
      setError("اكتب اسم المنتج.");
      return;
    }
    if (!cat) {
      setError("اختر النوع / المنشأ.");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError("اكتب سعر المتر المربع بشكل صحيح.");
      return;
    }
    if (
      previous &&
      (!Number.isFinite(Number(previous)) || Number(previous) <= price)
    ) {
      setError("السعر السابق يجب أن يكون أعلى من السعر الحالي.");
      return;
    }
    if (!image) {
      setError("أضف صورة رئيسية للمنتج.");
      return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const r = await fetch("/api/admin/products", {
        method: "POST",
        body: fd,
        headers: { "x-requested-with": "fetch" },
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "تعذر إضافة المنتج.");
      f.reset();
      setSuccess("تمت إضافة المنتج بنجاح.");
      router.refresh();
    } catch (err) {
      setError(err?.message || "تعذر إضافة المنتج. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate data-no-global-loading="true">
      <div className="admin-step-banner">
        <b>ابدأ بالمنتج الرئيسي</b>
        <span>
          أدخل اسم السجادة وسعر المتر وارفع صورة أساسية واحدة. بعد الحفظ ستضيف
          تحتها الألوان والنقشات والمقاسات بسهولة.
        </span>
      </div>
      <div className="admin-form-grid">
        <div className="field">
          <label>الاسم</label>
          <input name="name" disabled={busy} />
        </div>
        <div className="field">
          <label>العنوان الفرعي (اختياري)</label>
          <input name="subtitle" maxLength="160" disabled={busy} />
        </div>
        <div className="field">
          <label>اللون العام (اختياري)</label>
          <input name="color" maxLength="80" disabled={busy} />
        </div>
        <div className="field full">
          <label>الوصف</label>
          <textarea name="description" rows="4" disabled={busy} />
        </div>
        <div className="field">
          <label>النوع / المنشأ</label>
          <select name="categoryId" disabled={busy}>
            <option value="">اختر النوع</option>
            {categories.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>سعر المتر المربع (₪/م²)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            name="basePrice"
            disabled={busy}
          />
          <span className="small">
            السعر النهائي للزبون يقرب تلقائياً لأقرب 5 ₪.
          </span>
        </div>
        <div className="field">
          <label>السعر السابق للمتر المربع (اختياري — لإظهار SALE)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            name="compareAt"
            disabled={busy}
          />
        </div>
        <AdminImagePicker
          name="image"
          label="الصورة الأساسية للسجادة الرئيسية — تظهر قبل اختيار أي لون أو نقشة"
        />
      </div>
      <div className="custom-measure-admin">
        <label>
          <input type="checkbox" name="customSizeEnabled" value="true" /> السماح
          للزبون بكتابة قياس خاص لهذا المنتج
        </label>
        <p className="small">
          مناسب للعشب والسجاد بالقص. يجب إضافة سجادة فرعية واحدة على الأقل
          ليُستخدم لونها وسعر المتر ومخزونها.
        </p>
        <div className="admin-form-grid">
          <div className="field">
            <label>أقل عرض (م)</label>
            <input
              type="number"
              name="customSizeMinWidth"
              min="0.1"
              step="0.01"
              defaultValue="0.5"
            />
          </div>
          <div className="field">
            <label>أكبر عرض (م)</label>
            <input
              type="number"
              name="customSizeMaxWidth"
              min="0.1"
              step="0.01"
              defaultValue="5"
            />
          </div>
          <div className="field">
            <label>أقل طول (م)</label>
            <input
              type="number"
              name="customSizeMinLength"
              min="0.1"
              step="0.01"
              defaultValue="0.5"
            />
          </div>
          <div className="field">
            <label>أكبر طول (م)</label>
            <input
              type="number"
              name="customSizeMaxLength"
              min="0.1"
              step="0.01"
              defaultValue="50"
            />
          </div>
        </div>
      </div>
      <div className="admin-checkboxes">
        <label>
          <input type="checkbox" name="featured" value="true" /> مميز
        </label>
        <label>
          <input type="checkbox" name="bestseller" value="true" /> الأكثر مبيعاً
        </label>
        <label>
          <input type="checkbox" name="isNew" value="true" /> جديد
        </label>
      </div>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {success && <div className="notice success-notice">{success}</div>}
      <button className="btn btn-primary" disabled={busy}>
        {busy ? "جاري الإضافة..." : "إضافة المنتج"}
      </button>
    </form>
  );
}
