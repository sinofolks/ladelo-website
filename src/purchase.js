import { initializePaddle } from '@paddle/paddle-js';

export function configurePurchaseLinks() {
  const { checkoutURL, downloadURL, token, priceID, sandbox } = __PURCHASE_CONFIG__;
  const environment = sandbox ? 'sandbox' : 'production';
  const paddle = token ? initializePaddle({ environment, token }).catch(() => undefined) : null;

  for (const link of document.querySelectorAll('[data-buy]')) {
    if (checkoutURL) {
      link.href = checkoutURL;
      continue;
    }
    link.addEventListener('click', async (event) => {
      event.preventDefault();
      if (!paddle) {
        alert('Checkout is coming soon.');
        return;
      }
      const client = await paddle;
      if (!client) {
        alert('Checkout could not load. Please refresh the page and try again.');
        return;
      }
      client.Checkout.open({ items: [{ priceId: priceID, quantity: 1 }] });
    });
  }
  for (const link of document.querySelectorAll('[data-download]')) {
    if (downloadURL) link.href = downloadURL;
  }
}
