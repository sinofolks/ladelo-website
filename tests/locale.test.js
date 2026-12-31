import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGUAGES, LANGUAGE_STORAGE_KEY, matchLanguage, readPreference, resolveLanguage, savePreference } from '../src/locale-core.js';

const readLocale = id => JSON.parse(readFileSync(new URL(`../src/locales/${id}.json`, import.meta.url)));
const english = readLocale('en');

test('auto chooses the first supported browser preference, then falls back to English', () => {
  assert.equal(resolveLanguage('auto', ['de-DE', 'fr-CA', 'en-US']), 'fr');
  assert.equal(resolveLanguage('auto', ['pt-BR', 'ar']), 'en');
  assert.equal(resolveLanguage('auto', []), 'en');
  assert.equal(resolveLanguage('es', ['zh-CN']), 'es');
  assert.equal(resolveLanguage('invalid', ['ja-JP']), 'ja');
});

test('Chinese script takes precedence over region and region distinguishes simplified/traditional', () => {
  for (const tag of ['zh-Hant-CN', 'zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant']) assert.equal(matchLanguage(tag), 'zh-Hant', tag);
  for (const tag of ['zh-Hans-TW', 'zh-CN', 'zh-SG', 'zh', 'zh_Hans']) assert.equal(matchLanguage(tag), 'zh-Hans', tag);
  for (const tag of ['EN-us', 'fr-CA', 'es-MX', 'ko-KR', 'ja-JP']) assert.ok(matchLanguage(tag), tag);
  for (const tag of ['', null, 'not a locale', 'x', 'de']) assert.equal(matchLanguage(tag), null, String(tag));
});

test('manual preference persists and returning to auto restores browser matching', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  assert.equal(readPreference(storage), 'auto');
  assert.equal(savePreference(storage, 'zh-Hant'), true);
  assert.equal(resolveLanguage(readPreference(storage), ['en']), 'zh-Hant');
  savePreference(storage, 'auto');
  assert.equal(resolveLanguage(readPreference(storage), ['ko']), 'ko');
  assert.equal(savePreference(storage, 'unknown'), false);
  assert.equal(values.get(LANGUAGE_STORAGE_KEY), 'auto');
});

test('blocked, corrupt, or absent storage cannot prevent automatic selection', () => {
  const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  assert.equal(readPreference(blocked), 'auto');
  assert.equal(savePreference(blocked, 'fr'), false);
  assert.equal(readPreference({ getItem: () => '<script>' }), 'auto');
  assert.equal(readPreference(undefined), 'auto');
  assert.equal(savePreference(undefined, 'fr'), false);
});

for (const { id } of LANGUAGES) {
  test(`${id}: complete dictionary preserves markup, links, and interpolation arguments`, () => {
    const dictionary = readLocale(id);
    assert.deepEqual(Object.keys(dictionary).sort(), Object.keys(english).sort());
    for (const [key, original] of Object.entries(english)) {
      const translated = dictionary[key];
      assert.equal(typeof translated, 'string', key);
      assert.ok(translated.trim(), key);
      // Tags include their exact attributes: translation must never alter download/policy URLs or keyboard controls.
      assert.deepEqual(translated.match(/<[^>]+>/g) ?? [], original.match(/<[^>]+>/g) ?? [], `${key}: markup`);
      assert.deepEqual((translated.match(/\{\w+\}/g) ?? []).sort(), (original.match(/\{\w+\}/g) ?? []).sort(), `${key}: placeholders`);
      assert.ok(!/<script|on\w+=|javascript:/i.test(translated), key);
    }
    assert.match(dictionary['home.ladeloRequiresMacOS26OrLaterAnd'], /26/);
    assert.match(dictionary['home.buy999699'], /\$9\.99.*\$6\.99/);
    assert.match(dictionary['home.useItOnUpTo3Of'], /3|三|trois|tres|three|3台/);
    assert.match(dictionary['home.14DayFreeTrialWithEveryFeature'], /14/);
    assert.match(dictionary['home.30DayMoneyBackGuarantee'], /30/);
  });
}

test('every localized node on all four source pages uses a known key', () => {
  for (const page of ['index', 'privacy', 'terms', 'refund']) {
    const html = readFileSync(new URL(`../${page}.html`, import.meta.url), 'utf8');
    for (const match of html.matchAll(/data-i18n(?:-content|-aria)?="([^"]+)"/g)) assert.ok(match[1] in english, `${page}: ${match[1]}`);
    assert.match(html, /src="\/src\/site.js"/);
    assert.equal((html.match(/src="\/src\/main.js"/g) ?? []).length, page === 'index' ? 1 : 0);
  }
});
