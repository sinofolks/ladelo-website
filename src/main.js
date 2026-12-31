import './site.js';
import { t } from './i18n.js';
import { initHero } from './hero.js';
import { initWash } from './wash.js';

import { configurePurchaseLinks } from './purchase.js';

configurePurchaseLinks();
const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());

// ---------- WebGL check ----------
function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// ---------- Hero ----------
const stage = document.getElementById('hero-stage');
const hint = document.getElementById('hero-hint');
const tip = document.getElementById('hero-tooltip');
const replayBtn = document.getElementById('hero-replay');
let L = null;

const HINTS = {
  helmet: 'hero.hint.helmet',
  ladder: 'hero.hint.ladder',
  empty: 'hero.hint.empty',
};

if (stage && webglOK()) {
  let activeHint = null;
  let hintTimer;
  function renderHint() {
    if (!activeHint || !L) {
      hint.hidden = true;
      return;
    }
    const { kind, app } = activeHint;
    hint.textContent = kind === 'opened' ? t('hero.opened', { app }) : t(HINTS[kind]);
    hint.className = 'hint below';
    hint.style.left = `${kind === 'opened' ? L.firstIconX : L.helmetX}px`;
    hint.style.top = `${L.y0 + L.mb + 12}px`;
    if (kind === 'ladder') {
      hint.className = L.mobile ? 'hint below' : 'hint';
      hint.style.left = `${L.mobile ? L.x0 + L.w * 0.34 : L.helmetX - L.tile * 1.5 - 34}px`;
      hint.style.top = `${L.y0 + L.mb + (L.mobile ? 120 : 32)}px`;
    }
    hint.hidden = false;
    replayBtn.hidden = false;
  }
  const hero = initHero(stage, {
    layout(l) {
      L = l;
      renderHint();
    },
    hint(kind) {
      clearTimeout(hintTimer);
      activeHint = kind ? { kind } : null;
      renderHint();
      if (kind === 'empty') hintTimer = setTimeout(() => {
        activeHint = null;
        renderHint();
      }, 1600);
    },
    tooltip(text, x, y, side) {
      if (!text) {
        tip.hidden = true;
        return;
      }
      tip.textContent = text;
      tip.className = side < 0 ? 'tooltip left' : 'tooltip';
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
      tip.hidden = false;
    },
    opened(app) {
      clearTimeout(hintTimer);
      activeHint = { kind: 'opened', app: app.name };
      renderHint();
      hintTimer = setTimeout(() => this.hint('helmet'), 1800);
    },
  });
  replayBtn.addEventListener('click', () => hero.replay());
  window.addEventListener('ladelo:languagechange', () => {
    renderHint();
    tip.hidden = true;
  });
}

// ---------- Eye-break demo ----------
const washStage = document.getElementById('wash-stage');
if (washStage && webglOK()) initWash(washStage);
