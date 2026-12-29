import { useEffect, useRef } from 'react';

/*
 * Canvas effects for festival themes. Loaded lazily (own chunk) only while a festival is on.
 * Every effect: pointer-events none, aria-hidden, DPR capped at 2, pauses when the tab is hidden or the
 * canvas is off-screen, and is never mounted when the visitor prefers reduced motion (FestivalLayer checks).
 *
 * A festival's `fx` (see festivals.js) picks one of these:
 *   { type: 'fireworks', colors? }
 *   { type: 'fall' | 'rise' | 'float', items: [emoji | shape], colors?, count?, speed?, size?, glow? }
 *   { type: 'kites', colors? }       { type: 'puff', colors }  (Holi gulal)      { type: 'rain' }
 * Shapes: 'petal', 'snow', 'confetti', 'star', 'balloon', 'dot', 'leaf', 'drop'. Anything else is drawn as text (emoji).
 */

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const SHAPES = new Set(['petal', 'snow', 'confetti', 'star', 'balloon', 'dot', 'leaf', 'drop']);
const DEFAULT_COLORS = ['#f5d06f', '#ff6b6b', '#7dd3fc', '#c4b5fd', '#ffffff', '#fca5a5', '#86efac'];

/** Sizes a canvas to its CSS box × DPR and keeps it in sync. Returns a cleanup. */
function fitCanvas(canvas, onResize) {
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    onResize?.(width, height);
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(canvas);
  return () => ro.disconnect();
}

/** Runs `frame(dt)` on rAF while the canvas is visible and the tab is active. Return false to stop. */
function runLoop(canvas, frame) {
  let raf = 0;
  let last = 0;
  let onScreen = true;
  let finished = false;
  const tick = (t) => {
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    if (frame(dt) === false) { raf = 0; finished = true; return; }
    raf = requestAnimationFrame(tick);
  };
  const start = () => { if (!finished && !raf && onScreen && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; onScreen ? start() : stop(); });
  io.observe(canvas);
  const vis = () => (document.hidden ? stop() : start());
  document.addEventListener('visibilitychange', vis);
  start();
  return () => { stop(); io.disconnect(); document.removeEventListener('visibilitychange', vis); };
}

/** Emoji are rasterised once into small canvases — drawing text every frame is slow. */
const emojiCache = new Map();
function emojiSprite(ch) {
  if (emojiCache.has(ch)) return emojiCache.get(ch);
  const c = document.createElement('canvas');
  c.width = 72; c.height = 72;
  const x = c.getContext('2d');
  x.font = '56px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(ch, 36, 40);
  emojiCache.set(ch, c);
  return c;
}

function drawShape(ctx, p, t) {
  const { size: s, color } = p;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  switch (p.item) {
    case 'petal':
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.35, s * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha *= 0.35; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(-s * 0.08, -s * 0.15, s * 0.1, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'leaf':
      ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.quadraticCurveTo(s * 0.5, 0, 0, s * 0.6); ctx.quadraticCurveTo(-s * 0.5, 0, 0, -s * 0.6); ctx.fill();
      break;
    case 'snow': {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.5);
      g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'confetti':
      ctx.fillRect(-s * 0.3, -s * 0.5, s * 0.6, s * Math.max(0.15, Math.abs(Math.cos(p.rot * 2))));
      break;
    case 'star': {
      const k = 0.55 + 0.45 * Math.sin(t * 3 + p.phase);
      ctx.globalAlpha *= k;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? s * 0.12 : s * 0.5;
        const a = (i / 8) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'balloon':
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.38, s * 0.48, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha *= 0.6; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, s * 0.48); ctx.quadraticCurveTo(s * 0.15, s * 0.9, 0, s * 1.3); ctx.stroke();
      ctx.globalAlpha /= 0.6; ctx.globalAlpha *= 0.4; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(-s * 0.13, -s * 0.18, s * 0.08, s * 0.14, -0.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'drop':
      ctx.lineWidth = 1.2; ctx.globalAlpha *= 0.55;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.5); ctx.lineTo(0, s * 0.5); ctx.stroke();
      break;
    default: // 'dot'
      ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2); ctx.fill();
  }
}

/** Generic particle field: things that fall (petals, snow), rise (diyas, lanterns, balloons) or float (stars). */
export function Particles({ items = ['dot'], mode = 'fall', colors = DEFAULT_COLORS, count, speed, size, glow = false, spin = true, className = '' }) {
  const ref = useRef(null);
  const key = JSON.stringify({ items, mode, colors, count, speed, size, glow, spin });
  useEffect(() => {
    const cfg = JSON.parse(key);
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let W = 0;
    let H = 0;
    const unfit = fitCanvas(canvas, (w, h) => { W = w; H = h; });
    const n = cfg.count || (W < 640 ? 22 : 38);
    const [vMin, vMax] = cfg.speed || (cfg.mode === 'float' ? [6, 16] : cfg.mode === 'rise' ? [28, 60] : [40, 90]);
    const [sMin, sMax] = cfg.size || [14, 26];
    const spawn = (initial) => {
      const item = pick(cfg.items);
      const p = {
        item, emoji: !SHAPES.has(item), color: pick(cfg.colors), size: rand(sMin, sMax),
        x: rand(0, W), y: 0, v: rand(vMin, vMax), sway: rand(10, 34), swaySpeed: rand(0.4, 1.2), phase: rand(0, 6.28),
        rot: rand(-0.5, 0.5), vr: cfg.spin ? rand(-1.2, 1.2) : 0, alpha: rand(0.75, 1),
      };
      if (p.item === 'drop') { p.v = rand(260, 420); p.sway = 0; p.vr = 0; p.rot = 0.18; }
      if (cfg.mode === 'fall') p.y = initial ? rand(-H, H) : rand(-80, -20);
      else if (cfg.mode === 'rise') p.y = initial ? rand(0, H * 1.4) : H + rand(20, 80);
      else { p.y = rand(0, H); p.life = rand(4, 9); p.age = initial ? rand(0, p.life) : 0; }
      if (p.emoji || p.item === 'balloon') p.vr *= 0.25;
      return p;
    };
    const parts = Array.from({ length: n }, () => spawn(true));
    let t = 0;
    const stopLoop = runLoop(canvas, (dt) => {
      t += dt;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        let fade = 1;
        if (cfg.mode === 'fall') { p.y += p.v * dt; if (p.y > H + 60) { parts[i] = spawn(false); continue; } }
        else if (cfg.mode === 'rise') {
          p.y -= p.v * dt;
          if (p.y < -60) { parts[i] = spawn(false); continue; }
          fade = Math.min(1, Math.max(0, p.y / (H * 0.35)));   // fade out near the top
        } else {
          p.age += dt; p.y -= p.v * dt * 0.3;
          if (p.age > p.life) { parts[i] = spawn(false); continue; }
          fade = Math.sin((p.age / p.life) * Math.PI);
        }
        p.rot += p.vr * dt;
        const x = p.x + Math.sin(t * p.swaySpeed + p.phase) * p.sway;
        ctx.save();
        ctx.translate(x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha * fade;
        if (cfg.glow) {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size * 1.3);
          g.addColorStop(0, 'rgba(255,190,80,0.45)'); g.addColorStop(1, 'rgba(255,190,80,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, p.size * 1.3, 0, Math.PI * 2); ctx.fill();
        }
        if (p.emoji) ctx.drawImage(emojiSprite(p.item), -p.size / 2, -p.size / 2, p.size, p.size);
        else drawShape(ctx, p, t);
        ctx.restore();
      }
    });
    return () => { stopLoop(); unfit(); };
  }, [key]);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}

/** Fireworks that fill their parent (hero). */
export function Fireworks({ colors = DEFAULT_COLORS, className = '' }) {
  const ref = useRef(null);
  const key = colors.join(',');
  useEffect(() => {
    const palette = key.split(',');
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let W = 0;
    let H = 0;
    const rockets = [];
    const sparks = [];
    let nextLaunch = 0.3;
    const unfit = fitCanvas(canvas, (w, h) => { W = w; H = h; });
    const launch = () => rockets.push({ x: rand(W * 0.12, W * 0.88), y: H + 10, vx: rand(-20, 20), vy: -rand(H * 0.95, H * 1.25), color: pick(palette) });
    const burst = (r) => {
      const n = W < 640 ? 46 : 72;
      const ring = Math.random() < 0.35;
      const second = pick(palette);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
        const sp = ring ? rand(150, 170) : rand(40, 190);
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(1.1, 1.8), age: 0,
          color: Math.random() < 0.3 ? second : r.color, size: rand(1.2, 2.4), twinkle: Math.random() < 0.4 });
      }
    };
    const stopLoop = runLoop(canvas, (dt) => {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      nextLaunch -= dt;
      if (nextLaunch <= 0 && rockets.length < 3) { launch(); nextLaunch = rand(0.7, 1.6); }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.vy += 260 * dt; r.x += r.vx * dt; r.y += r.vy * dt;
        ctx.fillStyle = r.color;
        ctx.beginPath(); ctx.arc(r.x, r.y, 1.8, 0, Math.PI * 2); ctx.fill();
        if (r.vy >= -40 || r.y < H * 0.12) { burst(r); rockets.splice(i, 1); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.age += dt;
        if (s.age >= s.life) { sparks.splice(i, 1); continue; }
        s.vx *= 0.985; s.vy = s.vy * 0.985 + 70 * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        const k = 1 - s.age / s.life;
        ctx.globalAlpha = s.twinkle ? k * (0.5 + 0.5 * Math.sin(s.age * 40)) : k;
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.size * (0.6 + 0.4 * k), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    });
    return () => { stopLoop(); unfit(); };
  }, [key]);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}

/** Kites drifting across the sky on swaying strings (Uttarayan, Basant, 15 August). */
export function Kites({ colors = ['#f97316', '#0ea5e9', '#facc15', '#ec4899', '#22c55e', '#a855f7'], className = '' }) {
  const ref = useRef(null);
  const key = colors.join(',');
  useEffect(() => {
    const palette = key.split(',');
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let W = 0;
    let H = 0;
    const unfit = fitCanvas(canvas, (w, h) => { W = w; H = h; });
    const n = W < 640 ? 5 : 9;
    const spawn = (initial) => ({
      x: initial ? rand(0, W) : -60, y: rand(H * 0.08, H * 0.6), v: rand(18, 42), size: rand(22, 40),
      c1: pick(palette), c2: pick(palette), phase: rand(0, 6.28), bob: rand(8, 22), tilt: rand(-0.25, 0.25),
    });
    const kites = Array.from({ length: n }, () => spawn(true));
    let t = 0;
    const stopLoop = runLoop(canvas, (dt) => {
      t += dt;
      ctx.clearRect(0, 0, W, H);
      kites.forEach((k, i) => {
        k.x += k.v * dt;
        if (k.x > W + 80) kites[i] = spawn(false);
        const y = k.y + Math.sin(t * 0.9 + k.phase) * k.bob;
        const s = k.size;
        const rot = k.tilt + Math.sin(t * 1.3 + k.phase) * 0.18;
        // string down to the ground-ish
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(k.x, y + s * 0.6);
        ctx.quadraticCurveTo(k.x - s * 2, y + H * 0.3, k.x - s * 4, H + 20); ctx.stroke();
        ctx.save(); ctx.translate(k.x, y); ctx.rotate(rot);
        ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.lineTo(s * 0.45, 0); ctx.lineTo(0, s * 0.6); ctx.lineTo(-s * 0.45, 0); ctx.closePath();
        ctx.fillStyle = k.c1; ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.lineTo(s * 0.45, 0); ctx.lineTo(0, 0); ctx.closePath();
        ctx.fillStyle = k.c2; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.lineTo(0, s * 0.6); ctx.moveTo(-s * 0.45, 0); ctx.lineTo(s * 0.45, 0); ctx.stroke();
        // tail
        ctx.strokeStyle = k.c2; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(0, s * 0.6);
        for (let j = 1; j <= 4; j++) ctx.lineTo(Math.sin(t * 4 + j + k.phase) * 4, s * 0.6 + j * 6);
        ctx.stroke();
        ctx.restore();
      });
    });
    return () => { stopLoop(); unfit(); };
  }, [key]);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}

/** Holi: soft clouds of gulal that puff up and drift away, plus a few flying colour specks. */
export function ColourPuffs({ colors = ['#ec4899', '#22c55e', '#facc15', '#8b5cf6', '#06b6d4', '#f97316'], className = '' }) {
  const ref = useRef(null);
  const key = colors.join(',');
  useEffect(() => {
    const palette = key.split(',');
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let W = 0;
    let H = 0;
    const unfit = fitCanvas(canvas, (w, h) => { W = w; H = h; });
    const puffs = [];
    const specks = [];
    let next = 0;
    const stopLoop = runLoop(canvas, (dt) => {
      ctx.clearRect(0, 0, W, H);
      next -= dt;
      if (next <= 0) {
        const color = pick(palette);
        const x = rand(W * 0.05, W * 0.95);
        const y = rand(H * 0.15, H * 0.9);
        puffs.push({ x, y, r: 0, max: rand(70, 150) * (W < 640 ? 0.7 : 1), age: 0, life: rand(2.2, 3.4), color });
        for (let i = 0; i < 26; i++) {
          const a = rand(0, Math.PI * 2);
          const sp = rand(60, 220);
          specks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: rand(0.8, 1.6), color, s: rand(1.5, 3.5) });
        }
        next = rand(0.6, 1.2);
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += dt;
        if (p.age > p.life) { puffs.splice(i, 1); continue; }
        const k = p.age / p.life;
        p.r = p.max * (1 - Math.pow(1 - Math.min(1, k * 2.2), 3));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, p.color + 'aa'); g.addColorStop(0.6, p.color + '55'); g.addColorStop(1, p.color + '00');
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y - k * 20, p.r, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = specks.length - 1; i >= 0; i--) {
        const s = specks[i];
        s.age += dt;
        if (s.age > s.life) { specks.splice(i, 1); continue; }
        s.vx *= 0.96; s.vy = s.vy * 0.96 + 40 * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        ctx.globalAlpha = 1 - s.age / s.life;
        ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
    return () => { stopLoop(); unfit(); };
  }, [key]);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}

/** One-off confetti shower over the whole viewport in the festival's colours, then calls onDone. */
export function Confetti({ duration = 4200, colors = ['#f5d06f', '#e0b040', '#fff1c1', '#ffffff', '#f8bc55'], emoji, onDone }) {
  const ref = useRef(null);
  const key = `${colors.join(',')}|${emoji || ''}`;
  useEffect(() => {
    const [cs, em] = key.split('|');
    const palette = cs.split(',');
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let W = 0;
    let H = 0;
    const unfit = fitCanvas(canvas, (w, h) => { W = w; H = h; });
    const count = W < 640 ? 90 : 160;
    const bits = Array.from({ length: count }, () => ({
      x: rand(0, W), y: rand(-H * 0.6, -10), vy: rand(90, 190), vx: rand(-30, 30),
      rot: rand(0, Math.PI * 2), vr: rand(-6, 6), w: rand(5, 9), h: rand(8, 14), color: pick(palette),
      sway: rand(0.8, 2), phase: rand(0, Math.PI * 2), emoji: em && Math.random() < 0.12,
    }));
    let elapsed = 0;
    const stopLoop = runLoop(canvas, (dt) => {
      elapsed += dt * 1000;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = elapsed > duration - 900 ? Math.max(0, (duration - elapsed) / 900) : 1;
      for (const b of bits) {
        b.y += b.vy * dt;
        b.x += b.vx * dt + Math.sin(elapsed / 1000 * b.sway + b.phase) * 0.6;
        b.rot += b.vr * dt;
        ctx.save();
        ctx.translate(b.x, b.y);
        if (b.emoji) { ctx.rotate(b.rot * 0.15); ctx.drawImage(emojiSprite(em), -12, -12, 24, 24); }
        else { ctx.rotate(b.rot); ctx.fillStyle = b.color; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.rot))); }
        ctx.restore();
      }
      if (elapsed >= duration) { onDone?.(); return false; }
      return true;
    });
    return () => { stopLoop(); unfit(); };
  }, [key, duration, onDone]);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />;
}

/** Picks the hero effect for a festival's `fx` config. */
export function HeroEffect({ fx = {}, className }) {
  switch (fx.type) {
    case 'fireworks': return <Fireworks colors={fx.colors} className={className} />;
    case 'kites': return <Kites colors={fx.colors} className={className} />;
    case 'puff': return <ColourPuffs colors={fx.colors} className={className} />;
    case 'rain': return <Particles items={['drop']} mode="fall" colors={['#dbeafe']} count={70} className={className} />;
    case 'fall':
    case 'rise':
    case 'float':
      return <Particles {...fx} mode={fx.type} className={className} />;
    default: return null;
  }
}
