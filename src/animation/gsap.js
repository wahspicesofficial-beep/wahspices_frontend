// One place that registers GSAP plugins (gsap-core / gsap-react / gsap-scrolltrigger skills).
// Import gsap, ScrollTrigger, SplitText and useGSAP from here so registration always happens first.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

// Motion only for people who haven't asked their OS to reduce it. Use inside gsap.matchMedia().
export const MOTION_OK = '(prefers-reduced-motion: no-preference)';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Count a number up when it scrolls into view (or immediately with `immediate`).
 * Keeps prefix / suffix / decimals from the element's data attributes:
 *   <span data-count="99.99" data-decimals="2" data-suffix="%">99.99%</span>
 * The final text is already in the markup, so without JS / with reduced motion the real value shows.
 */
export function countUp(el, { delay = 0, duration = 1.6, immediate = false } = {}) {
  const target = parseFloat(el.dataset.count);
  if (!Number.isFinite(target)) return null;
  const decimals = Number(el.dataset.decimals || 0);
  const prefix = el.dataset.prefix || '';
  const suffix = el.dataset.suffix || '';
  const fmt = (v) => `${prefix}${v.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
  const state = { v: 0 };
  return gsap.to(state, {
    v: target,
    duration,
    delay,
    ease: 'power2.out',
    onStart: () => { el.textContent = fmt(0); },
    onUpdate: () => { el.textContent = fmt(state.v); },
    onComplete: () => { el.textContent = fmt(target); },
    scrollTrigger: immediate ? undefined : { trigger: el, start: 'top 90%', once: true },
  });
}

export { gsap, ScrollTrigger, SplitText, useGSAP };
