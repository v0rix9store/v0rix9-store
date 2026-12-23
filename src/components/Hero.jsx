// src/components/Hero.jsx
import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SITE } from '../config/site';

export default function Hero({
  theme = 'dark',
  totalCount = 0,
  freeCount = 0,
  categoryCount = 0,
  onExplore,
  onOpenFree,
}) {
  const isDay = theme === 'light';
  const nightLogo = SITE?.logoNight || SITE?.logo || '/v0rix9-logo1.png';
  const dayFallback = SITE?.logoDayFallback || '/v0rix9-logo.jpg';
  const [daySrc, setDaySrc] = useState(SITE?.logoDay || '/v0rix9-logo.png');
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);

  // Lightweight canvas starfield (hero only). Skipped for reduced motion;
  // pauses offscreen / when the tab is hidden; full cleanup on unmount.
  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let raf = 0;
    let running = true;
    let visible = true;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let particles = [];

    const seed = () => {
      const count = Math.max(28, Math.min(80, Math.floor(width / 16)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.6 + Math.random() * 1.7,
        vy: -(0.12 + Math.random() * 0.38),
        vx: (Math.random() - 0.5) * 0.14,
        phase: Math.random() * Math.PI * 2,
        red: Math.random() < 0.42,
      }));
    };

    const resize = () => {
      const rect = section.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const draw = (now) => {
      if (!running) return;
      raf = requestAnimationFrame(draw);
      if (!visible || document.hidden) return;
      ctx.clearRect(0, 0, width, height);
      for (const pt of particles) {
        pt.y += pt.vy;
        pt.x += pt.vx + Math.sin(now / 1600 + pt.phase) * 0.08;
        if (pt.y < -4) { pt.y = height + 4; pt.x = Math.random() * width; }
        if (pt.x < -4) pt.x = width + 4;
        if (pt.x > width + 4) pt.x = -4;
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now / 900 + pt.phase));
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fillStyle = pt.red
          ? `rgba(255, 45, 85, ${(0.75 * twinkle).toFixed(3)})`
          : `rgba(226, 232, 245, ${(0.65 * twinkle).toFixed(3)})`;
        ctx.fill();
      }
    };

    resize();
    raf = requestAnimationFrame(draw);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(section);
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => { visible = Boolean(entries[0]?.isIntersecting); })
        : null;
    if (io) io.observe(section);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
    };
  }, []);

  // 3D emblem tilt + layered parallax, lerped via rAF. Fine pointers only.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;

    let raf = 0;
    let tx = 0; let ty = 0; let cx = 0; let cy = 0; let active = false;

    const apply = () => {
      cx += (tx - cx) * 0.085;
      cy += (ty - cy) * 0.085;
      section.style.setProperty('--hero-px', cx.toFixed(4));
      section.style.setProperty('--hero-py', cy.toFixed(4));
      const img = section.querySelector('.hero-full-logo');
      if (img) {
        img.style.transform =
          `perspective(1100px) rotateX(${(-cy * 11).toFixed(2)}deg) ` +
          `rotateY(${(cx * 13).toFixed(2)}deg) scale(1.02)`;
      }
      if (active || Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) {
        raf = requestAnimationFrame(apply);
      } else {
        raf = 0;
        if (img) img.style.transform = '';
        section.style.removeProperty('--hero-px');
        section.style.removeProperty('--hero-py');
      }
    };
    const ensure = () => { if (!raf) raf = requestAnimationFrame(apply); };
    const onMove = (e) => {
      const rect = section.getBoundingClientRect();
      tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      active = true;
      ensure();
    };
    const onLeave = () => { active = false; tx = 0; ty = 0; ensure(); };

    section.addEventListener('pointermove', onMove, { passive: true });
    section.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
    };
  }, []);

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
      ref={sectionRef}
      className={`hero-fullscreen hero-3d ${isDay ? 'is-day' : 'is-night'}`}
      aria-label={SITE?.brand || 'V0RIX9'}
    >
      <div className="hero-aurora" aria-hidden="true" />
      <div className="hero-grid-floor" aria-hidden="true" />
      <canvas ref={canvasRef} className="hero-particles" aria-hidden="true" />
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

        {(totalCount > 0 || freeCount > 0 || categoryCount > 0) && (
          <div className="hero-stat-chips" aria-hidden="true">
            {totalCount > 0 && (
              <span className="hero-chip chip-a">
                <strong>{totalCount}</strong> products
              </span>
            )}
            {freeCount > 0 && (
              <span className="hero-chip chip-b">
                <strong>{freeCount}</strong> free drops
              </span>
            )}
            {categoryCount > 0 && (
              <span className="hero-chip chip-c">
                <strong>{categoryCount}</strong> collections
              </span>
            )}
            <span className="hero-chip chip-d">Instant download</span>
          </div>
        )}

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
            <button type="button" className="btn btn-primary btn-lg hero-btn" onClick={onExplore}>
              Shop featured products
            </button>
            <button type="button" className="btn btn-free btn-lg hero-btn" onClick={onOpenFree}>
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