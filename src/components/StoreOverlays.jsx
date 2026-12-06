// src/components/StoreOverlays.jsx
import React, { useEffect } from 'react';
import {
  ArrowUpRight,
  Check,
  Download,
  ExternalLink,
  Heart,
  Shield,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  SITE,
  formatINR,
  getCleanDescription,
  getFreeDownloadUrl,
  productPath,
} from '../config/site';

function cleanTitle(raw = '') {
  return String(raw)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function cleanDesc(raw = '') {
  return getCleanDescription(raw)
    .replace(/^short\s*description\s*:\s*/i, '')
    .trim();
}

/* =========================================================
   1. SLIDE-OVER WISHLIST DRAWER
   ========================================================= */
export function WishlistDrawer({
  open,
  items,
  onClose,
  onRemove,
  onClearAll,
  onNavigate,
  onBuy,
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="v9-drawer-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Saved Wishlist"
    >
      <aside className="v9-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="v9-drawer-head">
          <div>
            <span className="eyebrow">SAVED VAULT</span>
            <h3>
              Wishlist <span>({items.length})</span>
            </h3>
          </div>
          <button
            type="button"
            className="hdr-icon-btn"
            onClick={onClose}
            aria-label="Close wishlist"
          >
            <X size={18} />
          </button>
        </div>

        <div className="v9-drawer-body">
          {items.length === 0 ? (
            <div className="v9-drawer-empty">
              <div className="v9-drawer-empty-icon">
                <Heart size={26} />
              </div>
              <h4>No saved items yet</h4>
              <p>Tap the heart icon on any product or bundle to save it here for quick access.</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onClose();
                  document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                Explore Store <ArrowUpRight size={15} />
              </button>
            </div>
          ) : (
            <div className="v9-drawer-list">
              {items.map((item) => {
                const isFree = Number(item.price || 0) <= 0;
                const freeUrl = getFreeDownloadUrl(item);
                const title = cleanTitle(item.name);
                const href = productPath(item);

                return (
                  <article className="v9-drawer-item" key={item.id}>
                    <button
                      type="button"
                      className="v9-drawer-thumb"
                      onClick={() => {
                        onClose();
                        onNavigate(href);
                      }}
                    >
                      {item.image_url ? (
                        <img src={item.image_url} alt={title} loading="lazy" />
                      ) : (
                        <span>V9</span>
                      )}
                    </button>

                    <div className="v9-drawer-info">
                      <button
                        type="button"
                        className="v9-drawer-title"
                        onClick={() => {
                          onClose();
                          onNavigate(href);
                        }}
                      >
                        {title}
                      </button>

                      <div className="v9-drawer-price-row">
                        <strong className={isFree ? 'is-free' : ''}>{formatINR(item.price)}</strong>
                        <span className="muted">{isFree ? 'Free access' : 'Instant unlock'}</span>
                      </div>

                      <div className="v9-drawer-actions">
                        {isFree ? (
                          freeUrl ? (
                            <a
                              href={freeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="v9-mini-btn is-free"
                            >
                              <Download size={13} /> Download
                            </a>
                          ) : (
                            <button
                              type="button"
                              className="v9-mini-btn is-free"
                              onClick={() => {
                                onClose();
                                onNavigate(href);
                              }}
                            >
                              Open <ArrowUpRight size={13} />
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            className="v9-mini-btn is-primary"
                            onClick={() => {
                              onClose();
                              onBuy(item);
                            }}
                          >
                            <ShoppingBag size={13} /> Buy Now
                          </button>
                        )}

                        <button
                          type="button"
                          className="v9-mini-btn"
                          onClick={() => {
                            onClose();
                            onNavigate(href);
                          }}
                        >
                          Details
                        </button>

                        <button
                          type="button"
                          className="v9-mini-icon-del"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remove ${title}`}
                          title="Remove"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="v9-drawer-foot">
            <button type="button" className="btn btn-secondary" onClick={onClearAll}>
              Clear All
            </button>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Continue Browsing
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

/* =========================================================
   2. QUICK VIEW PREVIEW MODAL
   ========================================================= */
export function QuickViewModal({
  product,
  saved,
  onClose,
  onToggleWishlist,
  onBuy,
  onNavigate,
}) {
  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [product, onClose]);

  if (!product) return null;

  const isFree = Number(product.price || 0) <= 0;
  const freeUrl = getFreeDownloadUrl(product);
  const title = cleanTitle(product.name);
  const desc = cleanDesc(product.description || product.short_description);
  const href = productPath(product);

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${title}`}
    >
      <div className="qv-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close qv-close"
          onClick={onClose}
          aria-label="Close quick view"
        >
          <X size={18} />
        </button>

        <div className="qv-grid">
          <div className="qv-media">
            {product.image_url ? (
              <img src={product.image_url} alt={title} />
            ) : (
              <div className="ap-gallery-placeholder">V9</div>
            )}
          </div>

          <div className="qv-content">
            <div className="qv-badges">
              <span className={`badge ${isFree ? 'badge-free' : 'badge-paid'}`}>
                {isFree ? 'FREE ACCESS' : 'PAID ASSET'}
              </span>
              {product.is_featured && <span className="badge badge-featured">FEATURED</span>}
            </div>

            <h2 className="qv-title">{title}</h2>

            <div className={`qv-price ${isFree ? 'is-free' : ''}`}>
              {isFree ? 'FREE' : formatINR(product.price)}
              <small>{isFree ? 'Direct safe access' : 'One-time · Instant unlock'}</small>
            </div>

            <p className="qv-desc">
              {desc || 'Curated digital resource built for creators, students, and builders.'}
            </p>

            <div className="qv-trust">
              <span>
                <Check size={14} /> Verified digital item
              </span>
              <span>
                <Shield size={14} /> {isFree ? 'No payment required' : 'Cashfree secure checkout'}
              </span>
            </div>

            <div className="qv-actions">
              {isFree ? (
                freeUrl ? (
                  <a
                    href={freeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-free btn-full"
                  >
                    <Download size={16} /> Free Download <ArrowUpRight size={15} />
                  </a>
                ) : (
                  <a
                    href={SITE.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-free btn-full"
                  >
                    Request Link on WhatsApp <ArrowUpRight size={15} />
                  </a>
                )
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  onClick={() => {
                    onClose();
                    onBuy(product);
                  }}
                >
                  Buy Now · {formatINR(product.price)} <ArrowUpRight size={16} />
                </button>
              )}

              <div className="qv-sub-actions">
                <button
                  type="button"
                  className={`btn btn-secondary ${saved ? 'is-saved-btn' : ''}`}
                  onClick={() => onToggleWishlist(product.id)}
                >
                  <Heart size={15} fill={saved ? 'currentColor' : 'none'} />
                  {saved ? 'Saved' : 'Save'}
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    onClose();
                    onNavigate(href);
                  }}
                >
                  Full Page <ExternalLink size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   3. APPLE SHIMMER SKELETON LOADERS
   ========================================================= */
export function ShelfSkeleton({ count = 4, variant = 'gallery' }) {
  return (
    <div className="ap-carousel-track" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={variant === 'showcase' ? 'sk-card sk-showcase' : 'sk-card sk-gallery'}
        >
          <div className="sk-box sk-media" />
          <div className="sk-line sk-sm" />
          <div className="sk-line sk-lg" />
          <div className="sk-line sk-md" />
        </div>
      ))}
    </div>
  );
}