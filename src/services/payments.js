// src/services/payments.js
import { SITE } from '../config/site';

async function loadCashfreeSdk() {
  if (window.Cashfree) return window.Cashfree;
  await new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]');
    if (existing) {
      existing.addEventListener('load', resolve, { once: true });
      existing.addEventListener('error', () => reject(new Error('Cashfree checkout SDK could not load.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Cashfree checkout SDK could not load.'));
    document.head.appendChild(script);
  });
  return window.Cashfree;
}

function normalizeIndianPhone(raw = '') {
  let digits = String(raw).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Payment server took too long to respond. Please check your connection and try again.');
    }
    throw new Error('Network error while connecting to payment server.');
  } finally {
    window.clearTimeout(timer);
  }
}

async function parseJsonSafe(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { error: `Unexpected server response (${res.status}). Please retry.` };
  }
}

export async function processPaidCheckout({
  productId,
  customerName,
  email,
  phone,
  quantity,
  customerMessage,
}) {
  const name = String(customerName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const digits = normalizeIndianPhone(phone);
  const qty = Number(quantity);

  if (name.length < 2 || name.length > 120) throw new Error('Name must be 2–120 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid email address.');
  if (digits.length !== 10) throw new Error('Enter a valid 10-digit Indian mobile number.');
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new Error('Quantity must be 1–99.');
  if ((customerMessage || '').length > 2000) throw new Error('Message must be under 2,000 characters.');

  const createRes = await fetchWithTimeout(`${SITE.paymentWorkerBase}/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      product_id: productId,
      customer_name: name,
      email: cleanEmail,
      phone: digits,
      quantity: qty,
      customer_message: String(customerMessage || '').trim(),
    }),
  });

  const orderData = await parseJsonSafe(createRes);
  if (!createRes.ok || !orderData.payment_session_id) {
    throw new Error(orderData.error || 'Could not start secure checkout.');
  }

  try {
    sessionStorage.setItem('v0rix9-last-order-id', orderData.order_id);
  } catch {
    // ignore
  }

  const Cashfree = await loadCashfreeSdk();
  const cashfree = Cashfree({
    mode: orderData.mode === 'production' ? 'production' : 'sandbox',
  });

  const checkoutResult = await cashfree.checkout({
    paymentSessionId: orderData.payment_session_id,
    redirectTarget: '_modal',
  });

  // Poll /verify-payment up to 4 times so UPI confirmation lag never hides the download link
  let verified = null;
  const maxAttempts = checkoutResult?.error ? 1 : 4;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const verifyRes = await fetchWithTimeout(`${SITE.paymentWorkerBase}/verify-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderData.order_id }),
    });

    verified = await parseJsonSafe(verifyRes);
    if (!verifyRes.ok) {
      throw new Error(verified.error || 'Payment verification failed.');
    }

    if (verified.paid) {
      return verified;
    }

    const st = String(verified.status || '').toUpperCase();
    if (['CANCELLED', 'FAILED', 'EXPIRED', 'TERMINATED'].includes(st)) {
      break;
    }

    if (attempt < maxAttempts - 1) {
      await new Promise((r) => window.setTimeout(r, 1500));
    }
  }

  return verified;
}