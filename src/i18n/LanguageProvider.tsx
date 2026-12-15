import { createContext, useContext, useLayoutEffect, useState, useCallback, type ReactNode } from 'react';
import { DirectionProvider } from '@radix-ui/react-direction';
import { translate, setTranslationLanguage, type Language } from './translate';
const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void; t: typeof translate } | null>(null);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, updateLanguage] = useState<Language>(() => {
    try { return localStorage.getItem('asatheer-language') === 'ar' ? 'ar' : 'en'; } catch { return 'en'; }
  });
  setTranslationLanguage(language);
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);
  const setLanguage = useCallback((value: Language) => {
    setTranslationLanguage(value);
    updateLanguage(value);
    try { localStorage.setItem('asatheer-language', value); } catch { /* preference is optional */ }
  }, []);
  const t = useCallback(<T,>(value: T): T => translate(value, language), [language]);
  return <LanguageContext.Provider value={{ language, setLanguage, t }}><DirectionProvider dir={language === 'ar' ? 'rtl' : 'ltr'}>{children}</DirectionProvider></LanguageContext.Provider>;
}
export function useTranslation() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useTranslation requires LanguageProvider');
  return context;
}
