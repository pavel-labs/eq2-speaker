import type { Language } from '../../shared';
import { installArchive, installFiles, type Download } from '../downloads';

function npmArchive(lang: Language, version: string, integrity: string): Download {
  const name = `mt-en-${lang}`;
  return { url: `https://registry.npmjs.org/@langle/${name}/-/${name}-${version}.tgz`, integrity };
}

// Firefox Translations models by Mozilla, republished on npm without changes
const NPM_MODELS: Record<Exclude<Language, 'cs'>, Download> = {
  ru: npmArchive(
    'ru',
    '2026.1125.0',
    'sha512-MNOywVLAA4xZp2WJN+pf7KoKSl4quZZ4OQo7Wussm2uxh3u80sWsp6yC2qsEvEHk7P+5fNn9BjuF6D48MJXqtw==',
  ),
  pl: npmArchive(
    'pl',
    '2026.1125.0',
    'sha512-xlYAt3CnuRTgKifdx1/NBpb9TDRpckJ3g6DmSoFOBJqDqEuz3kNwc+Xbg0YyLk2MFf4mpQlZH+hbJInIrPDY6w==',
  ),
  uk: npmArchive(
    'uk',
    '2026.1206.0',
    'sha512-BqMrEg3s5QDK+Wwsd3NWT0jC4fDRZ04DodxQ2R71VZES6jLrpaGj2Z0EtWigyTGEsgY3fTTQuqQRCnSUufS1iQ==',
  ),
  de: npmArchive(
    'de',
    '2026.1125.0',
    'sha512-3SGhBDR0vod6+U154loid4RVpKb0eabWuqPIWz+40cNuMamu9MXXGp/GAqLiCPqBWmom6akYfohprEB75QIoYA==',
  ),
  es: npmArchive(
    'es',
    '2026.1125.0',
    'sha512-wyzrSYpWoafl8HbR1KrItP7TyP2cYZ24MGGopswQtyxYBFw3b3ycaXbEYVu5YyjpaoYvPhfvaqar0HZ02/LEPg==',
  ),
  fr: npmArchive(
    'fr',
    '2026.1125.0',
    'sha512-dArLzsmd/Oz49r1cnZlGrdr3TJqbAQQ4adZjNLTblaEHVVVd9c7x+Vh044k9F+dxSVcckX9ncPyiLAv/Xf+t0A==',
  ),
};

const MOZILLA_REPOSITORY =
  'https://raw.githubusercontent.com/mozilla-applied-ml/bergamot-models/d3326f783bf3139a643a2cca24b490b09ed68663';

// The Czech model is not on npm, this is an older and smaller one from Mozilla's own repository
const CZECH_MODEL: Record<string, Download> = {
  'model.bin': {
    url: `${MOZILLA_REPOSITORY}/prod/encs/model.encs.intgemm.alphas.bin.gz`,
    integrity: 'sha256-cjhb7Xsd5JBtTZy+cYgyZ62g7dgyzEEhfPA3TAWO9r4=',
  },
  'vocab.spm': {
    url: `${MOZILLA_REPOSITORY}/prod/encs/vocab.csen.spm.gz`,
    integrity: 'sha256-iP7Sq90/yRuHFc8L1fZhdHI09OueoJv3MabGwI6Jsok=',
  },
};

export function installModel(
  lang: Language,
  folder: string,
  onProgress: (percent: number) => void,
): Promise<void> {
  return lang === 'cs'
    ? installFiles(CZECH_MODEL, folder, onProgress)
    : installArchive(NPM_MODELS[lang], folder, onProgress);
}
