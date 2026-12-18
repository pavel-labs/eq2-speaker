import { isSeen } from '../text';
import { readJson, writeJson } from './utils';

const MAX_QUESTS = 500;

// Quests that were already read aloud, they are kept between launches
export class SeenQuests {
  private texts: string[];

  constructor(private file: string) {
    this.texts = readJson(file, []);
  }

  has(text: string) {
    return isSeen(text, this.texts);
  }

  add(text: string) {
    if (this.has(text)) return;
    this.texts = [...this.texts, text].slice(-MAX_QUESTS);
    writeJson(this.file, this.texts);
  }

  clear() {
    this.texts = [];
    writeJson(this.file, this.texts);
  }
}
