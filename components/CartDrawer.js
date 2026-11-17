'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';
import { buildCartWhatsAppText, getWhatsAppHref } from './WhatsAppOrderButton';

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem('atabeh_cart') || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function itemKey(item) {
  return [item.variantId || item.productId || item.productName || 'item', item.customWidth || '', item.customLength || '', item.thickness || ''].join(':');
}

function saveCart(items) {
  localStorage.setItem('atabeh_cart', JSON.stringify(items));
  window.dispatchEvent(new Event('atabeh-cart-updated'));
}

function itemDetails(item) {
  return [
    item.size ? `مقاس: ${item.size}` : '',
    item.color ? `لون: ${item.color}` : '',
    item.pattern ? `نقشة: ${item.pattern}` : '',
    item.thickness ? `سماكة: ${item.thickness}` : ''
  ].filter(Boolean).join(' · ');
}

export default function CartDrawer() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    const read = () => setItems(readCart());
    read();
    window.addEventListener('storage', read);
    window.addEventListener('atabeh-cart-updated', read);
    return () => {
      window.removeEventListener('storage', read);
      window.removeEventListener('atabeh-cart-updated', read);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = event => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const itemCount = items.reduce((total, item) => total + (Number(item.quantity) || 0), 0);
  const total = items.reduce((sum, item) => sum + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0), 0);
  const totalSavings = items.reduce((sum,item) => {
    const oldPrice=Number(item.oldUnitPrice),currentPrice=Number(item.unitPrice),quantity=Number(item.quantity)||0;
    return oldPrice>currentPrice?sum+(oldPrice-currentPrice)*quantity:sum;
  },0);

  function removeItem(target) {
    const next = items.filter(item => itemKey(item) !== itemKey(target));
    setItems(next);
    saveCart(next);
  }

  function changeQuantity(target, delta) {
    const next = items.flatMap(item => {
      if (itemKey(item) !== itemKey(target)) return [item];
      const quantity = Math.max(0, Math.min(10, (Number(item.quantity) || 0) + delta));
      return quantity ? [{ ...item, quantity }] : [];
    });
    setItems(next);
    saveCart(next);
  }

  function clearCart() {
    setItems([]);
    saveCart([]);
  }

  return <>
    <button type="button" className="clean-cart cart-drawer-trigger" onClick={() => setOpen(true)} aria-label={`فتح سلة التسوق${itemCount ? `، ${itemCount} قطعة` : ''}`} aria-expanded={open} aria-controls="cart-drawer">
      <Icon name="bag"/>
      <span>السلة</span>
      {itemCount > 0 && <b className="cart-drawer-count" aria-hidden="true">{itemCount > 99 ? '99+' : itemCount}</b>}
      <i aria-hidden="true">←</i>
    </button>
    {open && <>
      <div className="cart-drawer-backdrop" onClick={() => setOpen(false)} aria-hidden="true"/>
      <aside id="cart-drawer" className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title">
        <div className="cart-drawer-head">
          <div><span className="eyebrow">اختياراتك</span><h2 id="cart-drawer-title">سلة التسوق</h2><p>{itemCount ? `${itemCount} قطعة محفوظة` : 'السلة فارغة حالياً'}</p></div>
          <button ref={closeButtonRef} type="button" className="cart-drawer-close" onClick={() => setOpen(false)} aria-label="إغلاق سلة التسوق">×</button>
        </div>
        <div className="cart-drawer-body">
          {!items.length ? <div className="cart-drawer-empty"><div className="cart-drawer-empty-mark"><Icon name="bag" size={24}/></div><h3>أضف سجادة تحبها</h3><p>ستظهر اختياراتك هنا، وتبقى محفوظة أثناء تصفحك.</p><Link className="btn btn-primary" href="/shop" onClick={() => setOpen(false)}>تصفّح السجاد <span aria-hidden="true">←</span></Link></div> : items.map(item => <article className="cart-drawer-item" key={itemKey(item)}>
            {item.image ? <img className="cart-drawer-item-image" src={item.image} alt="" /> : <div className="cart-drawer-item-mark" aria-hidden="true"><Icon name="bag" size={19}/></div>}
            <div className="cart-drawer-item-main"><strong>{item.productName || 'سجادة'}</strong><span>{itemDetails(item) || 'اختيار محفوظ'}</span><div className="cart-drawer-item-actions"><div className="cart-drawer-stepper"><button type="button" onClick={() => changeQuantity(item, -1)} aria-label={`تقليل كمية ${item.productName || 'السجادة'}`}>−</button><b>{item.quantity || 1}</b><button type="button" onClick={() => changeQuantity(item, 1)} aria-label={`زيادة كمية ${item.productName || 'السجادة'}`}>+</button></div><button type="button" className="cart-drawer-remove" onClick={() => removeItem(item)}>إزالة</button></div></div>
            <div className="cart-drawer-item-price">{item.unitPrice != null ? `${Math.round(Number(item.unitPrice) * (Number(item.quantity) || 0))} ₪` : 'حسب المقاس'}</div>
          </article>)}
        </div>
        {items.length > 0 && <div className="cart-drawer-foot"><div className="cart-drawer-total"><span>المجموع التقريبي</span><strong>{Math.round(total)} ₪</strong></div>{totalSavings>0&&<div className="cart-drawer-savings"><span>إجمالي التوفير</span><strong>−{Math.round(totalSavings)} ₪</strong></div>}<p>تضاف رسوم التوصيل حسب المنطقة، ويتأكد السعر والتوفر في الخطوة التالية.</p><div className="cart-drawer-actions"><Link className="btn btn-primary" href="/checkout" onClick={() => setOpen(false)}>إتمام الطلب</Link><Link className="btn btn-outline" href="/cart" onClick={() => setOpen(false)}>عرض السلة كاملة</Link></div><a className="cart-drawer-whatsapp" href={getWhatsAppHref(buildCartWhatsAppText(items))} target="_blank" rel="noopener noreferrer">أرسلها عبر واتساب <span aria-hidden="true">↗</span></a><button type="button" className="cart-drawer-clear" onClick={clearCart}>تفريغ السلة</button></div>}
      </aside>
    </>}
  </>;
}
