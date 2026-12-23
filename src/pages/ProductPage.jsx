// src/pages/ProductPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Download,
  Heart,
  Maximize2,
  MessageCircle,
  Package,
  Share2,
  Shield,
  Smartphone,
  Star,
  X,
  Zap,
} from 'lucide-react';
import {
  SITE,
  categoryPath,
  formatINR,
  getCleanDescription,
  getFreeDownloadUrl,
  productPath,
} from '../config/site';
import { trackProductView } from '../services/supabase';
import ProductShelf from '../components/ProductShelf';

function cleanTitle(raw = '') {
  return String(raw)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function cleanShort(raw = '') {
  return String(raw || '')
    .replace(/^short\s*description\s*:\s*/i, '')
    .trim();
}

export default function ProductPage({
  product,
  categories,
  products,
  reviews = [],
  loading,
  wishlist,
  onToggleWishlist,
  onNavigate,
  onQuickView,
  onBuy,
  onReview,
  onNotify,
}) {
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (product?.id && !loading) {
      trackProductView(product.id);
    }
  }, [product?.id, loading]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomOpen]);

  const productReviews = useMemo(() => {
    if (!product) return [];
    return reviews.filter((r) => r.product_id === product.id);
  }, [reviews, product]);

  const ratingSummary = useMemo(() => {
    const count = productReviews.length;
    if (count === 0) {
      return { avg: 0, count: 0, bars: [5, 4, 3, 2, 1].map((s) => ({ star: s, count: 0, pct: 0 })) };
    }
    const sum = productReviews.reduce((acc, r) => acc + Math.max(1, Math.min(5, Number(r.rating) || 5)), 0);
    const avg = sum / count;
    const bars = [5, 4, 3, 2, 1].map((star) => {
      const c = productReviews.filter((r) => Math.round(Number(r.rating) || 5) === star).length;
      return { star, count: c, pct: Math.round((c / count) * 100) };
    });
    return { avg, count, bars };
  }, [productReviews]);

  const related = useMemo(() => {
    if (!product) return [];
    const sameCat = products.filter((p) => p.id !== product.id && p.category_id === product.category_id);
    const others = products.filter((p) => p.id !== product.id && p.category_id !== product.category_id);
    return [...sameCat, ...others].slice(0, 8);
  }, [products, product]);

  // For a free product, surface one related paid product (same category
  // first, featured first) as an upsell. Price/name come from live data only.
  const paidUpsell = useMemo(() => {
    if (!product || Number(product.price || 0) > 0) return null;
    const paid = products.filter((p) => p.id !== product.id && Number(p.price || 0) > 0);
    const ranked = [...paid].sort((a, b) => {
      const score = (p) =>
        (p.category_id === product.category_id ? 2 : 0) + (p.is_featured ? 1 : 0);
      return score(b) - score(a);
    });
    return ranked[0] || null;
  }, [products, product]);

  if (loading) {
    return (
      <main className="page-wrap">
        <div className="container">
          <div className="pdp-grid">
            <div className="sk-box" style={{ aspectRatio: '1 / 1', borderRadius: 24 }} />
            <div style={{ display: 'grid', gap: 14 }}>
              <div className="sk-line sk-sm" />
              <div className="sk-line sk-lg" style={{ height: 34 }} />
              <div className="sk-line sk-md" style={{ height: 26 }} />
              <div className="sk-box" style={{ height: 140, borderRadius: 18 }} />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="page-wrap">
        <div className="container">
          <div className="empty-box">
            <h2>Product unavailable</h2>
            <p>This digital asset could not be found.</p>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('/explore')}>
              <ArrowLeft size={16} /> Browse Marketplace
            </button>
          </div>
        </div>
      </main>
    );
  }

  const isFree = Number(product.price || 0) <= 0;
  const freeUrl = getFreeDownloadUrl(product);
  const title = cleanTitle(product.name);
  const shortText = cleanShort(product.short_description);
  const fullDesc = getCleanDescription(product.description || shortText);
  const parentCat = categories.find((c) => c.id === product.category_id);
  const saved = wishlist.includes(product.id);
  const listedDate = product.created_at
    ? new Date(product.created_at).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  const shareUrl = `${window.location.origin}${productPath(product)}`;

  async function handleShare() {
    const shareData = {
      title,
      text: `${title} (${formatINR(product.price)}) on ${SITE.brand}`,
      url: shareUrl,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(`${shareData.text}\n${shareUrl}`);
        onNotify('Product link copied to clipboard.');
      }
    } catch (err) {
      if (err?.name !== 'AbortError') onNotify('Could not share right now.');
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify('Link copied!');
    } catch {
      onNotify('Could not copy link.');
    }
  }

  return (
    <main className="page-wrap pdp-page">
      <div className="container">
        <div className="breadcrumb">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
          >
            Home
          </a>
          <span>/</span>
          {parentCat ? (
            <a
              href={categoryPath(parentCat)}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(categoryPath(parentCat));
              }}
            >
              {parentCat.name}
            </a>
          ) : (
            <a
              href="/explore"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/explore');
              }}
            >
              Explore
            </a>
          )}
          <span>/</span>
          <strong>{title}</strong>
        </div>

        <div className="pdp-grid">
          {/* Left: High-Res Uncropped Preview Frame with Lightbox Zoom */}
          <div className="pdp-media-col">
            <div
              className={`pdp-media-frame ${product.image_url ? 'is-zoomable' : ''}`}
              onClick={() => product.image_url && setZoomOpen(true)}
              role={product.image_url ? 'button' : undefined}
              tabIndex={product.image_url ? 0 : undefined}
              onKeyDown={(e) => {
                if (product.image_url && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  setZoomOpen(true);
                }
              }}
            >
              {product.image_url ? (
                <>
                  <img src={product.image_url} alt={title} />
                  <span className="pdp-zoom-pill">
                    <Maximize2 size={13} /> Zoom
                  </span>
                </>
              ) : (
                <div className="card-placeholder">V9</div>
              )}
            </div>
          </div>

          {/* Right: High-Conversion Info + Action Card + Spec Tiles */}
          <div className="pdp-info-col">
            <div className="pdp-badge-row">
              <span className={`badge ${isFree ? 'badge-free' : 'badge-paid'}`}>
                {isFree ? 'FREE ACCESS' : 'PAID ASSET'}
              </span>
              {product.is_featured && <span className="badge badge-featured">FEATURED</span>}
              {parentCat && (
                <button
                  type="button"
                  className="pdp-cat-chip"
                  onClick={() => onNavigate(categoryPath(parentCat))}
                >
                  {parentCat.name}
                </button>
              )}
            </div>

            <h1 className="pdp-title">{title}</h1>

            <div className="pdp-meta-strip">
              {ratingSummary.count > 0 ? (
                <a href="#pdp-reviews" className="pdp-rating-pill">
                  <Star size={13} fill="currentColor" />
                  <strong>{ratingSummary.avg.toFixed(1)}</strong>
                  <span>({ratingSummary.count} {ratingSummary.count === 1 ? 'review' : 'reviews'})</span>
                </a>
              ) : (
                <button type="button" className="pdp-rating-pill muted" onClick={() => onReview(product)}>
                  <Star size={13} /> Be the first to review
                </button>
              )}
              {listedDate && (
                <span className="pdp-meta-tag">
                  <Clock size={13} /> Listed {listedDate}
                </span>
              )}
            </div>

            {shortText && <p className="pdp-short-lead">{shortText}</p>}

            {/* Dedicated Buy / Free Download Action Box */}
            <div className="pdp-action-card">
              <div className="pdp-price-header">
                <div>
                  <span className={`pdp-price ${isFree ? 'is-free' : ''}`}>
                    {isFree ? 'FREE' : formatINR(product.price)}
                  </span>
                  <small className="pdp-price-note">
                    {isFree
                      ? 'Zero cost · Direct verified link'
                      : 'One-time payment · Inclusive of all taxes'}
                  </small>
                </div>
                <span className="pdp-stock-pill">
                  <Check size={13} /> Ready Now
                </span>
              </div>

              <div className="pdp-primary-cta">
                {isFree ? (
                  freeUrl ? (
                    <a
                      href={freeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-free btn-lg btn-full"
                    >
                      <Download size={17} /> Free Download <ArrowUpRight size={16} />
                    </a>
                  ) : (
                    <a
                      href={SITE.whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-free btn-lg btn-full"
                    >
                      <MessageCircle size={17} /> Request Free Link on WhatsApp <ArrowUpRight size={16} />
                    </a>
                  )
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-lg btn-full"
                    onClick={() => onBuy(product)}
                  >
                    Buy Now · {formatINR(product.price)} <ArrowUpRight size={17} />
                  </button>
                )}
              </div>

              <div className="pdp-utility-row">
                <button
                  type="button"
                  className={`btn btn-secondary ${saved ? 'is-saved-btn' : ''}`}
                  onClick={() => onToggleWishlist(product.id)}
                >
                  <Heart size={15} fill={saved ? 'currentColor' : 'none'} />
                  {saved ? 'Saved' : 'Save'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleShare}>
                  <Share2 size={15} /> Share
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleCopyLink}>
                  <Copy size={15} /> Copy
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => onReview(product)}>
                  <Star size={15} /> Review
                </button>
              </div>
            </div>

            {isFree && paidUpsell && (
              <aside className="pdp-upsell-card" aria-label="Related paid product">
                <div className="pdp-upsell-copy">
                  <span className="eyebrow">WANT THE FULL VERSION?</span>
                  <h3>{cleanTitle(paidUpsell.name)}</h3>
                  {cleanShort(paidUpsell.short_description) && (
                    <p>{cleanShort(paidUpsell.short_description)}</p>
                  )}
                  <strong>{formatINR(paidUpsell.price)}</strong>
                </div>
                <div className="pdp-upsell-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onBuy(paidUpsell)}
                  >
                    Buy Now
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onNavigate(productPath(paidUpsell))}
                  >
                    View details
                  </button>
                </div>
              </aside>
            )}

            {/* 4-Tile Digital Delivery Specs */}
            <div className="pdp-spec-grid">
              <div className="pdp-spec-tile">
                <Zap size={16} />
                <div>
                  <strong>Instant Delivery</strong>
                  <span>{isFree ? 'Direct download link' : 'Auto-unlock after payment'}</span>
                </div>
              </div>
              <div className="pdp-spec-tile">
                <Shield size={16} />
                <div>
                  <strong>{isFree ? 'Safe & Checked' : 'Cashfree Secured'}</strong>
                  <span>{isFree ? 'Verified resource link' : 'UPI, Cards & Netbanking'}</span>
                </div>
              </div>
              <div className="pdp-spec-tile">
                <Smartphone size={16} />
                <div>
                  <strong>All Devices</strong>
                  <span>Mobile, Tablet &amp; PC</span>
                </div>
              </div>
              <div className="pdp-spec-tile">
                <Package size={16} />
                <div>
                  <strong>Direct Support</strong>
                  <span>WhatsApp &amp; Email help</span>
                </div>
              </div>
            </div>

            {/* Full Description */}
            <div className="pdp-desc-card">
              <h3>About this asset</h3>
              <p className="detail-desc">
                {fullDesc || 'Curated digital product prepared for instant use.'}
              </p>
            </div>
          </div>
        </div>

        {/* Product Ratings & Reviews Section */}
        <section className="pdp-reviews-section" id="pdp-reviews">
          <div className="ap-section-head">
            <h2 className="ap-two-tone">
              Ratings &amp; Reviews. <span>Customer experience.</span>
            </h2>
            <button type="button" className="btn btn-secondary" onClick={() => onReview(product)}>
              <Star size={15} /> Write a Review
            </button>
          </div>

          <div className="pdp-reviews-layout">
            <div className="pdp-rating-box">
              <div className="pdp-big-score">
                <strong>{ratingSummary.count > 0 ? ratingSummary.avg.toFixed(1) : '—'}</strong>
                <div>
                  <div className="review-stars" aria-hidden="true">
                    {ratingSummary.count > 0
                      ? '★'.repeat(Math.round(ratingSummary.avg))
                      : '☆☆☆☆☆'}
                  </div>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {ratingSummary.count} {ratingSummary.count === 1 ? 'customer review' : 'customer reviews'}
                  </span>
                </div>
              </div>

              <div className="pdp-bars">
                {ratingSummary.bars.map((b) => (
                  <div className="pdp-bar-row" key={b.star}>
                    <span>{b.star}★</span>
                    <div className="pdp-bar-track">
                      <div className="pdp-bar-fill" style={{ width: `${b.pct}%` }} />
                    </div>
                    <small>{b.count}</small>
                  </div>
                ))}
              </div>
            </div>

            <div className="pdp-review-list">
              {productReviews.length === 0 ? (
                <div className="empty-box">
                  No reviews for this item yet. Have you used it? Share your feedback!
                </div>
              ) : (
                productReviews.map((rev) => (
                  <article key={rev.id} className="review-card">
                    <div className="review-stars">
                      {'★'.repeat(Math.max(1, Math.min(5, Number(rev.rating) || 5)))}
                    </div>
                    <h3>{rev.title || 'Customer review'}</h3>
                    <p>{rev.review_text}</p>
                    <div className="review-author">{rev.customer_name}</div>
                  </article>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Related Shelf */}
      {related.length > 0 && (
        <ProductShelf
          eyebrow="MORE FROM V0RIX9"
          title="You may also like"
          subtitle="Similar tools & curated bundles."
          items={related}
          wishlist={wishlist}
          onToggleWishlist={onToggleWishlist}
          onNavigate={onNavigate}
          onQuickView={onQuickView}
          variant="gallery"
        />
      )}

      {/* Fullscreen Image Lightbox Modal */}
      {zoomOpen && product.image_url && (
        <div
          className="pdp-lightbox"
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Full preview of ${title}`}
        >
          <button
            type="button"
            className="pdp-lightbox-close"
            onClick={() => setZoomOpen(false)}
            aria-label="Close preview"
          >
            <X size={20} />
          </button>
          <img
            src={product.image_url}
            alt={title}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Mobile Sticky Bottom Buy / Free Download Bar */}
      <div className="pdp-sticky-bar">
        <div className="pdp-sticky-price">
          <small>{isFree ? 'Zero Cost' : 'Total Price'}</small>
          <strong className={isFree ? 'is-free' : ''}>
            {isFree ? 'FREE' : formatINR(product.price)}
          </strong>
        </div>

        <button
          type="button"
          className={`hdr-icon-btn ${saved ? 'is-saved-btn' : ''}`}
          onClick={() => onToggleWishlist(product.id)}
          aria-label={saved ? 'Remove from wishlist' : 'Save'}
        >
          <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
        </button>

        {isFree ? (
          freeUrl ? (
            <a
              href={freeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-free pdp-sticky-cta"
            >
              <Download size={16} /> Free Download
            </a>
          ) : (
            <a
              href={SITE.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-free pdp-sticky-cta"
            >
              Get Free Link
            </a>
          )
        ) : (
          <button
            type="button"
            className="btn btn-primary pdp-sticky-cta"
            onClick={() => onBuy(product)}
          >
            Buy Now <ArrowUpRight size={16} />
          </button>
        )}
      </div>
    </main>
  );
}