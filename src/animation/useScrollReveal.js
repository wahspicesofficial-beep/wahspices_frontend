import { useEffect } from 'react';
import { gsap, ScrollTrigger, SplitText, prefersReducedMotion, countUp } from '@/animation/gsap';

const SELECTOR = '[data-reveal],[data-split],[data-count]:not([data-hero-count]),[data-parallax]';

/**
 * Site-wide declarative scroll animations (GSAP + ScrollTrigger + SplitText). Mounted once on <main>; any page
 * opts in with attributes only — including content that renders later (lazy pages, API data):
 *   data-reveal                    → fades / rises in when it scrolls into view (neighbours are staggered)
 *   data-reveal="left|right|scale" → entrance variant
 *   data-split                     → heading whose words rise out of a mask
 *   data-count="25"                → counts up on enter (data-suffix / data-prefix / data-decimals)
 *   data-parallax="0.15"           → drifts with scroll
 *
 * With "reduce motion" nothing is set up at all. Hidden start states are applied by GSAP (never CSS), so content
 * is visible if JS fails. Everything is reverted when `routeKey` changes (new page) or on unmount.
 * Don't put data-split on headings using background-clip text (.text-gradient) — split words can't inherit it.
 */
export default function useScrollReveal(rootRef, routeKey) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {}, root);
    const done = new WeakSet();
    let pending = [];
    let flushTimer = 0;
    let refreshTimer = 0;

    const fromVars = (el) => {
      const v = el.dataset.reveal;
      if (v === 'left') return { autoAlpha: 0, x: -36 };
      if (v === 'right') return { autoAlpha: 0, x: 36 };
      if (v === 'scale') return { autoAlpha: 0, scale: 0.92 };
      return { autoAlpha: 0, y: 32 };
    };

    const setup = () => {
      flushTimer = 0;
      const fresh = pending.filter((el) => el.isConnected && !done.has(el));
      pending = [];
      if (!fresh.length) return;
      fresh.forEach((el) => done.add(el));
      ctx.add(() => {
        const reveals = fresh.filter((el) => el.hasAttribute('data-reveal'));
        reveals.forEach((el) => gsap.set(el, fromVars(el)));
        if (reveals.length) {
          ScrollTrigger.batch(reveals, {
            start: 'top 90%',
            once: true,
            interval: 0.12,
            onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, x: 0, y: 0, scale: 1, duration: 0.8, ease: 'power3.out', stagger: 0.09, overwrite: true }),
          });
        }
        fresh.filter((el) => el.hasAttribute('data-split')).forEach((el) => {
          const split = SplitText.create(el, { type: 'words', mask: 'words', wordsClass: 'split-word', aria: 'auto' });
          gsap.from(split.words, {
            yPercent: 115, duration: 0.9, ease: 'power4.out', stagger: 0.06,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          });
        });
        fresh.filter((el) => el.matches('[data-count]:not([data-hero-count])')).forEach((el) => countUp(el));
        fresh.filter((el) => el.hasAttribute('data-parallax')).forEach((el) => {
          const amount = parseFloat(el.dataset.parallax) || 0.15;
          gsap.fromTo(el, { yPercent: -amount * 50 }, {
            yPercent: amount * 50, ease: 'none',
            scrollTrigger: { trigger: el.parentElement || el, start: 'top bottom', end: 'bottom top', scrub: true },
          });
        });
      });
      // images / fonts arriving shift trigger points — recompute once things settle
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 500);
    };

    const collect = (node) => {
      if (!(node instanceof Element)) return;
      if (node.matches(SELECTOR)) pending.push(node);
      node.querySelectorAll(SELECTOR).forEach((el) => pending.push(el));
      if (!flushTimer) flushTimer = setTimeout(setup, 60);   // batch bursts of DOM changes (one React commit)
    };

    collect(root);
    const mo = new MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach(collect)));
    mo.observe(root, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      clearTimeout(flushTimer);
      clearTimeout(refreshTimer);
      ctx.revert();   // kills triggers, reverts SplitText + inline styles
    };
  }, [rootRef, routeKey]);
}
