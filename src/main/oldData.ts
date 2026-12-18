import fs from 'node:fs';
import path from 'node:path';

const OLD_APP_NAME = 'EQ2 Speaker';
const ITEMS = ['translation', 'voices', 'seen-quests.json', 'settings.json'];

// Before 0.6 the app was called EQ2 Speaker and kept its data next to the current folder
export function moveOldData(folder: string) {
  const oldFolder = path.join(path.dirname(folder), OLD_APP_NAME);

  for (const item of ITEMS) {
    const source = path.join(oldFolder, item);
    const target = path.join(folder, item);
    if (!fs.existsSync(source) || fs.existsSync(target)) continue;
    try {
      fs.mkdirSync(folder, { recursive: true });
      fs.renameSync(source, target);
    } catch (error) {
      // models and voices can be downloaded again, so this must not stop the app
      console.error(`Could not move ${item}`, error);
    }
  }
}
