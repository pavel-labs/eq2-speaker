import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import { findLog, parseLine, watchFolder } from '../src/main/log';
import { applyCorrections, isSeen, joinLines, looksLikeQuest, splitSentences } from '../src/main/text';

const H = '(1700000000)[Mon Jan 01 12:00:00 2024] ';
const QUEST = 'I need to gather ten wolf pelts from the Antonica hills and return to Guard Bo in Qeynos before sunset.';

test('разбирает реплики NPC и пропускает игроков', () => {
  expect(parseLine(H + '\\aNPC 12 Guard Bo:Guard Bo\\/a says to you, "Hi there."')).toEqual({ speaker: 'Guard Bo', text: 'Hi there.' });
  expect(parseLine(H + '\\aPC -1 Al:Al\\/a says to you, "Hi"')).toBeNull();
  expect(parseLine(H + 'You hit a wolf for 5 damage.')).toBeNull();
  const near = H + '\\aNPC 12 Bo:Bo\\/a says, "Hi"';
  expect(parseLine(near)).toBeNull();
  expect(parseLine(near, { nearby: true })?.text).toBe('Hi');
});

test('следит за логом и склеивает неполные строки', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eq2-'));
  fs.mkdirSync(path.join(dir, 'logs', 'Server'), { recursive: true });
  const file = path.join(dir, 'logs', 'Server', 'eq2log_A.txt');
  fs.writeFileSync(file, 'old\n');
  expect(findLog(dir)).toBe(file);
  const got: string[] = [];
  const stop = watchFolder(dir, { onLine: (l) => got.push(l), onFile() {}, onError(e) { throw e; }, readMs: 20 });
  fs.appendFileSync(file, 'one\r\ntw');
  await new Promise((r) => setTimeout(r, 80));
  fs.appendFileSync(file, 'o\r\n');
  await expect.poll(() => got).toEqual(['one', 'two']);
  stop();
});

test('узнаёт уже прочитанный квест, несмотря на ошибки OCR и прокрутку', () => {
  expect(isSeen(QUEST.replace('wolf', 'wo1f'), [QUEST])).toBe(true);
  expect(isSeen(QUEST.slice(30), [QUEST])).toBe(true);
  expect(isSeen('Speak with the innkeeper about the missing shipment of ale and the strange noises below.', [QUEST])).toBe(false);
});

test('отсеивает мусор и чистит текст', () => {
  expect(looksLikeQuest(QUEST, 90)).toBe(true);
  expect(looksLikeQuest(QUEST, 40)).toBe(false);
  expect(looksLikeQuest('ae x oo', 95)).toBe(false);
  expect(joinLines(['| must gather ', 'the pel-', 'ts now.'])).toBe('I must gather the pelts now.');
  expect(splitSentences('Hello! Go now')).toEqual(['Hello!', 'Go now']);
  expect(applyCorrections('Иди в Кинос', 'Кинос = Кейнос\n\nбез знака')).toBe('Иди в Кейнос');
});
