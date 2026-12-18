import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished } from 'vitest';
import { moveOldData } from '../src/main/oldData';

function createFolders() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'questlingo-data-'));
  onTestFinished(() => fs.rmSync(root, { recursive: true, force: true }));
  const oldFolder = path.join(root, 'EQ2 Speaker');
  fs.mkdirSync(path.join(oldFolder, 'voices', 'irina'), { recursive: true });
  fs.writeFileSync(path.join(oldFolder, 'settings.json'), 'old');
  return { folder: path.join(root, 'Questlingo'), oldFolder };
}

it('moves settings and voices from the folder of EQ2 Speaker', () => {
  const { folder, oldFolder } = createFolders();
  moveOldData(folder);
  expect(fs.readFileSync(path.join(folder, 'settings.json'), 'utf8')).toBe('old');
  expect(fs.existsSync(path.join(folder, 'voices', 'irina'))).toBe(true);
  expect(fs.existsSync(path.join(oldFolder, 'voices'))).toBe(false);
});

it('does not replace new settings', () => {
  const { folder } = createFolders();
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, 'settings.json'), 'new');
  moveOldData(folder);
  expect(fs.readFileSync(path.join(folder, 'settings.json'), 'utf8')).toBe('new');
});
