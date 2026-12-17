import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { extract } from 'tar';
import unbzip2 from 'unbzip2-stream';
import { AppError } from '../i18n';
import { sleep } from './utils';

// Written last, so a folder without it is the result of an interrupted download
const MARKER = '.complete';

const MAX_ATTEMPTS = 3;
const RETRY_DELAY = 3000;

export interface Download {
  url: string;
  // same format as in package-lock.json, for example sha256-<base64>
  integrity: string;
}

export function isInstalled(folder: string): boolean {
  return fs.existsSync(path.join(folder, MARKER));
}

async function downloadFile(download: Download, file: string, onProgress: (n: number) => void) {
  const response = await fetch(download.url).catch((error: Error) => {
    throw new AppError('error.download', { error: error.message });
  });
  if (!response.ok || !response.body) {
    throw new AppError('error.download', { error: response.status });
  }

  const total = Number(response.headers.get('content-length'));
  const algorithm = download.integrity.split('-')[0];
  const hash = createHash(algorithm);
  let received = 0;

  const saving = pipeline(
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
  await saving.catch((error: Error) => {
    throw new AppError('error.download', { error: error.message });
  });

  if (`${algorithm}-${hash.digest('base64')}` !== download.integrity) {
    throw new AppError('error.checksum');
  }
}

async function downloadWithRetry(
  download: Download,
  file: string,
  onProgress: (n: number) => void,
) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await downloadFile(download, file, onProgress);
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) throw error;
      await sleep(RETRY_DELAY);
    }
  }
}

async function install(folder: string, fill: () => Promise<void>) {
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  try {
    await fill();
    fs.writeFileSync(path.join(folder, MARKER), '');
  } catch (error) {
    fs.rmSync(folder, { recursive: true, force: true });
    throw error;
  }
}

export function installArchive(
  archive: Download,
  folder: string,
  onProgress: (percent: number) => void,
) {
  return install(folder, async () => {
    const archiveFile = path.join(folder, 'archive.tmp');
    const tarFile = path.join(folder, 'archive.tar');
    await downloadWithRetry(archive, archiveFile, onProgress);

    if (archive.url.endsWith('.bz2')) {
      await pipeline(fs.createReadStream(archiveFile), unbzip2(), fs.createWriteStream(tarFile));
      fs.rmSync(archiveFile);
    } else {
      fs.renameSync(archiveFile, tarFile);
    }
    await extract({ file: tarFile, cwd: folder, strip: 1 });
    fs.rmSync(tarFile);
  });
}

// Downloads gzipped files and saves them under the given names
export function installFiles(
  files: Record<string, Download>,
  folder: string,
  onProgress: (percent: number) => void,
) {
  return install(folder, async () => {
    for (const [name, download] of Object.entries(files)) {
      const file = path.join(folder, name);
      await downloadWithRetry(download, `${file}.gz`, onProgress);
      await pipeline(fs.createReadStream(`${file}.gz`), createGunzip(), fs.createWriteStream(file));
      fs.rmSync(`${file}.gz`);
    }
  });
}
