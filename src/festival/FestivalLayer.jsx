import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import useFestival from '@/festival/useFestival';
import { FESTIVALS, fillYear, newYearMoment, nextOccurrence, istMidnight, fmtDate } from '@/festival/festivals';
import { prefersReducedMotion } from '@/animation/gsap';

const effects = () => import('@/festival/FestivalEffects');
const LazyHeroEffect = lazy(() => effects().then((m) => ({ default: m.HeroEffect })));
const LazyConfetti = lazy(() => effects().then((m) => ({ default: m.Confetti })));

const DISMISS_KEY = 'wah-festival-banner-closed';
const WELCOME_KEY = 'wah-festival-welcome-shown';
const ss = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
};

/** Re-colours the whole site by overriding the palette variables on <html> while a festival is on. */
function usePalette(active) {
  const palette = active?.colors ? active.festival.palette : null;
  const key = active?.festival.key;
  useEffect(() => {
    const root = document.documentElement;
    if (!key) return undefined;
    root.dataset.festival = key;
    const entries = Object.entries(palette || {});
    entries.forEach(([k, v]) => root.style.setProperty(k, v));
    return () => {
      delete root.dataset.festival;
      entries.forEach(([k]) => root.style.removeProperty(k));
    };
  }, [key, palette]);
}

function useCountdown(target) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);
  if (!target) return null;
  const ms = target - now;
  if (ms <= 0) return { done: true };
  const s = Math.floor(ms / 1000);
  return { done: false, d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

const pad = (n) => String(n).padStart(2, '0');

function Countdown({ c }) {
  const cells = [[c.d, 'din'], [c.h, 'ghante'], [c.m, 'min'], [c.s, 'sec']].filter(([v], i) => i > 0 || v > 0);
  return (
    <span className="inline-flex items-center gap-1 tabular-nums" aria-live="off">
      {cells.map(([v, label], i) => (
        <span key={label} className="inline-flex items-baseline gap-0.5">
          {i > 0 && <span className="text-white/40 mx-0.5">:</span>}
          <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-bold text-brand-orange-light">{pad(v)}</span>
          <span className="text-[10px] text-white/60 hidden sm:inline">{label}</span>
        </span>
      ))}
    </span>
  );
}

/** When does this festival start (for the countdown)? New Year counts to midnight IST; others to their first day. */
function useFestivalTarget(festival, extra) {
  return useMemo(() => {
    if (festival.countdown === 'newyear') return newYearMoment().getTime();
    const occ = nextOccurrence(festival, new Date(), extra);
    return occ && !occ.ongoing ? istMidnight(occ.from).getTime() : null;
  }, [festival, extra]);
}

/** Strip above the header: greeting, optional coupon, countdown. Dismissible for the session. */
function FestivalBanner({ active }) {
  const { festival, extra } = active;
  const [closed, setClosed] = useState(() => ss.get(DISMISS_KEY) === festival.key);
  const target = useFestivalTarget(festival, extra);
  const countdown = useCountdown(target);
  if (closed) return null;
  const text = fillYear(extra.bannerText || festival.banner);
  const coupon = String(extra.couponCode || '').trim();

  return (
    <div className="festival-banner relative overflow-hidden bg-gradient-to-r from-brand-green-dark via-brand-green to-brand-green-dark text-white">
      <div className="festival-shine pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="container-custom relative flex flex-wrap items-center justify-center gap-x-4 gap-y-1 py-2 pr-10 text-center text-xs sm:text-sm font-body">
        <span className="font-semibold">
          <span className="mr-1.5" aria-hidden="true">{festival.emoji}</span>{text}
        </span>
        {coupon && (
          <Link to="/products" className="rounded-full border border-brand-orange/60 bg-brand-orange/15 px-2.5 py-0.5 font-bold tracking-wide text-brand-orange-light hover:bg-brand-orange/25">
            Code: {coupon}
          </Link>
        )}
        {countdown && !countdown.done && (
          <span className="inline-flex items-center gap-2 text-white/80">
            <span className="hidden md:inline">{festival.countdown === 'newyear' ? 'Naya saal aane mein' : `${festival.name} mein`}</span>
            <Countdown c={countdown} />
          </span>
        )}
        {countdown?.done && festival.countdown === 'newyear' && <span className="font-bold text-brand-orange-light">Happy New Year {new Date().getFullYear()}! 🎉</span>}
      </div>
      <button
        type="button"
        onClick={() => { ss.set(DISMISS_KEY, festival.key); setClosed(true); }}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
        aria-label="Banner band karein"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

/** Floating bar while previewing (?festival=key): step through every theme, or exit. Never shown to normal visitors. */
function PreviewBar({ festival }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const i = FESTIVALS.findIndex((f) => f.key === festival.key);
  const go = (key) => {
    try { sessionStorage.removeItem(WELCOME_KEY); sessionStorage.removeItem(DISMISS_KEY); } catch { /* ignore */ }
    navigate(`${pathname}?festival=${key}`, { replace: true });
  };
  const prev = FESTIVALS[(i - 1 + FESTIVALS.length) % FESTIVALS.length];
  const next = FESTIVALS[(i + 1) % FESTIVALS.length];
  const occ = nextOccurrence(festival);
  return (
    <div className="fixed bottom-4 left-1/2 z-[70] flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/15 bg-gray-900/90 p-2 text-white shadow-2xl backdrop-blur">
      <button type="button" onClick={() => go(prev.key)} className="rounded-xl p-2 hover:bg-white/10" aria-label={`Pichhla: ${prev.name}`}><ChevronLeft className="h-5 w-5" /></button>
      <div className="min-w-0 flex-1 text-center">
        <div className="flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-wider text-white/50"><Eye className="h-3 w-3" /> Preview {i + 1}/{FESTIVALS.length}</div>
        <div className="truncate text-sm font-bold">{festival.emoji} {festival.name}</div>
        <div className="truncate text-[11px] text-white/60">{festival.region}{occ ? ` · ${fmtDate(occ.from)}${festival.approx ? ' (approx)' : ''}` : ''}</div>
      </div>
      <button type="button" onClick={() => go(next.key)} className="rounded-xl p-2 hover:bg-white/10" aria-label={`Agla: ${next.name}`}><ChevronRight className="h-5 w-5" /></button>
      <button type="button" onClick={() => go('off')} className="rounded-xl px-2.5 py-2 text-xs font-semibold text-white/70 hover:bg-white/10 hover:text-white">Band</button>
    </div>
  );
}

/** Mounted once in the public layout (above the header). */
export default function FestivalLayer() {
  const active = useFestival();
  usePalette(active);
  const key = active?.festival.key;
  const motionOk = !prefersReducedMotion();
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    setWelcome(false);
    if (!key || !active?.effects || !motionOk) return undefined;
    if (ss.get(WELCOME_KEY) === key) return undefined;
    const t = setTimeout(() => { ss.set(WELCOME_KEY, key); setWelcome(true); }, 900);
    return () => clearTimeout(t);
  }, [key, active?.effects, motionOk]);
  const done = useCallback(() => setWelcome(false), []);

  if (!active) return null;
  const f = active.festival;
  const confettiColors = [...new Set([f.colors[1], ...(f.fx?.colors || []), '#ffffff'])].filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 6);
  return (
    <>
      {active.banner && <FestivalBanner key={key} active={active} />}
      {welcome && <Suspense fallback={null}><LazyConfetti key={key} colors={confettiColors} emoji={f.emoji} onDone={done} /></Suspense>}
      {active.preview && <PreviewBar festival={f} />}
    </>
  );
}

/** Home hero add-on: the festival's animation behind the hero content. Render inside the hero <section>. */
export function FestivalHeroEffect() {
  const active = useFestival();
  if (!active?.effects || prefersReducedMotion()) return null;
  return (
    <Suspense fallback={null}>
      <LazyHeroEffect key={active.festival.key} fx={active.festival.fx} className="z-[1]" />
    </Suspense>
  );
}

/** Home hero badge: replaces the default badge while a festival is on. */
export function FestivalHeroBadge() {
  const active = useFestival();
  return (
    <AnimatePresence mode="wait">
      {active && (
        <motion.div
          key={active.festival.key}
          initial={{ opacity: 0, y: -20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ delay: 0.15, type: 'spring', stiffness: 220, damping: 18 }}
          className="festival-badge inline-flex max-w-full items-center gap-2 rounded-full border border-brand-orange/50 bg-brand-green-dark/40 px-5 py-2 mb-8 backdrop-blur-sm"
        >
          <motion.span
            className="text-lg"
            animate={{ rotate: [0, -12, 12, -6, 0], scale: [1, 1.15, 1] }}
            transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.4 }}
            aria-hidden="true"
          >
            {active.festival.emoji}
          </motion.span>
          <span className="festival-gold-text truncate text-sm font-body font-bold tracking-wide">{fillYear(active.festival.badge)}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export { useFestival };
