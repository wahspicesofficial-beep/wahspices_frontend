// Floating 3D spices for the home hero (three.js + React Three Fiber, see threejs-react-three-fiber skill).
// Loaded lazily by HeroSpices only on capable devices, so three.js never sits in the main bundle.
import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/* ── Geometries: simple primitives shaped like the real thing (no model files to download) ── */
function starAnise() {
  const s = new THREE.Shape();
  const points = 8, outer = 0.34, inner = 0.13;
  for (let i = 0; i <= points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 1 });
  g.center();
  return g;
}

const SPICES = [
  // name         geometry factory                                                     colour     count  scale range
  { key: 'pepper', geo: () => new THREE.IcosahedronGeometry(0.16, 1), color: '#2a1b12', rough: 0.95, count: 22, scale: [0.8, 1.25] },
  { key: 'cardamom', geo: () => { const g = new THREE.SphereGeometry(0.14, 12, 10); g.scale(1, 1.9, 1); return g; }, color: '#8db35a', rough: 0.7, count: 14, scale: [0.85, 1.2] },
  { key: 'anise', geo: starAnise, color: '#7a3d1d', rough: 0.8, count: 8, scale: [0.8, 1.15] },
  { key: 'chilli', geo: () => new THREE.TetrahedronGeometry(0.13, 0), color: '#d0391f', rough: 0.55, count: 20, scale: [0.6, 1.2] },
  { key: 'cumin', geo: () => new THREE.CapsuleGeometry(0.035, 0.2, 3, 6), color: '#b3864d', rough: 0.85, count: 26, scale: [0.9, 1.3] },
];

const rand = (a, b) => a + Math.random() * (b - a);
const BOX = { x: 9.5, yMin: -6, yMax: 6 };

function seeds(count) {
  return Array.from({ length: count }, () => {
    let x = rand(-BOX.x, BOX.x), y = rand(BOX.yMin, BOX.yMax), z = rand(-5, 2);
    // Keep the copy readable: spices drift upward through the whole height, so the central column (where the
    // headline, text, stats and buttons sit) is kept clear — pieces there move to the sides; a few stay, tiny and
    // far back, just for depth.
    if (Math.abs(x) < 3.6) {
      if (Math.random() < 0.15) z = rand(-11, -8);
      else x = Math.sign(x || 1) * rand(3.6, BOX.x);
    }
    return {
      x, y, z,
      rx: rand(0, Math.PI * 2), ry: rand(0, Math.PI * 2), rz: rand(0, Math.PI * 2),
      vr: rand(0.15, 0.55) * (Math.random() < 0.5 ? -1 : 1),
      rise: rand(0.08, 0.22),                 // slow upward drift (like spice dust in warm air)
      sway: rand(0.15, 0.45), phase: rand(0, Math.PI * 2),
      s: 1,
    };
  });
}

function SpiceSwarm({ spice, density }) {
  const ref = useRef();
  const geometry = useMemo(() => spice.geo(), [spice]);
  const count = Math.max(2, Math.round(spice.count * density));
  const items = useMemo(() => seeds(count).map((it) => ({ ...it, s: rand(...spice.scale) })), [count, spice]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    const d = Math.min(delta, 0.05);          // tab switch → no giant jump
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.y += it.rise * d;
      if (it.y > BOX.yMax) it.y = BOX.yMin;   // wrap to the bottom
      it.rx += it.vr * d; it.ry += it.vr * 0.7 * d;
      dummy.position.set(it.x + Math.sin(t * 0.4 + it.phase) * it.sway, it.y, it.z);
      dummy.rotation.set(it.rx, it.ry, it.rz);
      dummy.scale.setScalar(it.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]} frustumCulled={false}>
      <meshStandardMaterial color={spice.color} roughness={spice.rough} metalness={0.05} flatShading />
    </instancedMesh>
  );
}

/** Whole field tilts gently toward the pointer (read from window — the canvas itself ignores the mouse). */
function Rig({ pointer, children }) {
  const group = useRef();
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.rotation.y += ((pointer.current.x * 0.18) - g.rotation.y) * 0.04;
    g.rotation.x += ((-pointer.current.y * 0.1) - g.rotation.x) * 0.04;
  });
  return <group ref={group}>{children}</group>;
}

export default function SpiceField3D({ active = true, density = 1, pointer, onReady }) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}           // hero off-screen / tab hidden → zero GPU work
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 10], fov: 45 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      onCreated={() => onReady?.()}
      style={{ pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[5, 6, 5]} intensity={2.2} color="#ffe2b0" />
      <pointLight position={[-6, -3, 3]} intensity={18} color="#f59e0b" distance={18} />
      <Rig pointer={pointer}>
        {SPICES.map((s) => <SpiceSwarm key={s.key} spice={s} density={density} />)}
      </Rig>
    </Canvas>
  );
}
