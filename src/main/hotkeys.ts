import { globalShortcut } from 'electron';
import type { HotkeyName } from '../shared';

/** Registers the shortcuts and returns those already taken by another program */
export function registerHotkeys(keys: Record<HotkeyName, string>, actions: Record<HotkeyName, () => void>): string[] {
  globalShortcut.unregisterAll();
  return (Object.keys(actions) as HotkeyName[])
    .filter((name) => {
      if (!keys[name]) return false;
      try {
        return !globalShortcut.register(keys[name], actions[name]);
      } catch {
        return true;
      }
    })
    .map((name) => keys[name]);
}
