// Entrance offsets that never push content past the screen edge.
// Side-by-side columns (lg+) slide in from the side; on phones / tablets the columns are stacked, so a sideways
// offset would hang off the viewport (horizontal scroll, wobbling page) — they rise in from below instead.
const wide = () => typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches;

/** initial={slideFrom(-1)} → from the left on desktop; initial={slideFrom(1)} → from the right. */
export function slideFrom(direction = -1, distance = 40) {
  return wide() ? { opacity: 0, x: direction * distance } : { opacity: 0, y: 20 };
}
