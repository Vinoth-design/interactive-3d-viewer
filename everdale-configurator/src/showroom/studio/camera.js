// Use the same projection in both states. Off-center framing makes room for
// the floating controls without moving the model, orbit target or canvas.
import paths from './paths.json';
export function framing(w, h, width, mode, rail) {
  const stacked = w <= 620 || (w <= 850 && h >= w);
  const complete = mode === 'complete';
  const combo = mode === 'combo';
  const cx = stacked ? 0.5 : ((w - rail - 16) / w) * 0.5;
  const cy = stacked ? 0.24 + 20 / h : 0.47;
  const usableWidth = stacked
    ? w * 0.83
    : Math.max(180, (w - rail - 16) * 0.76);
  const usableHeight = stacked
    ? Math.max(125, h * 0.48 - 164)
    : h - Math.min(278, h * 0.33);
  const [azimuth, tilt, physicalRadius, z] = paths[mode][0];
  const target = z - 0.432;
  const span = complete ? 2.13 : combo ? 1.52 : 1.39;
  const radius =
    Math.max(
      (span * h) / usableHeight / 0.5736,
      ((width + 0.24) * h) / (0.5736 * usableWidth),
    ) + 0.21;
  return {
    cx,
    cy,
    target,
    // Cycles supplies overscan for re-projection. Crop into it without
    // changing the capture cameras or cutting off a wide cabinet.
    radius: Math.max(physicalRadius * (complete ? .88 : .94), radius),
    azimuth,
    polar: Math.PI / 2 - tilt,
  };
}

// Only azimuth and elevation change when opening product details. Clone
// the orbit point so an interrupted flight cannot mutate the saved pose.
export function capturePose(controls) {
  return {
    angle: controls.getAzimuthalAngle(),
    polar: controls.getPolarAngle(),
    distance: controls.getDistance(),
    target: controls.target.clone(),
  };
}
export function facingFront(pose) {
  return { ...pose, angle: 0, polar: Math.PI / 2 };
}
