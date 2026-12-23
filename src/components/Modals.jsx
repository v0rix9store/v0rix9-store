// src/components/Modals.jsx
import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Download, Shield, X } from 'lucide-react';
import { formatINR } from '../config/site';
import { processPaidCheckout } from '../services/payments';
import { submitFeedbackRequest, submitProductReview } from '../services/supabase';

function useEscapeToClose(active, onClose) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onClose]);
}

export function CheckoutModal({ product, onClose, onNotify, onSuccess }) {
  const [form, setForm] = useState({
    customer_name: '',
    email: '',
    phone: '',
    quantity: 1,
    customer_message: '',
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  useEscapeToClose(Boolean(product) && !busy, onClose);

  useEffect(() => {
    setResult(null);
  }, [product?.id]);

  if (!product) return null;

  const total = Number(product.price || 0) * Number(form.quantity || 1);
  const downloadUrl =
    result?.paid &&
    result.download_url &&
    /^https:\/\/drive\.google\.com\//.test(result.download_url)
      ? result.download_url
      : '';

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const verified = await processPaidCheckout({
        productId: product.id,
        customerName: form.customer_name,
        email: form.email,
        phone: form.phone,
        quantity: form.quantity,
        customerMessage: form.customer_message,
      });

      // Keep the modal open with the result on screen: auto-redirecting away
      // (or a 3-second toast) can make a paying customer lose their download
      // link and order reference.
      setResult(verified);
      if (onSuccess) onSuccess();
    } catch (err) {
      onNotify(err?.message || 'Checkout failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => !busy && onClose()}>
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={result ? 'Payment result' : 'Complete purchase'}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
        >
          <X size={18} />
        </button>

        {result ? (
          <div className="checkout-result">
            <div className="eyebrow">{result.paid ? 'PAYMENT CONFIRMED' : 'PAYMENT STATUS'}</div>
            <h2>{result.paid ? 'Thank you! Your download is ready.' : `Status: ${result.status || 'pending'}`}</h2>
            {result.order_number && (
              <p className="muted">Order reference: <strong>{result.order_number}</strong></p>
            )}
            {result.paid && downloadUrl ? (
              <>
                <p className="muted">Save this link — it is also your proof of delivery for support.</p>
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-full"
                >
                  <Download size={16} /> Open your download
                </a>
              </>
            ) : result.paid ? (
              <p className="muted">
                Payment is confirmed, but the download link was not returned here.
                Please contact support with your order reference and we will deliver it.
              </p>
            ) : (
              <p className="muted">
                If money was deducted, wait a few minutes and contact support with
                your order reference before paying again.
              </p>
            )}
            <button type="button" className="btn btn-secondary btn-full" onClick={onClose}>
              Continue browsing
            </button>
          </div>
        ) : (
          <>
        <div className="eyebrow">SECURE CASHFREE CHECKOUT</div>
        <h2>Complete Purchase</h2>
        <p className="muted">
          {product.name} · {formatINR(product.price)} each
        </p>

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="form-row">
            <label className="form-field">
              Full Name
              <input
                required
                minLength={2}
                maxLength={120}
                autoComplete="name"
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
              />
            </label>
            <label className="form-field">
              Email Address
              <input
                required
                type="email"
                maxLength={254}
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
          </div>

          <div className="form-row">
            <label className="form-field">
              10-Digit Mobile Number
              <input
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="9876543210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label className="form-field">
              Quantity
              <input
                type="number"
                min={1}
                max={99}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              />
            </label>
          </div>

          <label className="form-field">
            Note (Optional)
            <textarea
              rows={2}
              maxLength={2000}
              value={form.customer_message}
              onChange={(e) => setForm({ ...form, customer_message: e.target.value })}
            />
          </label>

          <div className="order-summary">
            <span>Total Payable</span>
            <strong>{formatINR(total)}</strong>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            {busy ? 'Opening Cashfree...' : `Pay ${formatINR(total)} Securely`} <ArrowUpRight size={16} />
          </button>

          <small className="muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Shield size={14} /> Instant Google Drive download unlocks after verified payment.
          </small>
        </form>
          </>
        )}
      </div>
    </div>
  );
}

export function ReviewModal({ product, onClose, onNotify }) {
  const [form, setForm] = useState({ customer_name: '', rating: 5, title: '', review_text: '' });
  const [busy, setBusy] = useState(false);

  useEscapeToClose(Boolean(product) && !busy, onClose);

  if (!product) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await submitProductReview({ productId: product.id, ...form });
      onNotify('Review submitted for admin approval. Thank you!');
      onClose();
    } catch (err) {
      onNotify(err?.message || 'Could not submit review.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Write a review">
        <button type="button" className="modal-close" onClick={onClose} disabled={busy} aria-label="Close">
          <X size={18} />
        </button>
        <div className="eyebrow">COMMUNITY REVIEW</div>
        <h2>Rate {product.name}</h2>

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="form-row">
            <label className="form-field">
              Your Name
              <input
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
              />
            </label>
            <label className="form-field">
              Rating
              <select
                value={form.rating}
                onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5 Stars
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="form-field">
            Headline
            <input
              value={form.title}
              maxLength={120}
              placeholder="Short summary..."
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </label>

          <label className="form-field">
            Review
            <textarea
              required
              minLength={5}
              maxLength={2000}
              rows={4}
              value={form.review_text}
              onChange={(e) => setForm({ ...form, review_text: e.target.value })}
            />
          </label>

          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            {busy ? 'Submitting...' : 'Submit Review'} <ArrowUpRight size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}

export function FeedbackModal({ open, onClose, onNotify }) {
  const [form, setForm] = useState({
    feedback_type: 'request',
    message: '',
    customer_name: '',
    phone: '',
    email: '',
  });
  const [busy, setBusy] = useState(false);

  useEscapeToClose(open && !busy, onClose);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const digits = form.phone.replace(/\D/g, '');
    if (form.customer_name.trim().length < 2) return onNotify('Enter your name.');
    if (digits.length < 7 || digits.length > 15) return onNotify('Enter a valid phone number.');
    if (form.message.trim().length < 10) return onNotify('Write at least 10 characters.');

    setBusy(true);
    try {
      await submitFeedbackRequest(form);
      onNotify('Thanks! Your request/feedback has been sent.');
      setForm({ feedback_type: 'request', message: '', customer_name: '', phone: '', email: '' });
      onClose();
    } catch (err) {
      onNotify(err?.message || 'Could not send feedback.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Feedback and requests">
        <button type="button" className="modal-close" onClick={onClose} disabled={busy} aria-label="Close">
          <X size={18} />
        </button>
        <div className="eyebrow">DIRECT UPLINK</div>
        <h2>Feedback & Requests</h2>
        <p className="muted">Request a new tool, course, or suggest an improvement.</p>

        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="form-field">
            Topic
            <select
              value={form.feedback_type}
              onChange={(e) => setForm({ ...form, feedback_type: e.target.value })}
            >
              <option value="request">Request a product / category</option>
              <option value="improvement">Suggest an improvement</option>
              <option value="issue">Report an issue</option>
              <option value="other">Something else</option>
            </select>
          </label>

          <label className="form-field">
            Message *
            <textarea
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              placeholder="Tell us what you want to see on V0RIX9..."
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </label>

          <div className="form-row">
            <label className="form-field">
              Your Name *
              <input
                required
                minLength={2}
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
              />
            </label>
            <label className="form-field">
              Phone *
              <input
                required
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
          </div>

          <label className="form-field">
            Email (Optional)
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>

          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            {busy ? 'Sending...' : 'Send Feedback'} <ArrowUpRight size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}