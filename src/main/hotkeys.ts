import { globalShortcut } from 'electron';
import type { HotkeyName } from '../shared';

function register(accelerator: string, action: () => void) {
  try {
    return globalShortcut.register(accelerator, action);
  } catch {
    return false;
  }
}

export function registerHotkeys(
  hotkeys: Record<HotkeyName, string>,
  actions: Record<HotkeyName, () => void>,
): string[] {
  globalShortcut.unregisterAll();

  const names = Object.keys(actions) as HotkeyName[];
  return names
    .filter((name) => hotkeys[name] && !register(hotkeys[name], actions[name]))
    .map((name) => hotkeys[name]);
}
