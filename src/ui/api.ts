import type { Api } from '../shared';

declare global {
  interface Window {
    eq2: Api;
  }
}

export const api = window.eq2;
