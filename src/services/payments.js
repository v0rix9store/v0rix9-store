// src/services/payments.js
import { SITE } from '../config/site';

async function loadCashfreeSdk() {
  if (window.Cashfree) return window.Cashfree;
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Cashfree checkout SDK could not load.'));
    document.head.appendChild(script);
  });
  return window.Cashfree;
}

export async function processPaidCheckout({
  productId,
  customerName,
  email,
  phone,
  quantity,
  customerMessage,
}) {
  const name = customerName.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.trim();
  const digits = cleanPhone.replace(/\D/g, '');
  const qty = Number(quantity);

  if (name.length < 2 || name.length > 120) throw new Error('Name must be 2–120 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid email address.');
  if (digits.length !== 10) throw new Error('Enter a valid 10-digit Indian mobile number.');
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new Error('Quantity must be 1–99.');
  if ((customerMessage || '').length > 2000) throw new Error('Message must be under 2,000 characters.');

  const createRes = await fetch(`${SITE.paymentWorkerBase}/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      product_id: productId,
      customer_name: name,
      email: cleanEmail,
      phone: cleanPhone,
      quantity: qty,
      customer_message: (customerMessage || '').trim(),
    }),
  });

  const orderData = await createRes.json();
  if (!createRes.ok || !orderData.payment_session_id) {
    throw new Error(orderData.error || 'Could not start secure checkout.');
  }

  const Cashfree = await loadCashfreeSdk();
  const cashfree = Cashfree({
    mode: orderData.mode === 'production' ? 'production' : 'sandbox',
  });

  await cashfree.checkout({
    paymentSessionId: orderData.payment_session_id,
    redirectTarget: '_modal',
  });

  const verifyRes = await fetch(`${SITE.paymentWorkerBase}/verify-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_id: orderData.order_id }),
  });

  const verified = await verifyRes.json();
  if (!verifyRes.ok) {
    throw new Error(verified.error || 'Payment verification failed.');
  }
  return verified;
}