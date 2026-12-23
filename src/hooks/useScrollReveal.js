// src/hooks/useScrollReveal.js
// Adds .is-revealed to .v9-reveal descendants as they enter the viewport.
// The container gets .v9-reveal-ready first, so content is never hidden
// when JS/IntersectionObserver is unavailable.
import { useEffect } from 'react';

export default function useScrollReveal(containerRef, deps = []) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return undefined;
    if (typeof IntersectionObserver === 'undefined') return undefined;

    root.classList.add('v9-reveal-ready');
    const targets = Array.from(root.querySelectorAll('.v9-reveal:not(.is-revealed)'));
    if (!targets.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
