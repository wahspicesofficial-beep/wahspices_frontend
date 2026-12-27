import { motion, useMotionValue, useSpring, useTransform, useMotionTemplate, useReducedMotion } from 'framer-motion';

/**
 * 3D tilt + moving highlight that follows the mouse (framer-motion springs). Touch and "reduce motion" get a
 * plain, still box. Wrap any block: <Tilt className="rounded-3xl …">…</Tilt>
 */
export default function Tilt({ children, className = '', style, max = 8, glare = true, ...rest }) {
  const reduce = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const spring = { stiffness: 180, damping: 18, mass: 0.7 };
  const rotateX = useSpring(useTransform(py, [0, 1], [max, -max]), spring);
  const rotateY = useSpring(useTransform(px, [0, 1], [-max, max]), spring);
  const gx = useTransform(px, (v) => `${v * 100}%`);
  const gy = useTransform(py, (v) => `${v * 100}%`);
  const light = useMotionTemplate`radial-gradient(420px circle at ${gx} ${gy}, rgba(255,255,255,0.35), transparent 55%)`;
  const glareOpacity = useSpring(0, { stiffness: 200, damping: 25 });

  if (reduce) return <div className={className} style={style} {...rest}>{children}</div>;

  return (
    <div className="[perspective:1000px]">
      <motion.div
        {...rest}
        className={`relative ${className}`}
        style={{ ...style, rotateX, rotateY, transformStyle: 'preserve-3d' }}
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse') return;
          const r = e.currentTarget.getBoundingClientRect();
          px.set((e.clientX - r.left) / r.width);
          py.set((e.clientY - r.top) / r.height);
          glareOpacity.set(1);
        }}
        onPointerLeave={() => { px.set(0.5); py.set(0.5); glareOpacity.set(0); }}
      >
        {children}
        {glare && (
          <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ background: light, opacity: glareOpacity }} />
        )}
      </motion.div>
    </div>
  );
}
