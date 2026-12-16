import fs from 'node:fs';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';

export interface NpcLine {
  speaker: string;
  text: string;
}

// Example: (1700000000)[Mon Jan 01 12:00:00 2024] \aNPC 123 Guard:Guard\/a says to you, "Hello."
const TIMESTAMP = /^\(\d+\)\[[^\]]*\]\s*/;
const ENTITY_LINK = /\\a[A-Z]+ [^:]*:([^\\]*)\\\/a/g;
const COLOR_CODE = /\\#[0-9A-Fa-f]{6}/g;
const SPEECH = /^(.+?) says( to you)?(?: in [^,"]+)?,\s*"(.+)"$/;

export function parseLine(line: string, includeNearby = false): NpcLine | null {
  const body = line.replace(TIMESTAMP, '').trim();
  if (/^\\aPC\b/.test(body)) return null;

  const match = body.replace(ENTITY_LINK, '$1').replace(COLOR_CODE, '').match(SPEECH);
  if (!match) return null;

  const [, speaker, toPlayer, text] = match;
  const isNpc = /^\\aNPC\b/.test(body);
  if (!toPlayer && !(includeNearby && isNpc)) return null;

  return { speaker: speaker.trim(), text: text.trim() };
}

export function findLatestLog(gameFolder: string): string | null {
  const logsFolder = path.join(gameFolder, 'logs');
  const root = fs.existsSync(logsFolder) ? logsFolder : gameFolder;

  const logs = fs
    .readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((name) => /^eq2log_.*\.txt$/i.test(path.basename(name)))
    .map((name) => path.join(root, name))
    .map((file) => ({ file, modified: fs.statSync(file).mtimeMs }))
    .sort((a, b) => b.modified - a.modified);

  return logs[0]?.file ?? null;
}

function readFrom(file: string, position: number, length: number) {
  const buffer = Buffer.alloc(length);
  const fd = fs.openSync(file, 'r');
  try {
    const bytesRead = fs.readSync(fd, buffer, 0, length, position);
    return buffer.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

interface LogWatcherOptions {
  onLine: (line: string) => void;
  onFileChange: (file: string | null) => void;
  onError: (error: unknown) => void;
  readInterval?: number;
  scanInterval?: number;
}

export class LogWatcher {
  private file: string | null | undefined;
  private position = 0;
  private partialLine = '';
  private decoder = new StringDecoder('utf8');
  private timers: NodeJS.Timeout[] = [];

  constructor(
    private folder: string,
    private options: LogWatcherOptions,
  ) {}

  start() {
    const { readInterval = 300, scanInterval = 3000 } = this.options;
    this.findFile();
    this.timers = [
      setInterval(() => this.readNewLines(), readInterval),
      setInterval(() => this.findFile(), scanInterval),
    ];
  }

  stop() {
    this.timers.forEach(clearInterval);
  }

  private findFile() {
    try {
      const latest = findLatestLog(this.folder);
      if (latest === this.file) return;

      this.file = latest;
      this.seek(latest ? fs.statSync(latest).size : 0);
      this.options.onFileChange(latest);
    } catch (error) {
      this.options.onError(error);
    }
  }

  private readNewLines() {
    if (!this.file) return;
    try {
      const { size } = fs.statSync(this.file);
      if (size < this.position) this.seek(0);
      if (size === this.position) return;

      const chunk = readFrom(this.file, this.position, size - this.position);
      this.position += chunk.length;

      const lines = (this.partialLine + this.decoder.write(chunk)).split(/\r?\n/);
      this.partialLine = lines.pop() ?? '';
      lines.forEach(this.options.onLine);
    } catch (error) {
      this.options.onError(error);
    }
  }

  private seek(position: number) {
    this.position = position;
    this.partialLine = '';
    this.decoder = new StringDecoder('utf8');
  }
}
