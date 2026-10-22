'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AdminDeleteButton from './AdminDeleteButton';
import { discountPercent } from '../lib/sale';

const STORAGE_KEY = 'atabeh-admin-product-bulk-selection-v1';
const MAX_SELECTION = 500;
const DELETE_BATCH = 25;
const SAVED_LIMIT = 500;

function readSelection() {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    const ids = new Set();
    return parsed.filter(item => {
      if (!item || typeof item.id !== 'string' || typeof item.name !== 'string' || !item.id || item.id.length > 100 || ids.has(item.id)) return false;
      ids.add(item.id);
      return true;
    }).slice(0, SAVED_LIMIT);
  } catch { return []; }
}

export default function AdminProductBulkTable({ products, page, total }) {
  const router = useRouter();
  const [selected, setSelected] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [progress, setProgress] = useState(0);
  const allCheckbox = useRef(null);

  useEffect(() => { setSelected(readSelection()); setHydrated(true); }, []);
  useEffect(() => {
    if (!hydrated) return;
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(selected)); } catch { /* storage unavailable: current-page selection remains functional */ }
  }, [selected, hydrated]);

  const selectedIds = useMemo(() => new Set(selected.map(item => item.id)), [selected]);
  const visibleIds = products.map(item => item.id);
  const visibleCount = visibleIds.filter(id => selectedIds.has(id)).length;
  const allOnPage = products.length > 0 && visibleCount === products.length;
  useEffect(() => {
    if (allCheckbox.current) allCheckbox.current.indeterminate = visibleCount > 0 && !allOnPage;
  }, [visibleCount, allOnPage]);

  function toggle(item) {
    if (busy || !hydrated) return;
    setError('');setNotice('');
    if (!selectedIds.has(item.id) && selected.length >= MAX_SELECTION) {
      setError('الحد الأقصى 500 منتج في عملية اختيار واحدة.');
      return;
    }
    setSelected(previous => previous.some(p => p.id === item.id)
      ? previous.filter(p => p.id !== item.id)
      : [...previous, { id:item.id, name:item.name }]);
  }
  function togglePage() {
    if (busy || !hydrated) return;
    setError('');setNotice('');
    const additions = products.filter(p => !selectedIds.has(p.id)).map(p => ({ id:p.id, name:p.name }));
    if (!allOnPage && selected.length + additions.length > MAX_SELECTION) {
      setError('الحد الأقصى 500 منتج. احذف المنتجات المختارة أولاً ثم اختر المزيد.');
      return;
    }
    setSelected(previous => allOnPage
      ? previous.filter(item => !visibleIds.includes(item.id))
      : [...previous, ...additions]);
  }
  function clearSelection() {
    if (busy) return;
    setSelected([]);setConfirmation(false);setConfirmationText('');setError('');setNotice('');
  }
  function openConfirm() {
    if (!selected.length || busy) return;
    setConfirmationText('');setError('');setConfirmation(true);
  }
  async function deleteSelected() {
    if (busy || confirmationText.trim() !== 'حذف' || selected.length === 0) return;
    const todo = [...selected];
    let removed = 0;
    setBusy(true);setProgress(0);setError('');setNotice('');
    try {
      for (let i = 0; i < todo.length; i += DELETE_BATCH) {
        const batch = todo.slice(i, i+DELETE_BATCH);
        const response = await fetch('/api/admin/products/bulk-delete', {
          method:'POST',credentials:'same-origin',
          headers:{'Content-Type':'application/json','x-requested-with':'fetch'},
          body:JSON.stringify({ ids:batch.map(item => item.id) })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'حدث خطأ أثناء الحذف المجمع.');
        if (data.deleted !== batch.length) {
          throw new Error('بعض المنتجات تغيّرت أثناء العملية. راجع القائمة قبل متابعة الحذف.');
        }
        removed += data.deleted;
        setProgress(removed);
        const batchSet = new Set(batch.map(item => item.id));
        setSelected(previous => previous.filter(item => !batchSet.has(item.id)));
        // Persist immediately to protect the remaining selection across refreshes.
        try {
          const saved = readSelection().filter(item => !batchSet.has(item.id));
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
        } catch {}
      }
      setConfirmation(false);setConfirmationText('');
      setNotice(`تم حذف ${removed} منتج بنجاح. السجلات التاريخية للطلبات تبقى محفوظة.`);
    } catch (e) {
      setError(`تم حذف ${removed} منتج. ${e?.message || 'تعذر إكمال الحذف.'} لم يتم حذف العناصر المتبقية.`);
    } finally { setBusy(false);router.refresh(); }
  }
  return <>
    <div className="admin-bulk-toolbar-v31" role="group" aria-label="خيارات الحذف الجماعي">
      <div className="admin-bulk-summary-v31">
        <strong>إدارة مجموعة منتجات</strong>
        <span>حدّد المنتجات من القائمة، ويمكنك التنقّل بين الصفحات مع الاحتفاظ بالتحديد.</span>
      </div>
      <div className="admin-bulk-actions-v31">
        <span className="admin-bulk-count-v31" aria-live="polite">{hydrated ? selected.length : 0} محدّد من أصل {total}</span>
        <button type="button" className="btn btn-soft" onClick={togglePage} disabled={busy || !hydrated || products.length === 0}>{allOnPage ? 'إلغاء تحديد الصفحة' : `تحديد هذه الصفحة (${products.length})`}</button>
        <button type="button" className="btn btn-soft" onClick={clearSelection} disabled={busy || selected.length === 0}>إلغاء التحديد</button>
        <button type="button" className="btn btn-danger" onClick={openConfirm} disabled={busy || selected.length === 0}>حذف المحدد ({selected.length})</button>
      </div>
    </div>
    {notice && <p className="inline-notice" role="status">{notice}</p>}
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="table-wrap">
      <table className="table admin-bulk-table-v31">
        <thead><tr>
          <th scope="col" className="admin-bulk-check-column-v31"><input ref={allCheckbox} type="checkbox" aria-label="تحديد جميع منتجات هذه الصفحة" checked={allOnPage} onChange={togglePage} disabled={busy || !hydrated}/></th>
          <th scope="col">المنتج</th><th scope="col">النوع</th><th scope="col">سعر المتر²</th>
          <th scope="col">المقاسات/المتغيرات</th><th scope="col">الحالة</th><th scope="col">الإجراءات</th>
        </tr></thead>
        <tbody>{products.map(product => {
          const checked = selectedIds.has(product.id);
          const sale = Number.isFinite(product.compareAt) && product.compareAt > product.basePrice;
          return <tr key={product.id} className={checked ? 'admin-bulk-selected-v31' : undefined}>
            <td className="admin-bulk-check-column-v31"><input type="checkbox" aria-label={`تحديد ${product.name}`} checked={checked} onChange={() => toggle(product)} disabled={busy || !hydrated}/></td>
            <td><strong>{product.name}</strong> {sale && <span className="sale-badge atabeh-discount-badge-v34">خصم <bdi dir="ltr">{discountPercent(product.basePrice,product.compareAt)}%</bdi></span>}<div className="small">{product.slug}</div></td>
            <td>{product.categoryName}</td>
            <td>{product.basePrice} ₪/م² {sale && <del className="small">{product.compareAt} ₪/م²</del>}</td>
            <td>{product.variantCount}</td>
            <td><span className={`admin-badge ${product.active?'active':'inactive'}`}>{product.active?'نشط':'مخفي'}</span></td>
            <td><div className="admin-table-actions">
              <Link className="btn btn-soft" href={`/admin/products/${product.id}`}>تعديل</Link>
              <AdminDeleteButton endpoint={`/api/admin/products/${product.id}/delete`} label="حذف" title="حذف المنتج؟" message="سيتم حذف المنتج وكل المقاسات التابعة له. عناصر الطلبات القديمة ستبقى محفوظة كسجل تاريخي." itemName={product.name} redirectTo="/admin/products"/>
            </div></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {confirmation && <div className="admin-confirm-backdrop" role="presentation" onMouseDown={e => {if (e.target===e.currentTarget&&!busy) setConfirmation(false)}}>
      <div className="admin-confirm-dialog admin-bulk-dialog-v31" role="alertdialog" aria-modal="true" aria-labelledby="bulk-delete-title-v31" aria-describedby="bulk-delete-description-v31">
        <div className="admin-confirm-icon" aria-hidden="true">!</div>
        <h3 id="bulk-delete-title-v31">حذف {selected.length} منتج نهائياً؟</h3>
        <p id="bulk-delete-description-v31">سيتم حذف المنتجات المحددة وكل المقاسات التابعة لها. بيانات الطلبات التاريخية ستبقى محفوظة، لكن حذف المنتجات لا يمكن التراجع عنه.</p>
        <div className="admin-bulk-review-v31">
          {selected.slice(0,8).map(item => <div key={item.id}>{item.name}</div>)}
          {selected.length > 8 && <small>... و {selected.length - 8} منتج إضافي</small>}
        </div>
        <label className="admin-bulk-phrase-v31">للتأكيد، اكتب <strong>حذف</strong>:
          <input value={confirmationText} onChange={e=>setConfirmationText(e.target.value)} autoComplete="off" disabled={busy} placeholder="حذف" autoFocus/>
        </label>
        {busy && <div role="status" aria-live="polite">جارٍ حذف المنتجات: {progress} من {selected.length + progress}</div>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="admin-confirm-actions">
          <button className="btn btn-soft" type="button" onClick={()=>setConfirmation(false)} disabled={busy}>إلغاء</button>
          <button className="btn btn-danger" type="button" onClick={deleteSelected} disabled={busy || confirmationText.trim()!=='حذف'}>{busy?'جارٍ الحذف...':'تأكيد الحذف النهائي'}</button>
        </div>
      </div>
    </div>}
  </>;
}
