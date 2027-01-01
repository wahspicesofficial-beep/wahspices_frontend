import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';

const ROTATE_MS = 5000;
const perViewFor = (w) => (w >= 1024 ? 3 : w >= 640 ? 2 : 1);

function usePerView() {
  const [n, setN] = useState(() => (typeof window === 'undefined' ? 3 : perViewFor(window.innerWidth)));
  useEffect(() => {
    const on = () => setN(perViewFor(window.innerWidth));
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return n;
}

function useReducedMotion() {
  const [r, setR] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;
    const on = () => setR(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return r;
}

function TestimonialCard({ t }) {
  return (
    <div className="h-full flex flex-col bg-white/10 backdrop-blur-sm rounded-2xl p-6 border border-white/10 hover:bg-white/15 transition-all">
      <div className="flex gap-1 mb-3">
        {[...Array(t.rating)].map((_, j) => (
          <Star key={j} className="w-4 h-4 text-brand-orange" fill="currentColor" />
        ))}
      </div>
      <p className="text-green-100 font-body text-sm leading-relaxed mb-5 flex-1">&quot;{t.text}&quot;</p>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-brand-orange/30 flex items-center justify-center text-white font-body font-bold text-sm flex-shrink-0">
            {t.initial}
          </div>
          <div>
            <div className="font-body font-bold text-white text-sm">{t.name}</div>
            <div className="text-green-400 text-xs font-body">{t.city}</div>
          </div>
        </div>
        {t.product ? (
          <span className="text-[10px] bg-brand-orange/20 text-brand-orange font-body font-semibold px-2 py-1 rounded-full">
            {t.product}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Home "What Our Customers Say": the admin-approved featured testimonials as an auto-rotating carousel,
 * mirroring the Regional Flavours section. Advances one card every 5 s; pauses while hovered / focused,
 * while the tab is hidden and for reduced-motion users; arrows, dots and swipe for manual control.
 * When there are no more cards than fit on screen it just renders them side by side (no controls).
 */
function TestimonialsCarousel({ testimonials }) {
  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [hidden, setHidden] = useState(typeof document !== 'undefined' && document.hidden);
  const perView = usePerView();
  const reduced = useReducedMotion();
  const touch = useRef(null);

  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  const count = testimonials?.length || 0;
  const positions = Math.max(1, count - perView + 1);
  const pos = Math.min(index, positions - 1);
  const go = useCallback((i) => setIndex(((i % positions) + positions) % positions), [positions]);

  useEffect(() => {
    if (positions < 2 || hover || focus || hidden || reduced) return undefined;
    const t = setTimeout(() => go(pos + 1), ROTATE_MS);
    return () => clearTimeout(t);
  }, [pos, positions, hover, focus, hidden, reduced, go]);

  if (!count) return null;

  const onTouchStart = (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e) => {
    const t = touch.current; touch.current = null;
    if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x;
    const dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(pos + (dx < 0 ? 1 : -1));
  };

  return (
    <div
      className="relative"
      role="region"
      aria-roledescription="carousel"
      aria-label="Customer testimonials"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false); }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="overflow-hidden -mx-2 py-3">
        <div
          className="flex items-stretch"
          style={{
            transform: `translateX(-${(pos * 100) / perView}%)`,
            transition: reduced ? 'none' : 'transform 650ms cubic-bezier(.22,.61,.36,1)',
          }}
        >
          {testimonials.map((t, i) => {
            const visible = i >= pos && i < pos + perView;
            return (
              <div
                key={t.id ?? `${t.name}-${i}`}
                className="shrink-0 px-2"
                style={{ width: `${100 / perView}%` }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}: ${t.name}`}
                aria-hidden={!visible}
              >
                <TestimonialCard t={t} />
              </div>
            );
          })}
        </div>
      </div>

      {positions > 1 && (
        <>
          <button type="button" onClick={() => go(pos - 1)} aria-label="Previous testimonials"
            className="hidden sm:flex absolute -left-3 lg:-left-5 top-[42%] -translate-y-1/2 z-10 w-10 h-10 items-center justify-center rounded-full bg-white shadow-lg border border-gray-100 text-gray-700 hover:text-brand-green hover:scale-105 transition">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => go(pos + 1)} aria-label="Next testimonials"
            className="hidden sm:flex absolute -right-3 lg:-right-5 top-[42%] -translate-y-1/2 z-10 w-10 h-10 items-center justify-center rounded-full bg-white shadow-lg border border-gray-100 text-gray-700 hover:text-brand-green hover:scale-105 transition">
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="flex justify-center gap-1.5 mt-6" role="tablist" aria-label="Choose testimonials">
            {Array.from({ length: positions }).map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === pos}
                aria-label={`Show testimonial ${i + 1}`}
                onClick={() => go(i)}
                className={`h-2 rounded-full transition-all duration-300 ${i === pos ? 'w-6 bg-brand-orange' : 'w-2 bg-white/30 hover:bg-white/50'}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default memo(TestimonialsCarousel);
