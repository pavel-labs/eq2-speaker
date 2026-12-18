import type { Api } from '../shared';

declare global {
  interface Window {
    questlingo: Api;
  }
}

export const api = window.questlingo;
