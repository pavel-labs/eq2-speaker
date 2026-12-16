import fs from 'node:fs';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';

// (1700000000)[Mon Jan 01 12:00:00 2024] \aNPC 123 Guard:Guard\/a says to you, "Hello."
export function parseLine(line: string, { nearby = false } = {}): { speaker: string; text: string } | null {
  const body = line.replace(/^\(\d+\)\[[^\]]*\]\s*/, '').trim();
  if (/^\\aPC\b/.test(body)) return null; // other players
  const isNpc = /^\\aNPC\b/.test(body);
  const clean = body
    .replace(/\\a[A-Z]+ [^:]*:([^\\]*)\\\/a/g, '$1')
    .replace(/\\#[0-9A-Fa-f]{6}/g, '');
  const m = clean.match(/^(.+?) says( to you)?(?: in [^,"]+)?,\s*"(.+)"$/);
  if (!m) return null;
  if (!m[2] && !(nearby && isNpc)) return null;
  return { speaker: m[1].trim(), text: m[3].trim() };
}

/** The most recent eq2log_*.txt in the game folder */
export function findLog(folder: string): string | null {
  const logsDir = path.join(folder, 'logs');
  const root = fs.existsSync(logsDir) ? logsDir : folder;
  let best: { file: string; time: number } | null = null;
  for (const f of fs.readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!/^eq2log_.*\.txt$/i.test(path.basename(f))) continue;
    const file = path.join(root, f);
    const time = fs.statSync(file).mtimeMs;
    if (!best || time > best.time) best = { file, time };
  }
  return best?.file ?? null;
}

interface WatchOptions {
  onLine(line: string): void;
  onFile(file: string | null): void;
  onError(e: Error): void;
  readMs?: number;
  scanMs?: number;
}

/** Reads new lines and follows the log when the character changes */
export function watchFolder(folder: string, o: WatchOptions): () => void {
  let file: string | null | undefined;
  let pos = 0;
  let rest = '';
  let decoder = new StringDecoder('utf8');
  const reset = (start: number) => {
    pos = start;
    rest = '';
    decoder = new StringDecoder('utf8');
  };
  const guard = (fn: () => void) => () => {
    try {
      fn();
    } catch (e) {
      o.onError(e as Error);
    }
  };
  const scan = guard(() => {
    const found = findLog(folder);
    if (found === file) return;
    file = found;
    reset(file ? fs.statSync(file).size : 0);
    o.onFile(file);
  });
  const read = guard(() => {
    if (!file) return;
    const { size } = fs.statSync(file);
    if (size < pos) reset(0);
    if (size === pos) return;
    const buf = Buffer.alloc(size - pos);
    const fd = fs.openSync(file, 'r');
    let n: number;
    try {
      n = fs.readSync(fd, buf, 0, buf.length, pos);
    } finally {
      fs.closeSync(fd);
    }
    pos += n;
    const lines = (rest + decoder.write(buf.subarray(0, n))).split(/\r?\n/);
    rest = lines.pop() ?? '';
    lines.forEach(o.onLine);
  });
  scan();
  const timers = [setInterval(read, o.readMs ?? 300), setInterval(scan, o.scanMs ?? 3000)];
  return () => timers.forEach((t) => clearInterval(t));
}
