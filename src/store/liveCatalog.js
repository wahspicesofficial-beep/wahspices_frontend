// Live catalog updates pushed by the API (/hubs/catalog → services/catalogHub.js).
// One action, handled by the products slice (lists, product page) and the cart slice (line prices + re-quote).
import { createAction } from '@reduxjs/toolkit';
import { normalizeProduct } from '@/utils/product';

/** payload: array of normalised products, or { id, removed: true } for drafts / deleted ones */
export const productsLiveUpdated = createAction('catalog/productsUpdated', (list) => ({
  payload: (Array.isArray(list) ? list : []).map((p) => (p?.removed ? { id: p.id, removed: true } : normalizeProduct(p))),
}));

/** Re-price the cart now (after a failed order, a reconnect, or a pushed price change). */
export const refreshQuote = createAction('cart/refreshQuote');

/**
 * Merge a pushed update into a product we already hold: only the shopper-visible commercial fields change
 * (price, MRP, discount, stock, pack sizes, min / max order qty) — descriptions, images, reviews etc. stay as loaded.
 */
export function applyLive(product, live) {
  if (!product || !live) return product;
  if (live.removed) return { ...product, inStock: false, variants: (product.variants || []).map((v) => ({ ...v, inStock: false })) };
  return {
    ...product,
    price: live.price,
    mrp: live.mrp,
    discount: live.discount,
    inStock: live.inStock,
    minOrderQty: live.minOrderQty ?? null,
    maxOrderQty: live.maxOrderQty ?? null,
    variants: live.variants?.length ? live.variants : product.variants,
  };
}
