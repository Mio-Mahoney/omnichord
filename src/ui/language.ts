import { createContext, useContext, useState } from 'react';
import { portuguese } from './pt-BR';

type Language = 'en' | 'pt-BR';
const KEY = 'online-omnichord:language:v1';

function loadLanguage(): Language {
  try {
    return localStorage.getItem(KEY) === 'pt-BR' ? 'pt-BR' : 'en';
  } catch {
    return 'en';
  }
}

export function useLanguageSetting() {
  const [language, setLanguage] = useState(loadLanguage);
  const changeLanguage = (next: Language) => {
    setLanguage(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // The selection still works for this visit when storage is blocked or full.
    }
  };
  return { language, changeLanguage };
}

export const LanguageContext = createContext<ReturnType<typeof useLanguageSetting> | null>(null);
export type Translate = (text: string) => string;
const english: Translate = (text) => text;

export function useLanguage() {
  const setting = useContext(LanguageContext);
  if (!setting) throw new Error('LanguageContext is missing');
  const pt = setting.language === 'pt-BR';
  return { ...setting, pt, t: pt ? portuguese : english };
}
