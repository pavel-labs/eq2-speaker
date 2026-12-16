import type { Language } from '../../shared';
import type { Archive } from '../downloads';

function npmArchive(lang: Language, version: string, integrity: string): Archive {
  const name = `mt-en-${lang}`;
  return { url: `https://registry.npmjs.org/@langle/${name}/-/${name}-${version}.tgz`, integrity };
}

// Firefox Translations models by Mozilla, republished on npm without changes
export const TRANSLATION_MODELS: Record<Language, Archive> = {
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
