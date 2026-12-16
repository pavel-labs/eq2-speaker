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
  private installQueue: Promise<void> = Promise.resolve();

  constructor(
    private voicesFolder: string,
    private onStatus: OnStatus,
  ) {}

  // Uses the first voice that is already installed and downloads the one that was asked for
  async synthesize(voiceIds: string[], text: string, speed: number): Promise<Speech | null> {
    const voices = voiceIds.flatMap((id) => PIPER_VOICES.find((voice) => voice.id === id) ?? []);
    if (voices.length === 0) return null;
    this.install(voices[0]);

    const voice = voices.find(({ model }) => isInstalled(this.getFolder(model)));
    if (!voice) return null;

    const { model, speakerId } = voice;
    try {
      return await this.request({ folder: this.getFolder(model), model, speakerId, text, speed });
    } catch (error) {
      this.onStatus('status.voiceError', {}, error);
      return null;
    }
  }

  // Voices are downloaded one at a time, in the order they were requested
  install(voice: PiperVoice): Promise<void> {
    if (isInstalled(this.getFolder(voice.model))) return Promise.resolve();

    let install = this.installs.get(voice.model);
    if (!install) {
      install = this.installQueue.then(() => this.download(voice));
      this.installQueue = install;
      this.installs.set(voice.model, install);
    }
    return install;
  }

  // Frees the memory taken by the voices of the previous language
  unloadVoices() {
    if (this.pending.size > 0) return;
    this.stop();
  }

  stop() {
    this.process?.kill();
    this.process = null;
  }

  private async download({ model, name }: PiperVoice) {
    try {
      await installArchive(getPiperArchive(model), this.getFolder(model), (n) =>
        this.onStatus('status.voiceDownloading', { name, n }),
      );
      this.onStatus('status.voiceReady', { name });
    } catch (error) {
      this.onStatus('status.voiceError', {}, error);
    } finally {
      this.installs.delete(model);
    }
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
      if (this.process !== child) return;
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
