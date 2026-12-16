import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { create } from 'tar';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { installArchive, isInstalled } from '../src/main/downloads';

let url: string;
let integrity: string;

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eq2-downloads-'));
const archiveFile = path.join(root, 'model.tgz');
let failures = 0;

const server = http.createServer((_req, res) => {
  if (failures > 0) {
    failures -= 1;
    res.writeHead(504).end();
    return;
  }
  fs.createReadStream(archiveFile).pipe(res);
});

beforeAll(async () => {
  fs.mkdirSync(path.join(root, 'package'));
  fs.writeFileSync(path.join(root, 'package', 'model.bin'), 'weights');
  await create({ file: archiveFile, cwd: root, gzip: true }, ['package']);
  integrity = `sha256-${createHash('sha256').update(fs.readFileSync(archiveFile)).digest('base64')}`;

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/model.tgz`;
});

afterAll(() => {
  server.close();
});

it('downloads and unpacks an archive', async () => {
  const folder = path.join(root, 'good');
  await installArchive({ url, integrity }, folder, () => {});
  expect(isInstalled(folder)).toBe(true);
  expect(fs.readFileSync(path.join(folder, 'model.bin'), 'utf8')).toBe('weights');
});

it('tries again after a server error', async () => {
  failures = 1;
  const folder = path.join(root, 'retry');
  await installArchive({ url, integrity }, folder, () => {});
  expect(isInstalled(folder)).toBe(true);
}, 10_000);

it('rejects a damaged archive and leaves nothing behind', async () => {
  const folder = path.join(root, 'bad');
  const install = installArchive({ url, integrity: 'sha256-other' }, folder, () => {});
  await expect(install).rejects.toMatchObject({ key: 'error.checksum' });
  expect(fs.existsSync(folder)).toBe(false);
}, 15_000);
