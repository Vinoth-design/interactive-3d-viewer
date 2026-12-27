import curves from './director.json';

// Sample Remotion's normalized curves with continuous time. The browser
// advances to the current point even if a presentation frame was missed.
export function easeAt(name, t) {
  const curve = curves[name];
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const x = t * (curve.length - 1),
    i = Math.floor(x);
  return curve[i] + (curve[i + 1] - curve[i]) * (x - i);
}
export function duration(id, travel) {
  if (id === 'in' || id === 'out') return 245;
  if (id === 'front' || id === 'return')
    return Math.min(890, Math.max(350, 340 + travel * 770));
  return Math.min(700, Math.max(425, 420 + travel * 230));
}
// Never recalculate a static shadow map for a camera-only turn.
// Mechanical movements invalidate the shadow, including the final position.
export function resolution({
  pixels,
  software,
  narrow,
  active,
  constrained,
  baked = false,
}) {
  if (baked) {
    const budget = software
      ? active
        ? 202000
        : 1360000
      : active
        ? constrained
          ? 760000
          : 1850000
        : 3120000;
    return Math.min(
      software ? 1 : narrow ? 1.8 : 1.42,
      Math.sqrt(budget / Math.max(1, pixels)),
    );
  }
  const budget = software
    ? active
      ? 108000
      : 420000
    : active
      ? constrained
        ? 470000
        : 1220000
      : narrow
        ? 1180000
        : 2360000;
  return Math.min(
    software ? 1 : narrow ? 1.65 : 1.35,
    Math.sqrt(budget / Math.max(1, pixels)),
  );
}
export function transitionCSS() {
  return (
    'linear(' +
    Array.from({ length: 25 }, (_, i) =>
      easeAt('reveal', i / 24).toFixed(5),
    ).join(',') +
    ')'
  );
}
