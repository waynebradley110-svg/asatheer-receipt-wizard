import { Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from './LanguageProvider';
export function LanguageToggle() {
  const { language, setLanguage } = useTranslation();
  return <Button type="button" variant="outline" size="sm" dir="ltr" onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')} aria-label={language === 'en' ? 'Switch to Arabic' : 'Switch to English'}><Languages className="h-4 w-4 me-2" /><span lang={language === 'en' ? 'ar' : 'en'}>{language === 'en' ? 'العربية' : 'English'}</span></Button>;
}
