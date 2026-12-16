import { app } from 'electron';
import electronUpdater from 'electron-updater';

const CHECK_INTERVAL = 4 * 60 * 60 * 1000;

interface UpdaterOptions {
  isEnabled: () => boolean;
  onReady: (version: string) => void;
}

export function startUpdater({ isEnabled, onReady }: UpdaterOptions) {
  if (!app.isPackaged) return;
  const { autoUpdater } = electronUpdater;

  autoUpdater.on('update-downloaded', ({ version }) => onReady(version));
  // There is nothing the user can do about it, the next check will try again
  autoUpdater.on('error', (error) => console.error('Update failed:', error.message));

  const check = () => {
    if (isEnabled()) autoUpdater.checkForUpdates().catch(() => {});
  };
  check();
  setInterval(check, CHECK_INTERVAL);
}

export function installUpdate() {
  const isSilent = true;
  const runAfterInstall = true;
  electronUpdater.autoUpdater.quitAndInstall(isSilent, runAfterInstall);
}
