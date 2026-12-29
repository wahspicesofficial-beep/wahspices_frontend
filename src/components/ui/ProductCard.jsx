import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingCart, Star, MapPin, Check } from 'lucide-react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, useMotionTemplate, useReducedMotion } from 'framer-motion';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addItem, cartQtyOfProduct } from '@/store/slices/cartSlice';
import { toggleWishlistItem } from '@/store/slices/wishlistSlice';
import toast from 'react-hot-toast';
import { defaultVariant, toCartItem, isPurchasable, qtyLimits } from '@/utils/product';
import { applyLive } from '@/store/liveCatalog';

export default function ProductCard({ product: initial }) {
  // Live catalog: the latest pushed price / stock for this product wins over the copy this card was given
  // (works for every list — redux, Home showcase cache, regions… — because they all render ProductCard).
  const live = useAppSelector((s) => s.products.live[initial.id]);
  const product = live ? applyLive(initial, live) : initial;
  const [isHovered, setIsHovered] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimer = useRef(null);

  // ── 3D tilt + light sheen that follow the mouse (framer-motion springs; mouse only, never on touch) ──
  const reduce = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const spring = { stiffness: 220, damping: 20, mass: 0.6 };
  const rotateX = useSpring(useTransform(py, [0, 1], [6, -6]), spring);
  const rotateY = useSpring(useTransform(px, [0, 1], [-7, 7]), spring);
  const sheenX = useTransform(px, (v) => `${v * 100}%`);
  const sheenY = useTransform(py, (v) => `${v * 100}%`);
  const sheen = useMotionTemplate`radial-gradient(260px circle at ${sheenX} ${sheenY}, rgba(255,255,255,0.38), transparent 60%)`;
  const onPointerMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const resetTilt = () => { px.set(0.5); py.set(0.5); };
  const dispatch = useAppDispatch();
  const wishlistItems = useAppSelector((s) => s.wishlist.items);
  const wishlisted = wishlistItems.some((i) => i.id === product.id);
  const inCart = useAppSelector((s) => cartQtyOfProduct(s.cart.items, product.id));

  const variant = defaultVariant(product);
  const price = variant?.price ?? product.price;
  const mrp = variant?.mrp ?? product.mrp;
  const weight = variant?.weight ?? product.weight;
  const sizeCount = product.variants?.length || 0;
  const outOfStock = !isPurchasable(product);
  const [imgSrc, setImgSrc] = useState(product.thumb || product.image);
  // Image failures are often temporary (API restarting, flaky network): thumb → full image → retry a few
  // times with back-off, and once more when the tab regains focus or the network comes back.
  const retries = useRef(0);
  const retryTimer = useRef(null);
  const original = product.thumb || product.image;
  useEffect(() => { retries.current = 0; setImgSrc(original); }, [original]);
  useEffect(() => () => { clearTimeout(retryTimer.current); clearTimeout(addedTimer.current); }, []);
  useEffect(() => {
    if (imgSrc || !original) return undefined;
    const again = () => { retries.current = 0; setImgSrc(original); };
    window.addEventListener('online', again);
    window.addEventListener('focus', again);
    return () => { window.removeEventListener('online', again); window.removeEventListener('focus', again); };
  }, [imgSrc, original]);
  const handleImgError = () => {
    const base = (imgSrc || '').split('?')[0];
    if (product.image && base !== product.image.split('?')[0] && retries.current === 0) { setImgSrc(product.image); return; }
    if (retries.current < 3) {
      retries.current += 1;
      const n = retries.current;
      setImgSrc(null);
      retryTimer.current = setTimeout(() => setImgSrc(`${original}${original.includes('?') ? '&' : '?'}retry=${n}`), 1500 * n);
      return;
    }
    setImgSrc(null);
  };

  const handleAddToCart = (e) => {
    e.preventDefault();
    if (outOfStock) return;
    const limits = qtyLimits(product);
    if (inCart >= limits.max) {
      toast.error(`You can order at most ${limits.max} of ${product.name} at a time`, { style: { borderRadius: '12px', fontFamily: 'Poppins, sans-serif' } });
      return;
    }
    const firstMin = inCart === 0 && limits.hasMin ? limits.min : 0;
    dispatch(addItem(toCartItem(product, variant)));
    setJustAdded(true);
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setJustAdded(false), 1400);
    toast.success(firstMin ? `${firstMin} × ${product.name}${weight ? ` (${weight})` : ''} added — minimum order is ${firstMin}` : `${product.name}${weight ? ` (${weight})` : ''} added to cart!`, {
      icon: '🛒',
      style: { borderRadius: '12px', fontFamily: 'Poppins, sans-serif' },
    });
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    dispatch(toggleWishlistItem(product));
    toast.success(wishlisted ? 'Removed from wishlist' : `${product.name} added to wishlist!`, {
      icon: wishlisted ? '💔' : '❤️',
      style: { borderRadius: '12px', fontFamily: 'Poppins, sans-serif' },
    });
  };

  const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  // briefly highlight the price when it changes live
  const lastPrice = useRef(price);
  const [priceFlash, setPriceFlash] = useState(false);
  useEffect(() => {
    if (lastPrice.current === price) return undefined;
    lastPrice.current = price;
    setPriceFlash(true);
    const t = setTimeout(() => setPriceFlash(false), 1600);
    return () => clearTimeout(t);
  }, [price]);

  return (
    <Link to={`/product/${product.slug}`} className="block [perspective:900px]">
      <motion.div
        className="relative bg-white rounded-2xl shadow-card hover:shadow-card-hover transition-shadow duration-300 overflow-hidden cursor-pointer"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => { setIsHovered(false); resetTilt(); }}
        onPointerMove={onPointerMove}
        style={reduce ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        whileHover={reduce ? undefined : { y: -6 }}
        whileTap={{ scale: 0.985 }}
        transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      >
        {/* light sheen that follows the cursor */}
        {!reduce && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 rounded-2xl mix-blend-soft-light transition-opacity duration-300"
            style={{ background: sheen, opacity: isHovered ? 1 : 0 }}
          />
        )}
        <div
          className={`relative flex items-center justify-center overflow-hidden ${imgSrc ? 'aspect-[4/5]' : 'h-52'}`}
          style={{ backgroundColor: imgSrc ? '#f5efe3' : (product.bgColor || '#1a5c2e') }}
        >
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={product.name}
              loading="lazy"
              decoding="async"
              onError={handleImgError}
              className="w-full h-full object-contain transition-transform duration-300"
              style={{ transform: isHovered ? 'scale(1.05)' : 'scale(1)' }}
            />
          ) : (
            <>
              <div className="absolute w-36 h-36 bg-white/5 rounded-full -top-10 -right-10" />
              <div className="absolute w-24 h-24 bg-white/5 rounded-full -bottom-6 -left-6" />
              <div
                className="relative z-10 flex flex-col items-center gap-2 transition-transform duration-300"
                style={{ transform: isHovered ? 'scale(1.08)' : 'scale(1)' }}
              >
                <div className="w-20 h-28 bg-white/10 backdrop-blur-sm rounded-xl border-2 border-white/25 flex flex-col items-center justify-center p-2 shadow-lg">
                  <img loading="lazy" decoding="async" src="/wah_logo.jpg" width="860" height="512" alt="Wah Spices" className="w-14 h-10 object-contain rounded" />
                  <div className="w-8 h-px bg-white/40 mb-1" />
                  <div className="text-white/90 font-body text-center text-[10px] leading-tight font-medium">{product.name}</div>
                  <div className="mt-2 text-white/50 text-[9px] font-body">{weight}</div>
                </div>
              </div>
            </>
          )}

          <div className="absolute top-2.5 left-2.5 z-[1] flex flex-col items-start gap-1.5">
            {outOfStock && (
              <span className="bg-gray-800/85 text-white inline-flex items-center whitespace-nowrap text-[10px] leading-none font-body font-bold tracking-wide px-2.5 py-1 rounded-full shadow-sm">
                Out of stock
              </span>
            )}
            {discount > 0 && (
              <span className="bg-brand-red text-white inline-flex items-center whitespace-nowrap text-[10px] leading-none font-body font-bold tracking-wide px-2.5 py-1 rounded-full shadow-sm">
                {discount}% OFF
              </span>
            )}
            {product.badge && (
              <span className="bg-brand-green text-white inline-flex items-center whitespace-nowrap text-[10px] leading-none font-body font-bold tracking-wide px-2.5 py-1 rounded-full shadow-sm">
                {product.badge}
              </span>
            )}
          </div>

          <motion.button
            type="button"
            onClick={handleWishlist}
            whileTap={{ scale: 0.8 }}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={wishlisted}
            className={`absolute top-2.5 right-2.5 z-30 w-7 h-7 rounded-full flex items-center justify-center transition-colors duration-200 shadow ${
              wishlisted ? 'bg-brand-red text-white' : 'bg-white/85 text-gray-400 hover:text-brand-red hover:bg-white'
            }`}
          >
            {/* heart pops when it changes */}
            <motion.span
              key={wishlisted ? 'on' : 'off'}
              initial={{ scale: 0.4 }}
              animate={{ scale: wishlisted ? [1.45, 1] : 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 14 }}
              className="flex"
            >
              <Heart className="w-3.5 h-3.5" fill={wishlisted ? 'currentColor' : 'none'} />
            </motion.span>
          </motion.button>

          {product.state && (
            <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 bg-black/35 backdrop-blur-sm text-white text-[10px] font-body px-2 py-0.5 rounded-full">
              <MapPin className="w-2.5 h-2.5 flex-shrink-0" />
              <span className="truncate max-w-[80px]">{product.state}</span>
            </div>
          )}
        </div>

        <div className="p-3.5">
          <h3 className="font-body font-semibold text-gray-800 text-sm mb-0.5 truncate">{product.name}</h3>
          {weight && (
            <p className="text-[11px] text-gray-500 font-body mb-1">
              {weight}{sizeCount > 1 && <span className="text-brand-green font-medium"> · +{sizeCount - 1} more size{sizeCount > 2 ? 's' : ''}</span>}
            </p>
          )}

          {product.stateLabel && (
            <p className="text-[11px] text-gray-400 font-body mb-2 truncate">{product.stateLabel}</p>
          )}

          <div className="flex items-center gap-1 mb-3 min-h-[14px]">
            {Number(product.reviews) > 0 ? (
              <>
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className="w-2.5 h-2.5"
                      fill={i < Math.floor(product.rating || 0) ? '#f5a623' : 'none'}
                      stroke={i < Math.floor(product.rating || 0) ? '#f5a623' : '#e5e7eb'}
                    />
                  ))}
                </div>
                <span className="text-[10px] text-gray-400 font-body">
                  ({product.reviews >= 1000 ? `${(product.reviews / 1000).toFixed(1)}k` : product.reviews})
                </span>
              </>
            ) : (
              <span className="text-[10px] text-gray-400 font-body">No reviews yet</span>
            )}
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-baseline gap-1.5">
              <span className={`font-body font-bold text-base rounded px-0.5 -mx-0.5 transition-colors duration-500 ${priceFlash ? 'bg-brand-orange/20 text-brand-orange' : 'text-brand-green'}`}>₹{price}</span>
              {mrp > price && <span className="font-body text-xs text-gray-400 line-through">₹{mrp}</span>}
            </div>

            <motion.button
              type="button"
              onClick={handleAddToCart}
              disabled={outOfStock}
              whileTap={outOfStock ? undefined : { scale: 0.88 }}
              className="relative z-30 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-body font-semibold transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: (isHovered || justAdded) && !outOfStock ? 'rgb(var(--brand-green))' : 'rgb(var(--brand-green) / 0.08)', color: (isHovered || justAdded) && !outOfStock ? '#fff' : 'rgb(var(--brand-green))' }}
            >
              {/* cart icon flips to a tick for a moment after adding */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={justAdded ? 'added' : 'add'}
                  initial={{ y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -8, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="flex items-center gap-1"
                >
                  {justAdded ? <Check className="w-3 h-3" /> : <ShoppingCart className="w-3 h-3" />}
                  {outOfStock ? 'Out of stock' : justAdded ? 'Added' : 'Add'}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </motion.div>
    </Link>
  );
}
