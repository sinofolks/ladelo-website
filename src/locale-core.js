export const LANGUAGE_STORAGE_KEY = 'ladelo.language';
export const LANGUAGES = [
  { id: 'en', name: 'English', short: 'EN', paddle: 'en' },
  { id: 'zh-Hans', name: '简体中文', short: '简中', paddle: 'zh-Hans' },
  { id: 'zh-Hant', name: '繁體中文', short: '繁中', paddle: 'zh-TW' },
  { id: 'ja', name: '日本語', short: '日本語', paddle: 'ja' },
  { id: 'ko', name: '한국어', short: '한국어', paddle: 'ko' },
  { id: 'fr', name: 'Français', short: 'FR', paddle: 'fr' },
  { id: 'es', name: 'Español', short: 'ES', paddle: 'es' },
];

export function isPreference(value) {
  return value === 'auto' || LANGUAGES.some(language => language.id === value);
}

export function matchLanguage(tag) {
  if (typeof tag !== 'string') return null;
  try {
    const locale = new Intl.Locale(tag.replaceAll('_', '-'));
    if (locale.language === 'zh') {
      if (locale.script === 'Hant') return 'zh-Hant';
      if (locale.script === 'Hans') return 'zh-Hans';
      return ['TW', 'HK', 'MO'].includes(locale.region) ? 'zh-Hant' : 'zh-Hans';
    }
    return LANGUAGES.find(item => item.id === locale.language)?.id ?? null;
  } catch {
    return null;
  }
}

export function resolveLanguage(preference, browserLanguages = []) {
  if (preference !== 'auto' && isPreference(preference)) return preference;
  for (const tag of browserLanguages) {
    const language = matchLanguage(tag);
    if (language) return language;
  }
  return 'en';
}

export function readPreference(storage) {
  try {
    const saved = storage?.getItem(LANGUAGE_STORAGE_KEY);
    return isPreference(saved) ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

export function savePreference(storage, preference) {
  if (!isPreference(preference)) return false;
  try {
    storage?.setItem(LANGUAGE_STORAGE_KEY, preference);
    return Boolean(storage);
  } catch {
    return false;
  }
}
