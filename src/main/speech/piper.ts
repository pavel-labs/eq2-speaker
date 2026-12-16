import { utilityProcess, type UtilityProcess } from 'electron';
import path from 'node:path';
import { AppError, type TranslationKey, type TranslationParams } from '../../i18n';
import type { Speech } from '../../shared';
import { PIPER_VOICES, type PiperVoice } from '../../voices';
import { installArchive, isInstalled } from '../downloads';
import { getPiperArchive } from './piperModels';
import type { SpeechRequest, SpeechResponse } from './process';

type OnStatus = (key: TranslationKey, params?: TranslationParams, error?: unknown) => void;

interface PendingRequest {
  resolve: (speech: Speech) => void;
  reject: (error: Error) => void;
}

// The engine opens its files with ANSI functions, so user names with non-Latin letters do not work
export function getVoicesFolder(dataDir: string): string {
  const isAscii = /^[\x20-\x7e]*$/.test(dataDir);
  const root = isAscii ? dataDir : path.join(process.env.ProgramData ?? dataDir, 'EQ2 Speaker');
  return path.join(root, 'voices');
}

export class Piper {
  private process: UtilityProcess | null = null;
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();
  private installs = new Map<string, Promise<void>>();

  constructor(
    private voicesFolder: string,
    private onStatus: OnStatus,
  ) {}

  // Returns null while the voice is being downloaded
  async synthesize(voiceId: string, text: string, speed: number): Promise<Speech | null> {
    const voice = PIPER_VOICES.find((item) => item.id === voiceId);
    if (!voice) return null;

    const { model, speakerId } = voice;
    const folder = this.getFolder(model);
    if (!isInstalled(folder)) {
      this.install(voice);
      return null;
    }
    try {
      return await this.request({ folder, model, speakerId, text, speed });
    } catch (error) {
      this.onStatus('status.voiceError', {}, error);
      return null;
    }
  }

  async install({ model, name }: PiperVoice) {
    const folder = this.getFolder(model);
    if (isInstalled(folder) || this.installs.has(model)) return;

    const install = installArchive(getPiperArchive(model), folder, (n) =>
      this.onStatus('status.voiceDownloading', { name, n }),
    );
    this.installs.set(model, install);
    try {
      await install;
      this.onStatus('status.voiceReady', { name });
    } catch (error) {
      this.onStatus('status.voiceError', {}, error);
    } finally {
      this.installs.delete(model);
    }
  }

  stop() {
    this.process?.kill();
  }

  private getFolder(model: string) {
    return path.join(this.voicesFolder, model);
  }

  private request(options: Omit<SpeechRequest, 'id'>): Promise<Speech> {
    const child = this.getProcess();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      child.postMessage({ id, ...options } satisfies SpeechRequest);
    });
  }

  // A separate process, because an error in the native engine would close the whole app
  private getProcess(): UtilityProcess {
    if (this.process) return this.process;

    const child = utilityProcess.fork(path.join(import.meta.dirname, 'speechProcess.mjs'));
    child.on('message', ({ id, speech, error }: SpeechResponse) => {
      const request = this.pending.get(id);
      this.pending.delete(id);
      if (speech) {
        request?.resolve(speech);
      } else {
        request?.reject(new AppError('error.voice', { error: error ?? '' }));
      }
    });
    child.on('exit', (code) => {
      this.process = null;
      for (const { reject } of this.pending.values()) {
        reject(new AppError('error.voice', { error: `exit code ${code}` }));
      }
      this.pending.clear();
    });
    this.process = child;
    return child;
  }
}
