// src/components/Hero.jsx
import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SITE } from '../config/site';

export default function Hero({ theme = 'dark', totalCount = 0, freeCount = 0, onExplore, onOpenFree }) {
  const isDay = theme === 'light';
  const nightLogo = SITE?.logoNight || SITE?.logo || '/v0rix9-logo1.png';
  const dayFallback = SITE?.logoDayFallback || '/v0rix9-logo.jpg';
  const [daySrc, setDaySrc] = useState(SITE?.logoDay || '/v0rix9-logo.png');

  const scrollToContent = () => {
    const targetEl =
      document.getElementById('categories') || document.getElementById('featured');
    if (!targetEl) {
      if (onExplore) onExplore();
      return;
    }
    const startY = window.scrollY;
    const targetY = Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - 68);
    const distance = targetY - startY;
    if (Math.abs(distance) < 2) return;

    const startTime = performance.now();
    const duration = 720;
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
      window.scrollTo(0, startY + distance * eased);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  return (
    <section
      className={`hero-fullscreen ${isDay ? 'is-day' : 'is-night'}`}
      aria-label={SITE?.brand || 'V0RIX9'}
    >
      <div className="hero-bg-glow" aria-hidden="true" />
      <div className="hero-sparks" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>

      <div className="hero-stage-full">
        <span className="hero-wave wave-a" aria-hidden="true" />
        <span className="hero-wave wave-b" aria-hidden="true" />

        <svg className="hero-kinetic-ring ring-outer-cw" viewBox="0 0 640 640" aria-hidden="true">
          <defs>
            <linearGradient id="v9ArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff1e4d" stopOpacity="1" />
              <stop offset="50%" stopColor="#e2e6f0" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#ff1e4d" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <circle cx="320" cy="320" r="300" className="k-ring-track" />
          <circle
            cx="320"
            cy="320"
            r="300"
            stroke="url(#v9ArcGrad)"
            className="k-ring-arc-main"
            strokeDasharray="360 280 200 1050"
          />
          <circle cx="320" cy="20" r="6.5" className="k-ring-orb" />
          <circle cx="320" cy="620" r="5" className="k-ring-orb-alt" />
        </svg>

        <svg className="hero-kinetic-ring ring-inner-ccw" viewBox="0 0 640 640" aria-hidden="true">
          <circle
            cx="320"
            cy="320"
            r="256"
            className="k-ring-arc-sub"
            strokeDasharray="240 240 140 990"
          />
          <circle cx="576" cy="320" r="5" className="k-ring-orb" />
          <circle cx="64" cy="320" r="4.5" className="k-ring-orb-alt" />
        </svg>

        <div className="hero-logo-stack">
          {/* Only the active theme's emblem is rendered, so shoppers do not
              download both large logo images on first load. */}
          {isDay ? (
            <img
              src={daySrc}
              alt="V0RIX9 emblem"
              width="1402"
              height="1122"
              fetchPriority="high"
              onError={() => {
                if (daySrc !== dayFallback) setDaySrc(dayFallback);
              }}
              className="hero-full-logo logo-day is-visible"
            />
          ) : (
            <img
              src={nightLogo}
              alt="V0RIX9 emblem"
              width="1402"
              height="1122"
              fetchPriority="high"
              className="hero-full-logo logo-night is-visible"
            />
          )}
        </div>

        <div className="hero-copy">
          <h1 className="hero-headline">
            Digital tools, courses &amp; creator packs — ready to download.
          </h1>
          <p className="hero-subtext">
            Curated free and paid resources for creators, students, and builders.
            {totalCount > 0
              ? ` Browse ${totalCount} products${freeCount > 0 ? `, including ${freeCount} free in the Free Vault` : ''}.`
              : ''}
          </p>
          <div className="hero-cta-row">
            <button type="button" className="btn btn-primary btn-lg" onClick={onExplore}>
              Shop featured products
            </button>
            <button type="button" className="btn btn-free btn-lg" onClick={onOpenFree}>
              Open the Free Vault
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="hero-scroll-cue"
        onClick={scrollToContent}
        aria-label="Explore store below"
      >
        <span className="cue-pulse-ring" aria-hidden="true" />
        <span className="cue-chevrons" aria-hidden="true">
          <ChevronDown size={18} className="cue-chev-1" />
          <ChevronDown size={18} className="cue-chev-2" />
        </span>
      </button>
    </section>
  );
}