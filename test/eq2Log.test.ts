import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { findLatestLog, LogWatcher, parseLine } from '../src/main/games/eq2Log';
import { sleep } from '../src/main/utils';

const TIMESTAMP = '(1700000000)[Mon Jan 01 12:00:00 2024] ';

describe('parseLine', () => {
  it('parses a line said to the player', () => {
    const line = `${TIMESTAMP}\\aNPC 12 Guard Bo:Guard Bo\\/a says to you, "Hi there."`;
    expect(parseLine(line)).toEqual({ speaker: 'Guard Bo', text: 'Hi there.' });
  });

  it('ignores players and other log entries', () => {
    expect(parseLine(`${TIMESTAMP}\\aPC -1 Al:Al\\/a says to you, "Hi"`)).toBeNull();
    expect(parseLine(`${TIMESTAMP}You hit a wolf for 5 damage.`)).toBeNull();
  });

  it('includes nearby NPCs only when asked to', () => {
    const line = `${TIMESTAMP}\\aNPC 12 Bo:Bo\\/a says, "Hi"`;
    expect(parseLine(line)).toBeNull();
    expect(parseLine(line, true)).toEqual({ speaker: 'Bo', text: 'Hi' });
  });
});

describe('LogWatcher', () => {
  it('emits only new complete lines', async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'questlingo-log-'));
    const file = path.join(folder, 'logs', 'Server', 'eq2log_Hero.txt');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'old line\n');
    expect(findLatestLog(folder)).toBe(file);

    const lines: string[] = [];
    const watcher = new LogWatcher(folder, {
      onLine: (line) => lines.push(line),
      onFileChange: () => {},
      onError: (error) => {
        throw error;
      },
      readInterval: 20,
    });
    watcher.start();
    onTestFinished(() => watcher.stop());

    fs.appendFileSync(file, 'first\r\nsec');
    await sleep(80);
    fs.appendFileSync(file, 'ond\r\n');
    await expect.poll(() => lines).toEqual(['first', 'second']);
  });
});
