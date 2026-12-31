import { getLocale, getPreference, LANGUAGES, setPreference, t, translatePage } from './i18n.js';

translatePage();

const header = document.querySelector('header.nav');
if (header) {
  const picker = document.createElement('div');
  picker.className = 'language-picker';
  picker.innerHTML = `<button class="language-trigger" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="language-menu">
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>
    <span class="language-short"></span><svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m2 4 4 4 4-4"/></svg>
  </button><div class="language-menu" id="language-menu" role="menu" hidden></div>`;
  header.insertBefore(picker, header.querySelector(':scope > .btn'));
  const trigger = picker.querySelector('button');
  const menu = picker.querySelector('[role="menu"]');
  const short = picker.querySelector('.language-short');
  const choices = ['auto', ...LANGUAGES.map(item => item.id)];
  for (const id of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'language-option';
    button.setAttribute('role', 'menuitemradio');
    button.dataset.language = id;
    button.tabIndex = -1;
    button.innerHTML = '<span class="language-check" aria-hidden="true">✓</span><span class="language-option-copy"><span class="language-name"></span></span>';
    if (id === 'auto') {
      button.classList.add('language-auto');
      button.querySelector('.language-option-copy').append(document.createElement('small'));
    } else {
      const label = button.querySelector('.language-name');
      label.lang = id;
      label.textContent = LANGUAGES.find(item => item.id === id).name;
    }
    button.addEventListener('click', () => {
      setPreference(id);
      close(true);
    });
    menu.append(button);
  }
  const options = [...menu.querySelectorAll('[role="menuitemradio"]')];
  function update() {
    const current = LANGUAGES.find(item => item.id === getLocale());
    short.textContent = current.short;
    trigger.setAttribute('aria-label', `${t('language.label')}: ${current.name}`);
    menu.setAttribute('aria-label', t('language.label'));
    options[0].querySelector('.language-name').textContent = t('language.auto');
    options[0].querySelector('small').textContent = t('language.current', { language: current.name });
    for (const option of options) option.setAttribute('aria-checked', String(option.dataset.language === getPreference()));
  }
  function close(restoreFocus = false) {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  function open(last = false) {
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    (last ? options.at(-1) : options.find(option => option.dataset.language === getPreference())).focus({ preventScroll: true });
  }
  trigger.addEventListener('click', () => menu.hidden ? open() : close());
  trigger.addEventListener('keydown', event => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      open(event.key === 'ArrowUp');
    }
  });
  menu.addEventListener('keydown', event => {
    const index = options.indexOf(document.activeElement);
    let next;
    if (event.key === 'ArrowDown') next = (index + 1) % options.length;
    if (event.key === 'ArrowUp') next = (index - 1 + options.length) % options.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = options.length - 1;
    if (next !== undefined) {
      event.preventDefault();
      options[next].focus();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
    // Defer closing until the browser has moved focus to the next focusable element.
    if (event.key === 'Tab') setTimeout(() => close(), 0);
  });
  document.addEventListener('pointerdown', event => {
    if (!picker.contains(event.target)) close();
  });
  picker.addEventListener('focusout', event => {
    if (!picker.contains(event.relatedTarget)) close();
  });
  window.addEventListener('ladelo:languagechange', update);
  update();
}
