// In metres. The gallery stays still in store space. The active cabinet is
// the local origin so existing mechanisms, lights and radiance maps stay valid.
export const spacing = 2.12;
export function plan(groups, index, mode) {
  const count = mode === 'combo' ? Math.min(4, groups.length) : groups.length;
  const start = Math.min(Math.max(0, index - 1), groups.length - count);
  const facing = index - start < count / 2 ? -1 : 1;
  return { start, count, facing };
}
export function aislePose(w, h, home, layout) {
  const portrait = w <= 620 || (w <= 850 && h >= w);
  const compact = w / h < 1.4;
  const left = layout.facing < 0;
  // Put the vanishing point on the opposite side of the selected product.
  const cx = portrait ? (left ? 0.257 : 0.743) : left ? 0.295 : 0.434;
  return {
    cx,
    target: 0.353,
    azimuth: layout.facing * (portrait ? 0.966 : compact ? 0.91 : 0.966),
    polar: Math.PI / 2 - (portrait ? 0.073 : 0.122),
    radius: Math.max(
      home.radius,
      portrait ? Math.min(10.9, (5.5 * h) / w) : Math.min(7, (6.36 * h) / w),
      4.55,
    ),
  };
}
