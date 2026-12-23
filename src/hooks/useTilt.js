// src/hooks/useTilt.js
// Lightweight 3D tilt for cards: pointer-tracked rotateX/rotateY with
// requestAnimationFrame lerp smoothing. No dependencies, transform/opacity
// only. Disabled for touch/coarse pointers and prefers-reduced-motion.
//
// Usage: <article onMouseMove={tiltMove} onMouseLeave={tiltLeave} data-tilt-max="7">
// CSS vars --mx / --my (percent) are set for glare positioning.

const states = new WeakMap();

function canTilt() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

function getState(el) {
  let s = states.get(el);
  if (!s) {
    s = { rx: 0, ry: 0, trx: 0, try_: 0, lift: 0, tlift: 0, raf: 0, hover: false };
    states.set(el, s);
  }
  return s;
}

function loop(el) {
  const s = getState(el);
  const ease = 0.14;
  s.rx += (s.trx - s.rx) * ease;
  s.ry += (s.try_ - s.ry) * ease;
  s.lift += (s.tlift - s.lift) * ease;

  const settled =
    Math.abs(s.trx - s.rx) < 0.02 &&
    Math.abs(s.try_ - s.ry) < 0.02 &&
    Math.abs(s.tlift - s.lift) < 0.05;

  if (!s.hover && settled) {
    el.style.transform = '';
    el.classList.remove('v9-tilting');
    s.raf = 0;
    s.rx = 0;
    s.ry = 0;
    s.lift = 0;
    return;
  }

  el.style.transform =
    `perspective(950px) rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg) ` +
    `translateY(${s.lift.toFixed(2)}px) scale(1.015)`;
  s.raf = requestAnimationFrame(() => loop(el));
}

function ensureLoop(el) {
  const s = getState(el);
  if (!s.raf) s.raf = requestAnimationFrame(() => loop(el));
}

export function tiltMove(event) {
  const el = event.currentTarget;
  if (!el || !canTilt()) return;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const px = (event.clientX - rect.left) / rect.width;
  const py = (event.clientY - rect.top) / rect.height;
  const max = Number(el.dataset.tiltMax || 7);
  const s = getState(el);
  s.hover = true;
  s.try_ = (px - 0.5) * 2 * max;
  s.trx = -(py - 0.5) * 2 * max;
  s.tlift = -6;
  el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  el.classList.add('v9-tilting');
  ensureLoop(el);
}

export function tiltLeave(event) {
  const el = event.currentTarget;
  if (!el) return;
  const s = getState(el);
  s.hover = false;
  s.trx = 0;
  s.try_ = 0;
  s.tlift = 0;
  ensureLoop(el);
}
