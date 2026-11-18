'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icons';
import { cartCount, readCart } from '../lib/cart';

export default function CartButton({ mobile = false }) {
  const [count, setCount] = useState(0);
  const [bump, setBump] = useState(false);

  useEffect(() => {
    const sync = () => setCount(cartCount(readCart()));
    const onUpdated = () => {
      sync();
      setBump(true);
      window.setTimeout(() => setBump(false), 420);
    };
    sync();
    window.addEventListener('atabeh-cart-updated', onUpdated);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('atabeh-cart-updated', onUpdated);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return <button
    type="button"
    className={`${mobile ? 'mobile-header-action' : 'clean-cart'} ${bump ? 'cart-button-bump' : ''}`}
    onClick={event => window.dispatchEvent(new CustomEvent('atabeh-open-cart', { detail: { trigger: event.currentTarget } }))}
    aria-label="السلة"
    aria-haspopup="dialog"
  >
    <Icon name="bag" size={mobile ? 20 : 18}/>
    {!mobile && <span>السلة</span>}
    {!mobile && <b aria-hidden="true">←</b>}
    {count > 0 && <span className="cart-count-badge" aria-label={`${count} في السلة`}>{count > 99 ? '99+' : count}</span>}
  </button>;
}
