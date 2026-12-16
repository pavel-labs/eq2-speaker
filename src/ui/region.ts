import type { RegionApi } from '../shared';

const api = (window as unknown as { region: RegionApi }).region;
const box = document.getElementById('box')!;
let start: { x: number; y: number } | null = null;

const rect = (e: PointerEvent) => ({
  x: Math.min(start!.x, e.clientX), y: Math.min(start!.y, e.clientY),
  w: Math.abs(e.clientX - start!.x), h: Math.abs(e.clientY - start!.y),
});

void api.init().then(({ image, tip }) => {
  (document.getElementById('shot') as HTMLImageElement).src = image;
  document.getElementById('tip')!.textContent = tip;
});
addEventListener('keydown', (e) => e.key === 'Escape' && api.done(null));
addEventListener('pointerdown', (e) => (start = { x: e.clientX, y: e.clientY }));
addEventListener('pointermove', (e) => {
  if (!start) return;
  const r = rect(e);
  box.hidden = false;
  Object.assign(box.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
});
addEventListener('pointerup', (e) => {
  if (!start) return;
  const r = rect(e);
  start = null;
  box.hidden = true;
  if (r.w < 40 || r.h < 20) return; // accidental click
  api.done({ x: r.x / innerWidth, y: r.y / innerHeight, w: r.w / innerWidth, h: r.h / innerHeight });
});
