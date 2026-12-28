import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearPriceNotices } from '@/store/slices/cartSlice';
import { startCatalogHub } from '@/services/catalogHub';

/**
 * Connects the shop to the live catalog (after the page is idle) and tells the shopper when a product IN THEIR
 * CART changed price while they were browsing — the cart / checkout totals re-price on their own.
 */
export default function LivePriceNotifier() {
  const dispatch = useAppDispatch();
  const notices = useAppSelector((s) => s.cart.priceNotices);

  useEffect(() => {
    const go = () => startCatalogHub(dispatch);
    const id = window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 3000 }) : window.setTimeout(go, 1500);
    return () => (window.cancelIdleCallback ? window.cancelIdleCallback(id) : window.clearTimeout(id));
  }, [dispatch]);

  useEffect(() => {
    if (!notices.length) return;
    notices.forEach((n) => {
      const up = Number(n.to) > Number(n.from);
      toast(`${n.name}${n.weight ? ` (${n.weight})` : ''}: price ${up ? 'updated' : 'dropped'} from ₹${n.from} to ₹${n.to}. Your cart total has been updated.`,
        { id: n.key, icon: up ? '🔔' : '🎉', duration: 6000, style: { borderRadius: '12px', fontFamily: 'Poppins, sans-serif', fontSize: '13px' } });
    });
    dispatch(clearPriceNotices());
  }, [notices, dispatch]);

  return null;
}
