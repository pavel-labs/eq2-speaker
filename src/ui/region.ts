import type { RegionApi } from '../shared';

declare global {
  interface Window {
    region: RegionApi;
  }
}

const MIN_WIDTH = 40;
const MIN_HEIGHT = 20;

const box = document.getElementById('box')!;
const tip = document.getElementById('tip')!;
const screenshot = document.getElementById('screenshot') as HTMLImageElement;

let start: { x: number; y: number } | null = null;

function getSelection(from: { x: number; y: number }, event: PointerEvent) {
  return {
    x: Math.min(from.x, event.clientX),
    y: Math.min(from.y, event.clientY),
    width: Math.abs(event.clientX - from.x),
    height: Math.abs(event.clientY - from.y),
  };
}

window.region.init().then((data) => {
  screenshot.src = data.image;
  tip.textContent = data.tip;
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') window.region.done(null);
});

window.addEventListener('pointerdown', (event) => {
  start = { x: event.clientX, y: event.clientY };
});

window.addEventListener('pointermove', (event) => {
  if (!start) return;
  const { x, y, width, height } = getSelection(start, event);
  box.hidden = false;
  box.style.left = `${x}px`;
  box.style.top = `${y}px`;
  box.style.width = `${width}px`;
  box.style.height = `${height}px`;
});

window.addEventListener('pointerup', (event) => {
  if (!start) return;
  const { x, y, width, height } = getSelection(start, event);
  start = null;
  box.hidden = true;
  if (width < MIN_WIDTH || height < MIN_HEIGHT) return;

  window.region.done({
    x: x / window.innerWidth,
    y: y / window.innerHeight,
    w: width / window.innerWidth,
    h: height / window.innerHeight,
  });
});
