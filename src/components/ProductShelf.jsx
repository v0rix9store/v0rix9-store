// src/components/ProductShelf.jsx
import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Eye, Heart } from 'lucide-react';
import { cleanDisplayLabel, formatINR, productPath } from '../config/site';
import { tiltLeave, tiltMove } from '../hooks/useTilt';

export function formatCleanTitle(raw = '') {
  return String(raw)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

export function formatCleanDesc(raw = '') {
  return String(raw)
    .replace(/^short\s*description\s*:\s*/i, '')
    .trim();
}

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

const SHOWCASE_TINTS = ['rose', 'sky', 'lavender', 'silver', 'mint', 'amber'];

export function ProductCard({
  item,
  saved,
  onToggleWishlist,
  onNavigate,
  onQuickView,
  variant = 'gallery',
  tintIndex = 0,
  staggerIndex = 0,
}) {
  const isFree = Number(item.price || 0) <= 0;
  const href = productPath(item);
  const title = formatCleanTitle(item.name || 'Digital Asset');
  const desc = formatCleanDesc(
    item.short_description || 'Curated digital tool & asset ready for instant use.'
  );
  const cardDelay = `${(staggerIndex % 5) * 85}ms`;

  if (variant === 'showcase') {
    const tint = SHOWCASE_TINTS[tintIndex % SHOWCASE_TINTS.length];
    return (
      <article
        className={`ap-showcase-card ap-showcase-product v9-stagger-card v9-tilt-card tint-${tint}`}
        style={{ '--card-delay': cardDelay }}
        data-tilt-max="7"
        onMouseMove={tiltMove}
        onMouseLeave={tiltLeave}
        onClick={() => onNavigate(href)}
        role="link"
        tabIndex={0}
        aria-label={title}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onNavigate(href);
          }
        }}
      >
        <div className="ap-card-corner-tools">
          {onQuickView && (
            <button
              type="button"
              className="ap-tool-dot"
              onClick={(e) => {
                e.stopPropagation();
                onQuickView(item);
              }}
              aria-label={`Quick view ${title}`}
              title="Quick View"
            >
              <Eye size={15} />
            </button>
          )}
          <button
            type="button"
            className={`ap-tool-dot ${saved ? 'saved' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(item.id);
            }}
            aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
            title={saved ? 'Saved' : 'Save'}
          >
            <Heart size={15} fill={saved ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="ap-showcase-head">
          <span className="ap-showcase-eyebrow">
            {isFree ? 'FREE DROP' : item.is_featured ? 'FEATURED' : cleanDisplayLabel(item.product_type || 'NEW')}
          </span>
          <h3 className="ap-showcase-title">{title}</h3>
          <p className="ap-showcase-price">
            {isFree ? 'Free Download' : `From ${formatINR(item.price)}`}
          </p>
        </div>

        <div className="ap-showcase-media square-fit">
          {isFree && <span className="v9-free-badge">FREE</span>}
          {item.image_url ? (
            <img src={item.image_url} alt={title} loading="lazy" decoding="async" width="640" height="640" />
          ) : (
            <div className="ap-gallery-placeholder">V9</div>
          )}
        </div>

        <span className="ap-circle-cta" aria-hidden="true">
          <ChevronRight size={19} />
        </span>
      </article>
    );
  }

  return (
    <article
      className="ap-gallery-card v9-stagger-card v9-tilt-card"
      style={{ '--card-delay': cardDelay }}
      data-tilt-max="8"
      onMouseMove={tiltMove}
      onMouseLeave={tiltLeave}
      onClick={() => onNavigate(href)}
      role="link"
      tabIndex={0}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onNavigate(href);
        }
      }}
    >
      <div className="ap-card-corner-tools">
        {onQuickView && (
          <button
            type="button"
            className="ap-tool-dot"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(item);
            }}
            aria-label={`Quick view ${title}`}
            title="Quick View"
          >
            <Eye size={15} />
          </button>
        )}
        <button
          type="button"
          className={`ap-tool-dot ${saved ? 'saved' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(item.id);
          }}
          aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          title={saved ? 'Saved' : 'Save'}
        >
          <Heart size={15} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="ap-gallery-stage">
        {isFree && <span className="v9-free-badge">FREE</span>}
        {item.image_url ? (
          <img src={item.image_url} alt={title} loading="lazy" decoding="async" width="640" height="640" />
        ) : (
          <div className="ap-gallery-placeholder">V9</div>
        )}
      </div>

      <div className="ap-gallery-dots" aria-hidden="true">
        <span className={`dot ${isFree ? 'dot-green' : 'dot-crimson'}`} />
        <span className="dot dot-silver" />
        <span className="dot dot-dark" />
      </div>

      <div className="ap-gallery-body">
        <span className={`ap-gallery-tag ${isFree ? 'is-free' : ''}`}>
          {isFree ? 'Free' : item.is_featured ? 'Featured' : 'New'}
        </span>
        <h3 className="ap-gallery-title">{title}</h3>
        <p className="ap-gallery-desc">{desc}</p>

        <div className="ap-gallery-foot">
          <span className={`ap-gallery-price ${isFree ? 'is-free' : ''}`}>
            {isFree ? 'FREE' : formatINR(item.price)}
          </span>
          <span className="ap-gallery-arrow" aria-hidden="true">
            <ChevronRight size={17} />
          </span>
        </div>
      </div>
    </article>
  );
}

export default function ProductShelf({
  id,
  eyebrow,
  title,
  subtitle = '',
  items,
  wishlist,
  onToggleWishlist,
  onNavigate,
  onQuickView,
  viewAllHref = '',
  variant = 'gallery',
  emptyText = 'No products added here yet.',
}) {
  const sectionRef = useRef(null);
  const trackRef = useRef(null);
  const [inView, setInView] = useState(false);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(true);

  // Guaranteed scroll-motion reveal (triggers reliably even for async Supabase shelves)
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
  }, [inView, items.length]);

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
  }, [items.length, variant]);

  const scrollShelf = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.min(360, el.clientWidth * 0.82);
    glideHorizontal(el, dir * distance, 560);
  };

  return (
    <section
      ref={sectionRef}
      className={`ap-section v9-motion-section ${inView ? 'v9-inview' : ''}`}
      id={id}
    >
      <div className="container">
        <div className="ap-section-head v9-motion-head">
          <div>
            {eyebrow && <div className="eyebrow" style={{ marginBottom: 4 }}>{eyebrow}</div>}
            <h2 className="ap-two-tone">
              {title}. {subtitle && <span>{subtitle}</span>}
            </h2>
          </div>

          {viewAllHref && (
            <a
              href={viewAllHref}
              className="section-view-all"
              onClick={(e) => {
                e.preventDefault();
                onNavigate(viewAllHref);
              }}
            >
              View All <ArrowUpRight size={15} />
            </a>
          )}
        </div>

        {items.length === 0 ? (
          <div className="empty-box">{emptyText}</div>
        ) : (
          <>
            <div className="ap-carousel-track" ref={trackRef} onScroll={syncButtons}>
              {items.map((item, idx) => (
                <ProductCard
                  key={item.id}
                  item={item}
                  saved={wishlist.includes(item.id)}
                  onToggleWishlist={onToggleWishlist}
                  onNavigate={onNavigate}
                  onQuickView={onQuickView}
                  variant={variant}
                  tintIndex={idx}
                  staggerIndex={idx}
                />
              ))}
            </div>

            {items.length > 1 && (
              <div className="ap-carousel-nav">
                <button
                  type="button"
                  className="ap-nav-arrow"
                  onClick={() => scrollShelf(-1)}
                  disabled={!canLeft}
                  aria-label="Scroll left"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  className="ap-nav-arrow"
                  onClick={() => scrollShelf(1)}
                  disabled={!canRight}
                  aria-label="Scroll right"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}