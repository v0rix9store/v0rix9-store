// src/components/Footer.jsx
import React, { useState } from 'react';
import { ArrowRight, Instagram, Mail, MessageCircle, Send, Youtube } from 'lucide-react';
import { SITE } from '../config/site';
import { subscribeNewsletter } from '../services/supabase';
import InstallAppButton from './InstallAppButton';

export default function Footer({ onOpenFeedback, onNotify }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubscribe(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try {
      await subscribeNewsletter(email);
      setEmail('');
      onNotify('Subscribed! You will get updates on new V0RIX9 drops.');
    } catch (err) {
      onNotify(err?.message || 'Could not subscribe right now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          {/* Left Column: Company Info */}
          <div className="footer-col">
            <a href="/" className="header-brand footer-brand">
              V0RIX<span>9</span>
            </a>
            <p className="footer-desc">{SITE.description}</p>
            <p className="footer-desc">Founded by <a href="/about.html">Sahil Verma</a> · India</p>
            <div className="social-row">
              <a className="social-chip" href={SITE.whatsappUrl} target="_blank" rel="noreferrer noopener" aria-label="V0RIX9 on WhatsApp">
                <MessageCircle size={14} /> WhatsApp
              </a>
              <a className="social-chip" href={SITE.instagramUrl} target="_blank" rel="noreferrer noopener" aria-label="Sahil Verma, founder of V0RIX9, on Instagram">
                <Instagram size={14} /> Instagram
              </a>
              <a className="social-chip" href={SITE.telegramUrl} target="_blank" rel="noreferrer">
                <Send size={14} /> Telegram
              </a>
              <a className="social-chip" href={SITE.youtubeUrl} target="_blank" rel="noreferrer noopener" aria-label="V0RIX9 on YouTube">
                <Youtube size={14} /> YouTube
              </a>
              <InstallAppButton onNotify={onNotify} />
            </div>
          </div>

          {/* Middle Column: Quick Links */}
          <div className="footer-col footer-col-center">
            <h4>Quick Links</h4>
            <div className="footer-links-list">
              <a href="/about.html">About {SITE.brand}</a>
              <a href="/guides.html">Creator Guides</a>
              <a href="/privacy-policy.html">Privacy Policy</a>
              <a href="/terms.html">Terms &amp; Conditions</a>
              <a href="/refund-cancellation.html">Refund &amp; Cancellation</a>
              <a href="/contact.html">Contact Support</a>
              <button type="button" onClick={onOpenFeedback}>
                Request a Product
              </button>
            </div>
          </div>

          {/* Right Column: Contact & Newsletter */}
          <div className="footer-col">
            <h4>Contact &amp; Newsletter</h4>
            <p className="footer-subtext">
              Get early access to free tools, exclusive bundles, and weekly releases.
            </p>
            <form className="newsletter-form" onSubmit={handleSubscribe}>
              <input
                type="email"
                required
                placeholder="Enter your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-label="Email address for newsletter"
              />
              <button type="submit" className="btn btn-primary newsletter-btn" disabled={busy} aria-label="Subscribe">
                {busy ? '...' : <ArrowRight size={16} />}
              </button>
            </form>
            <div className="footer-contact-meta">
              <a href={`mailto:${SITE.email}`}>
                <Mail size={14} /> {SITE.email}
              </a>
              <a href={SITE.whatsappUrl} target="_blank" rel="noreferrer">
                <MessageCircle size={14} /> {SITE.whatsappNumber}
              </a>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {SITE.copyrightYear} {SITE.brand} · Founded by Sahil Verma. All rights reserved.</span>
          <span>Secure Cashfree Payments · Verified Digital Delivery</span>
        </div>
      </div>
    </footer>
  );
}