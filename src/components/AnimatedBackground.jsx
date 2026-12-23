// src/components/AnimatedBackground.jsx
// Site-wide animated backdrop: drifting aurora orbs + dot grid + grain (CSS)
// and a lightweight twinkling starfield (canvas). Purely decorative:
// fixed behind all storefront content, pointer-events none, aria-hidden.
// Payment/checkout code is not involved in any way.
import React, { useEffect, useRef } from 'react';

export default function AnimatedBackground({ theme = 'dark' }) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const isDay = theme === 'light';

  // Twinkling starfield. DPR-capped, fewer stars on small screens, pauses
  // when the tab is hidden, static single frame for reduced motion.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let raf = 0;
    let running = true;
    let width = 0;
    let height = 0;
    let stars = [];

    const seed = () => {
      const area = width * height;
      const cap = width < 640 ? 46 : 96;
      const count = Math.max(26, Math.min(cap, Math.floor(area / 16000)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.5 + Math.random() * 1.5,
        vy: -(0.03 + Math.random() * 0.1),
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 0.9,
        tint: Math.random(),
      }));
    };

    const paint = (now) => {
      ctx.clearRect(0, 0, width, height);
      for (const star of stars) {
        const twinkle = reduced
          ? 0.7
          : 0.3 + 0.7 * (0.5 + 0.5 * Math.sin((now / 1100) * star.speed + star.phase));
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        if (isDay) {
          ctx.fillStyle =
            star.tint < 0.45
              ? `rgba(200, 16, 46, ${(0.34 * twinkle).toFixed(3)})`
              : star.tint < 0.75
                ? `rgba(124, 58, 237, ${(0.3 * twinkle).toFixed(3)})`
                : `rgba(15, 17, 23, ${(0.26 * twinkle).toFixed(3)})`;
        } else {
          ctx.fillStyle =
            star.tint < 0.4
              ? `rgba(255, 92, 122, ${(0.8 * twinkle).toFixed(3)})`
              : star.tint < 0.68
                ? `rgba(196, 181, 253, ${(0.62 * twinkle).toFixed(3)})`
                : `rgba(232, 236, 245, ${(0.66 * twinkle).toFixed(3)})`;
        }
        ctx.fill();
      }
    };

    const draw = (now) => {
      if (!running) return;
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      for (const star of stars) {
        star.y += star.vy;
        star.x += Math.sin(now / 2400 + star.phase) * 0.03;
        if (star.y < -4) {
          star.y = height + 4;
          star.x = Math.random() * width;
        }
        if (star.x < -4) star.x = width + 4;
        if (star.x > width + 4) star.x = -4;
      }
      paint(now);
    };

    let resizeTimer = 0;
    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      if (reduced) paint(0);
    };
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 160);
    };

    resize();
    if (!reduced) raf = requestAnimationFrame(draw);
    window.addEventListener('resize', onResize);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    };
  }, [isDay]);

  // Gentle scroll parallax: the aurora layer eases a few px as the page
  // scrolls, so the background feels alive on every section. Transform-only,
  // rAF-throttled, disabled for reduced motion.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let raf = 0;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY || 0;
      root.style.setProperty('--v9-bg-shift', `${(Math.sin(y / 1100) * 34).toFixed(1)}px`);
      root.style.setProperty('--v9-bg-shift-y', `${(Math.cos(y / 1400) * 22).toFixed(1)}px`);
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        raf = requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div ref={rootRef} className="v9-bg" aria-hidden="true">
      <div className="v9-bg-orbs">
        <span className="v9-orb v9-orb-rose" />
        <span className="v9-orb v9-orb-violet" />
        <span className="v9-orb v9-orb-ember" />
        <span className="v9-orb v9-orb-silver" />
      </div>
      <div className="v9-bg-grid" />
      <canvas ref={canvasRef} className="v9-bg-stars" />
      <div className="v9-bg-grain" />
      <div className="v9-bg-vignette" />
    </div>
  );
}
