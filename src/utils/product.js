// Helpers that turn API product payloads into what the UI components expect.

import { ASSET_ORIGIN } from '@/config/apiEndpoints';

// Uploaded files: same site in production (/uploads is proxied to the API), the API host in development.
export const API_ORIGIN = ASSET_ORIGIN;

/**
 * Site photos under /images/… are shipped as WebP too (vite.config.js → webpImagesPlugin writes them at build
 * time), so production asks for the smaller file. Uploaded images (/uploads/…) are negotiated by the API itself
 * (same URL, WebP when the browser accepts it). Dev serves the originals.
 */
export function toWebp(url) {
  if (!url || !import.meta.env.PROD) return url;
  return /^\/images\/[\w/.-]+\.(jpe?g|png)$/i.test(url) ? url.replace(/\.(jpe?g|png)$/i, '.webp') : url;
}

/** Absolute URL for an image path coming from the API ("/uploads/..." or already absolute). */
export function getImageUrl(url) {
  if (!url) return null;
  if (url.startsWith('/images/')) return toWebp(url);
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  if (url.startsWith('/uploads/')) return `${API_ORIGIN}${url}`;
  return url; // frontend public asset like /wah_logo.jpg
}

/** Smaller card-sized image for catalog products (falls back to the full image). */
export function getThumbUrl(url) {
  if (!url) return null;
  const m = url.match(/^(.*\/uploads\/products\/catalog\/)([^/]+)$/);
  return getImageUrl(m ? `${m[1]}thumb/${m[2]}` : url);
}

export const formatWeight = (w) => w || '';

/** Pick the variant shown by default: the flagged default, else the smallest in-stock pack. */
export function defaultVariant(product) {
  const vs = product?.variants || [];
  if (!vs.length) return null;
  return vs.find((v) => v.isDefault && v.inStock) || vs.find((v) => v.inStock) || vs[0];
}

/** Normalise one product from the API so every page can rely on the same fields. */
export function normalizeProduct(p) {
  if (!p || typeof p !== 'object') return p;
  const variants = [...(p.variants || [])].sort((a, b) => (a.weightGrams || 0) - (b.weightGrams || 0));
  const out = {
    ...p,
    variants,
    image: getImageUrl(p.imageUrl || p.image),
    thumb: getThumbUrl(p.imageUrl || p.image),
    reviews: p.reviews ?? p.reviewCount ?? 0,
    nutritionPer100g: p.nutritionPer100g ?? (p.nutrition ? {
      calories: p.nutrition.calories != null ? `${p.nutrition.calories} kcal` : undefined,
      protein: p.nutrition.protein,
      fat: p.nutrition.fat,
      carbs: p.nutrition.carbs,
      fiber: p.nutrition.fiber,
    } : undefined),
  };
  if (out.nutritionPer100g) {
    Object.keys(out.nutritionPer100g).forEach((k) => out.nutritionPer100g[k] == null && delete out.nutritionPer100g[k]);
  }
  return out;
}

export const normalizeList = (payload) => {
  const items = payload?.items || payload || [];
  return Array.isArray(items) ? items.map(normalizeProduct) : [];
};

/**
 * Can this product (optionally a specific pack size) be added to the cart?
 * product.inStock is kept in sync with inventory by the backend (0 stock or an admin "out of stock" → false);
 * a variant can additionally be switched off on its own.
 */
export function isPurchasable(product, variant) {
  if (!product || product.inStock === false) return false;
  const vs = product.variants || [];
  if (variant) return variant.inStock !== false;
  return vs.length === 0 || vs.some((v) => v.inStock !== false);
}

/** Lowest price across in-stock variants (for "From ₹X" on cards). */
export function minPrice(product) {
  const vs = (product?.variants || []).filter((v) => v.inStock);
  if (!vs.length) return product?.price;
  return Math.min(...vs.map((v) => v.price));
}

/** Store-wide cap the server enforces on every product line. */
export const STORE_MAX_QTY = 100;

/**
 * Per-order quantity limits of a product (all its pack sizes together), set by the admin.
 * Accepts a product ({ minOrderQty, maxOrderQty }) or a cart line ({ minQty, maxQty }).
 */
export function qtyLimits(p) {
  const rawMax = Number(p?.maxOrderQty ?? p?.maxQty) || STORE_MAX_QTY;
  const max = Math.min(Math.max(1, rawMax), STORE_MAX_QTY);
  const min = Math.min(Math.max(1, Number(p?.minOrderQty ?? p?.minQty) || 1), max);
  return { min, max, hasMin: min > 1, hasMax: max < STORE_MAX_QTY };
}

/** "Min 2 · Max 5 per order" (or null when the product has no own limits). */
export function qtyLimitText(p) {
  const { min, max, hasMin, hasMax } = qtyLimits(p);
  if (!hasMin && !hasMax) return null;
  return [hasMin && `Min ${min}`, hasMax && `Max ${max}`].filter(Boolean).join(' · ') + ' per order';
}

/**
 * Build the cart line for a product + chosen variant.
 * cartKey keeps different pack sizes of the same product as separate cart lines.
 */
export function toCartItem(product, variant) {
  const v = variant || defaultVariant(product);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    image: product.thumb || product.image,
    bgColor: product.bgColor,
    category: product.category,
    variantId: v?.id ?? null,
    weight: v?.weight ?? product.weight,
    price: v?.price ?? product.price,
    mrp: v?.mrp ?? product.mrp,
    minQty: product.minOrderQty ?? null,
    maxQty: product.maxOrderQty ?? null,
    cartKey: v ? `${product.id}-${v.id}` : `${product.id}`,
  };
}

export const prettyCategory = (slug) =>
  (slug || '').split('-').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
