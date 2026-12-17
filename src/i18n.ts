import be from './locales/be.json';
import cs from './locales/cs.json';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pl from './locales/pl.json';
import ru from './locales/ru.json';
import uk from './locales/uk.json';

export type TranslationKey = keyof typeof en;
export type TranslationParams = Record<string, string | number>;
export type TFunction = (key: TranslationKey, params?: TranslationParams) => string;

const locales = { be, cs, de, en, es, fr, pl, ru, uk } satisfies Record<
  string,
  Record<TranslationKey, string>
>;

export type UiLanguage = keyof typeof locales;

export const UI_LANGUAGES: Record<UiLanguage, string> = {
  en: 'English',
  be: 'Беларуская',
  cs: 'Čeština',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
  pl: 'Polski',
  ru: 'Русский',
  uk: 'Українська',
};

export function getT(language: UiLanguage): TFunction {
  return (key, params = {}) =>
    locales[language][key].replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''));
}

export class AppError extends Error {
  constructor(
    readonly key: TranslationKey,
    readonly params?: TranslationParams,
  ) {
    super(getT('en')(key, params));
  }
}

export function getErrorMessage(error: unknown, t: TFunction): string {
  if (error instanceof AppError) return t(error.key, error.params);
  return error instanceof Error ? error.message : String(error);
}
