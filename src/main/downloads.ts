import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { extract } from 'tar';
import unbzip2 from 'unbzip2-stream';
import { AppError } from '../i18n';
import { sleep } from './utils';

// Written last, so a folder without it is the result of an interrupted download
const MARKER = '.complete';

const MAX_ATTEMPTS = 3;
const RETRY_DELAY = 3000;

export interface Archive {
  url: string;
  // same format as in package-lock.json, for example sha256-<base64>
  integrity: string;
}

export function isInstalled(folder: string): boolean {
  return fs.existsSync(path.join(folder, MARKER));
}

async function downloadFile(archive: Archive, file: string, onProgress: (n: number) => void) {
  const response = await fetch(archive.url).catch((error: Error) => {
    throw new AppError('error.download', { error: error.message });
  });
  if (!response.ok || !response.body) {
    throw new AppError('error.download', { error: response.status });
  }

  const total = Number(response.headers.get('content-length'));
  const algorithm = archive.integrity.split('-')[0];
  const hash = createHash(algorithm);
  let received = 0;

  const download = pipeline(
    Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
    async function* (chunks: AsyncIterable<Buffer>) {
      for await (const chunk of chunks) {
        hash.update(chunk);
        received += chunk.length;
        if (total) onProgress(Math.round((received / total) * 100));
        yield chunk;
      }
    },
    fs.createWriteStream(file),
  );
  await download.catch((error: Error) => {
    throw new AppError('error.download', { error: error.message });
  });

  if (`${algorithm}-${hash.digest('base64')}` !== archive.integrity) {
    throw new AppError('error.checksum');
  }
}

async function downloadWithRetry(archive: Archive, file: string, onProgress: (n: number) => void) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await downloadFile(archive, file, onProgress);
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) throw error;
      await sleep(RETRY_DELAY);
    }
  }
}

export async function installArchive(
  archive: Archive,
  folder: string,
  onProgress: (percent: number) => void,
) {
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });

  const archiveFile = path.join(folder, 'archive.tmp');
  const tarFile = path.join(folder, 'archive.tar');
  try {
    await downloadWithRetry(archive, archiveFile, onProgress);

    if (archive.url.endsWith('.bz2')) {
      await pipeline(fs.createReadStream(archiveFile), unbzip2(), fs.createWriteStream(tarFile));
      fs.rmSync(archiveFile);
    } else {
      fs.renameSync(archiveFile, tarFile);
    }
    await extract({ file: tarFile, cwd: folder, strip: 1 });
    fs.rmSync(tarFile);
    fs.writeFileSync(path.join(folder, MARKER), '');
  } catch (error) {
    fs.rmSync(folder, { recursive: true, force: true });
    throw error;
  }
}
