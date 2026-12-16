import type { Archive } from '../downloads';

const BASE_URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models';

const INTEGRITY: Record<string, string> = {
  'de_DE-eva_k-x_low': 'sha256-2uyGWEVtjl7HFJcvLlpx+KhNWLl02zlvTq6s4N8GRVo=',
  'de_DE-thorsten-medium': 'sha256-UEh9nJX98hkfMdJYhWk4EGO6FZHc1MfUvdMPErIZFxQ=',
  'es_ES-davefx-medium': 'sha256-o/a+tUqcuJMnn3KXiiL4B6TZ/Jx4SBV7Uk1cx7f1iyI=',
  'es_ES-sharvard-medium': 'sha256-swp6g98FGPDuHHA5UGZIyt6Z8fm0mPxJ7SztLiU2u1o=',
  'fr_FR-siwis-medium': 'sha256-N1kJqjCEKzpO+hCxvrHXYa95KWCuaHO01TiJ+WxmGVs=',
  'fr_FR-upmc-medium': 'sha256-6YMKMxoW9sxe8xFqKHBl4BXTSVw/Vrl0iJombaf4mn8=',
  'pl_PL-darkman-medium': 'sha256-REcnqkbrbbZForyI/nOGjkvXWWt/Vso5+tXvU8QSENQ=',
  'pl_PL-gosia-medium': 'sha256-db003L3E3ZjXY5VHVrSzS0IIEASXyDY4FULk1z3O+pw=',
  'ru_RU-denis-medium': 'sha256-76TBjgteMrgdG23za50xKDHl1UUgDieEjvkmpM2TAwA=',
  'ru_RU-dmitri-medium': 'sha256-yG0IA3N94T1EGSP/Oz8wlIL6uNevPshZSZQoCeuaNmA=',
  'ru_RU-irina-medium': 'sha256-H8D1Tl4IT+KHwHkJ8vbgum2FeGTPgA46uAKGpOgjMAg=',
  'uk_UA-lada-x_low': 'sha256-eiIo8kkpnRkBbNbKFwv2kW+GZCMby9nmH0R7hhoDnPU=',
};

export function getPiperArchive(model: string): Archive {
  return { url: `${BASE_URL}/vits-piper-${model}.tar.bz2`, integrity: INTEGRITY[model] };
}
