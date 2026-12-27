import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/animation/gsap';

// three.js + R3F live in their own chunk, fetched only when this decides 3D is worth it
const SpiceField3D = lazy(() => import('@/components/three/SpiceField3D'));

/** WebGL available, motion allowed, not on data-saver, not a very low-end device. */
function canUse3D() {
  if (typeof window === 'undefined' || prefersReducedMotion()) return false;
  const nav = navigator;
  if (nav.connection?.saveData) return false;
  if ((nav.deviceMemory ?? 8) < 4 || (nav.hardwareConcurrency ?? 8) < 4) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

/** A failed WebGL context / chunk must never take the hero down — just show nothing. */
class Quiet extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { /* decorative only */ }
  render() { return this.state.failed ? null : this.props.children; }
}

/**
 * Decorative 3D spice layer for the hero. Mounts after the page is idle (the hero photo stays the LCP),
 * renders only while the hero is on screen and the tab is visible, fades in once the first frame is ready.
 */
export default function HeroSpices() {
  const wrap = useRef(null);
  const pointer = useRef({ x: 0, y: 0 });
  const [show, setShow] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [density] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 768 ? 0.5 : 1));

  useEffect(() => {
    if (!canUse3D()) return undefined;
    const go = () => setShow(true);
    const id = window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 2500 }) : window.setTimeout(go, 1200);
    return () => (window.cancelIdleCallback ? window.cancelIdleCallback(id) : window.clearTimeout(id));
  }, []);

  useEffect(() => {
    if (!show || !wrap.current) return undefined;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { rootMargin: '100px' });
    io.observe(wrap.current);
    const vis = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', vis);
    const move = (e) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); window.removeEventListener('pointermove', move); };
  }, [show]);

  return (
    <div
      ref={wrap}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 transition-opacity duration-[1200ms]"
      style={{ opacity: ready ? 1 : 0 }}
    >
      {show && (
        <Quiet>
          <Suspense fallback={null}>
            <SpiceField3D active={onScreen && tabVisible} density={density} pointer={pointer} onReady={() => setReady(true)} />
          </Suspense>
        </Quiet>
      )}
    </div>
  );
}
