import { AR } from './ar';
import { additionalArabic } from './additional';
export type Language = 'en' | 'ar';
let currentLanguage: Language = 'en';
export function setTranslationLanguage(language: Language) { currentLanguage = language; }
const exactDictionary = { ...AR, ...additionalArabic };
const dictionary = new Map(Object.entries(exactDictionary).map(([key, value]) => [key.toLowerCase().replace(/\s+/g, ' ').trim(), value]));
const aliases: Record<string, string> = { gym: 'Gym', ladies_gym: 'Ladies Gym', football_student: 'Football Student', football_court: 'Football Court', football_academy: 'Football Academy', crossfit: 'CrossFit', pt: 'Personal Training', swimming: 'Swimming', bank_transfer: 'Bank Transfer', online_transfer: 'Online Transfer' };
/** Translate presentation text only; identifiers and stored values are never rewritten. */
export function translate<T>(value: T, language: Language = currentLanguage): T {
  if (language !== 'ar' || typeof value !== 'string' || !value.trim()) return value;
  const clean = value.trim().replace(/\s+/g, ' ');
  const decorated = clean.match(/^([^\p{L}\p{N}]+)([\p{L}\p{N}].*)$/u);
  if (decorated) {
    const content = translate(decorated[2], language);
    if (content !== decorated[2]) return (decorated[1] + content) as T;
  }
  const suffix = clean.match(/(\s*\*|:|\.{3}|…)$/)?.[0] ?? '';
  const base = suffix ? clean.slice(0, -suffix.length).trim() : clean;
  const lookup = aliases[base.toLowerCase()] || base;
  let translated = exactDictionary[clean] ?? exactDictionary[lookup] ?? dictionary.get(clean.toLowerCase()) ?? dictionary.get(lookup.toLowerCase());
  if (!translated) {
    const duration = base.match(/^(\d+)\s+(days?|months?|years?|sessions?|members?|minutes?|weeks?)$/i);
    if (duration) {
      const units: Record<string, string> = { day: 'يوم', month: 'شهر', year: 'سنة', session: 'جلسة', member: 'عضو', minute: 'دقيقة', week: 'أسبوع' };
      translated = `${duration[1]} ${units[duration[2].toLowerCase().replace(/s$/, '')]}`;
    }
  }
  if (!translated) return value;
  return (value.slice(0, value.length - value.trimStart().length) + translated + suffix + value.slice(value.trimEnd().length)) as T;
}
