// Opt-in render submission rate over the last three seconds of motion.
export function frameMeter(signal) {
  const label = document.createElement('output');
  label.style.cssText =
    'position:fixed;top:24%;left:12px;z-index:9999;background:#241c16;color:white;padding:8px 12px;border-radius:8px;font:13px monospace;pointer-events:none';
  label.setAttribute('aria-live', 'off');
  const frames = [];
  let last = 0,
    idle;
  label.textContent = 'Orbit for 3s to measure FPS';
  document.body.append(label);
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(idle);
      label.remove();
    },
    { once: true },
  );
  return (canvas) => {
    const now = performance.now();
    frames.push(now);
    while (frames.length > 2 && frames[1] < now - 3000) frames.shift();
    clearTimeout(idle);
    idle = setTimeout(() => {
      frames.length = 0;
    }, 750);
    if (now - last < 400 || now - frames[0] < 1000) return;
    last = now;
    const fps = ((frames.length - 1) * 1000) / (now - frames[0]);
    label.textContent =
      fps.toFixed(1) + ' render FPS · ' + canvas.width + '×' + canvas.height;
  };
}
