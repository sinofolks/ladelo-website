import { defineConfig, loadEnv } from 'vite';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

function httpsURL(name, value) {
  if (!value) return '';
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error(name + ' must be an HTTPS URL without credentials');
  }
  return url.href;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  const sandbox = mode === 'sandbox';
  const token = env.VITE_PADDLE_CLIENT_TOKEN || '';
  const priceID = env.VITE_PADDLE_PRICE_ID || '';
  const checkoutURL = httpsURL('VITE_PADDLE_CHECKOUT_URL', env.VITE_PADDLE_CHECKOUT_URL);
  const releaseFeed = resolve(import.meta.dirname, 'public/updates/appcast.xml');
  const downloadURL = !sandbox && existsSync(releaseFeed)
    ? execFileSync('python3', [resolve(import.meta.dirname, 'scripts/prepare-release.py'), '--download-url'], { encoding: 'utf8' }).trim()
    : httpsURL('VITE_DOWNLOAD_URL', env.VITE_DOWNLOAD_URL);
  const enableCheckout = env.VITE_CHECKOUT_ENABLED !== 'false';

  if (checkoutURL) {
    const host = sandbox ? 'sandbox-pay.paddle.io' : 'pay.paddle.io';
    const url = new URL(checkoutURL);
    if (url.host !== host || !/^\/(?:checkout\/)?hsc_[a-z0-9_]+\/?$/.test(url.pathname)) {
      throw new Error('Expected a Paddle hosted checkout link on ' + host + ' for mode ' + mode);
    }
    if (token || priceID) throw new Error('Choose either a hosted checkout URL or a client token and price ID');
  }
  if (token || priceID) {
    if (!token.startsWith(sandbox ? 'test_' : 'live_') || !/^pri_[a-z0-9]{26}$/.test(priceID)) {
      throw new Error('Paddle Checkout requires a matching public client token and a price ID for mode ' + mode);
    }
  }
  return {
    define: { __PURCHASE_CONFIG__: JSON.stringify({
      sandbox, downloadURL,
      token: enableCheckout ? token : '',
      priceID: enableCheckout ? priceID : '',
      checkoutURL: enableCheckout ? checkoutURL : '',
    }) },
    plugins: downloadURL ? [{
      name: 'download-links',
      transformIndexHtml(html) {
        return html.replace(/href="[^"]*"(?= data-download\b)/g, () => `href="${downloadURL.replaceAll('&', '&amp;')}"`);
      },
    }] : [],
    build: {
      outDir: sandbox ? 'dist-sandbox' : 'dist',
      rollupOptions: {
        input: {
          main: resolve(import.meta.dirname, 'index.html'),
          terms: resolve(import.meta.dirname, 'terms.html'),
          privacy: resolve(import.meta.dirname, 'privacy.html'),
          refund: resolve(import.meta.dirname, 'refund.html'),
        },
      },
    },
  };
});
