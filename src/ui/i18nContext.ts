import { createContext, useContext } from 'react';
import { getT } from '../i18n';

const I18nContext = createContext(getT('en'));

export const I18nProvider = I18nContext.Provider;

export function useT() {
  return useContext(I18nContext);
}
