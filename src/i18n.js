import en from './locales/en.json';
import zhHans from './locales/zh-Hans.json';
import zhHant from './locales/zh-Hant.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import fr from './locales/fr.json';
import es from './locales/es.json';
import { LANGUAGES, LANGUAGE_STORAGE_KEY, isPreference, readPreference, resolveLanguage, savePreference } from './locale-core.js';

const dictionaries = { en, 'zh-Hans': zhHans, 'zh-Hant': zhHant, ja, ko, fr, es };
let storage;
try { storage = window.localStorage; } catch { /* Browsing with storage disabled still supports switching. */ }
let preference = readPreference(storage);
const browserLanguages = () => navigator.languages?.length ? navigator.languages : [navigator.language];
let locale = resolveLanguage(preference, browserLanguages());

export { LANGUAGES };
export const getLocale = () => locale;
export const getPreference = () => preference;
export const getPaddleLocale = () => LANGUAGES.find(item => item.id === locale).paddle;

export function t(key, values = {}) {
  const message = dictionaries[locale][key] ?? en[key] ?? key;
  return message.replace(/\{(\w+)\}/g, (placeholder, name) => values[name] ?? placeholder);
}

export function translatePage() {
  document.documentElement.lang = locale;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    // Dictionaries are bundled, trusted source content. Inline links and keyboard hints are preserved.
    const value = t(element.dataset.i18n);
    if (element.innerHTML !== value) element.innerHTML = value;
  }
  for (const element of document.querySelectorAll('[data-i18n-content]')) {
    element.setAttribute('content', t(element.dataset.i18nContent));
  }
  for (const element of document.querySelectorAll('[data-i18n-aria]')) {
    element.setAttribute('aria-label', t(element.dataset.i18nAria));
  }
}

function refresh() {
  locale = resolveLanguage(preference, browserLanguages());
  translatePage();
  window.dispatchEvent(new CustomEvent('ladelo:languagechange', { detail: { locale, preference } }));
}

export function setPreference(value) {
  if (!isPreference(value)) return;
  preference = value;
  savePreference(storage, value);
  refresh();
}

window.addEventListener('languagechange', () => {
  if (preference === 'auto') refresh();
});
window.addEventListener('storage', event => {
  if (event.key === LANGUAGE_STORAGE_KEY || event.key === null) {
    preference = readPreference(storage);
    refresh();
  }
});
