// src/components/CategoryBento.jsx
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { categoryPath, cleanDisplayLabel } from '../config/site';
import { tiltLeave, tiltMove } from '../hooks/useTilt';

const TINT_THEMES = ['rose', 'sky', 'lavender', 'silver', 'mint', 'amber'];

function glideHorizontal(el, deltaX, duration = 560) {
  if (!el) return;
  if (el.__v9ScrollRaf) cancelAnimationFrame(el.__v9ScrollRaf);

  const start = el.scrollLeft;
  const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
  const target = Math.max(0, Math.min(maxScroll, start + deltaX));
  const change = target - start;
  if (Math.abs(change) < 1) return;

  const prevSnap = el.style.scrollSnapType;
  el.style.scrollSnapType = 'none';
  const startTime = performance.now();

  const tick = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 4);
    el.scrollLeft = start + change * eased;
    if (t < 1) {
      el.__v9ScrollRaf = requestAnimationFrame(tick);
    } else {
      el.scrollLeft = target;
      el.style.scrollSnapType = prevSnap || '';
      el.__v9ScrollRaf = null;
    }
  };
  el.__v9ScrollRaf = requestAnimationFrame(tick);
}

export default function CategoryBento({ categories, products, onNavigate }) {
  const sectionRef = useRef(null);
  const trackRef = useRef(null);
  const [inView, setInView] = useState(false);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(true);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || inView) return;

    const checkVisible = () => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) {
        setInView(true);
        return true;
      }
      return false;
    };

    if (checkVisible()) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(node);

    const onScroll = () => {
      if (checkVisible()) {
        observer.disconnect();
        window.removeEventListener('scroll', onScroll);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [inView, categories.length]);

  const syncButtons = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 8);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    syncButtons();
    window.addEventListener('resize', syncButtons);
    return () => window.removeEventListener('resize', syncButtons);
  }, [categories.length]);

  const move = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.min(390, el.clientWidth * 0.82);
    glideHorizontal(el, dir * step, 560);
  };

  const allCards = [
    {
      id: 'all',
      name: 'Complete Vault',
      eyebrow: 'ALL COLLECTIONS',
      subtitle: `${products.length} free & paid digital assets in one place.`,
      href: '/category/all',
      image_url: '',
    },
    ...categories
      .map((cat) => ({ cat, count: products.filter((p) => p.category_id === cat.id).length }))
      .filter(({ count }) => count > 0)
      .map(({ cat, count }) => ({
        ...cat,
        name: cleanDisplayLabel(cat.name),
        eyebrow: `${count} ${count === 1 ? 'ITEM' : 'ITEMS'} AVAILABLE`,
        subtitle: `Explore curated ${cleanDisplayLabel(cat.name).toLowerCase()} & digital tools.`,
        href: categoryPath(cat),
      })),
  ];

  return (
    <section
      ref={sectionRef}
      className={`ap-section v9-motion-section ${inView ? 'v9-inview' : ''}`}
      id="categories"
    >
      <div className="container">
        <div className="ap-section-head v9-motion-head">
          <h2 className="ap-two-tone">
            Categories. <span>Pick a collection to dive in.</span>
          </h2>
        </div>

        <div className="ap-carousel-track" ref={trackRef} onScroll={syncButtons}>
          {allCards.map((cat, idx) => {
            const tint = TINT_THEMES[idx % TINT_THEMES.length];
            return (
              <article
                key={cat.id}
                className={`ap-showcase-card v9-stagger-card v9-tilt-card v9-category-card tint-${tint}`}
                style={{ '--card-delay': `${(idx % 5) * 85}ms` }}
                data-tilt-max="6"
                onMouseMove={tiltMove}
                onMouseLeave={tiltLeave}
                onClick={() => onNavigate(cat.href)}
                role="link"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onNavigate(cat.href);
                  }
                }}
              >
                <div className="ap-showcase-head">
                  <span className="ap-showcase-eyebrow">{cat.eyebrow}</span>
                  <h3 className="ap-showcase-title">{cat.name}</h3>
                  <p className="ap-showcase-sub">{cat.subtitle}</p>
                </div>

                <div className="ap-showcase-media">
                  {cat.image_url ? (
                    <img src={cat.image_url} alt={cat.name} loading="lazy" decoding="async" width="640" height="640" />
                  ) : (
                    <div className="ap-showcase-all-art">
                      <Layers size={42} />
                      <span>V0RIX9 VAULT</span>
                    </div>
                  )}
                </div>

                <span className="ap-circle-cta" aria-hidden="true">
                  <ChevronRight size={19} />
                </span>
              </article>
            );
          })}
        </div>

        <div className="ap-carousel-nav">
          <button
            type="button"
            className="ap-nav-arrow"
            onClick={() => move(-1)}
            disabled={!canLeft}
            aria-label="Scroll categories left"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className="ap-nav-arrow"
            onClick={() => move(1)}
            disabled={!canRight}
            aria-label="Scroll categories right"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
    </section>
  );
}