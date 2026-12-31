import { initializePaddle } from '@paddle/paddle-js';
import { getPaddleLocale, t } from './i18n.js';

export function configurePurchaseLinks() {
  const { checkoutURL, downloadURL, token, priceID, sandbox } = __PURCHASE_CONFIG__;
  const environment = sandbox ? 'sandbox' : 'production';
  const transaction = new URLSearchParams(window.location.search).get('_ptxn');
  const transactionId = /^txn_[a-z0-9]{26}$/.test(transaction) ? transaction : null;
  let paddle;
  let opening = false;

  function loadPaddle() {
    paddle ??= initializePaddle({ environment, token, checkout: { settings: { locale: getPaddleLocale() } } }).catch(() => undefined);
    return paddle;
  }

  // Paddle opens the supplied transaction as part of initialization on payment links.
  if (token && transactionId) {
    opening = true;
    loadPaddle().then(client => {
      opening = false;
      if (!client) alert(t('purchase.error'));
    });
  }

  for (const link of document.querySelectorAll('[data-buy]')) {
    if (checkoutURL) {
      const updateCheckoutURL = () => {
        const url = new URL(checkoutURL);
        url.searchParams.set('locale', getPaddleLocale());
        link.href = url.href;
      };
      updateCheckoutURL();
      window.addEventListener('ladelo:languagechange', updateCheckoutURL);
      continue;
    }
    link.addEventListener('click', async (event) => {
      event.preventDefault();
      if (!token) {
        alert(t('purchase.soon'));
        return;
      }
      if (opening) return;
      opening = true;
      const client = await loadPaddle();
      opening = false;
      if (!client) {
        alert(t('purchase.error'));
        return;
      }
      client.Checkout.open(transactionId
        ? { transactionId, settings: { locale: getPaddleLocale() } }
        : { items: [{ priceId: priceID, quantity: 1 }], settings: { locale: getPaddleLocale() } });
    });
  }
  for (const link of document.querySelectorAll('[data-download]')) {
    if (downloadURL) link.href = downloadURL;
  }
}
