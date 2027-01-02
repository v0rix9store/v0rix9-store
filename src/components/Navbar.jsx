// src/components/Navbar.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  Compass,
  Heart,
  Home,
  LayoutGrid,
  MessageCircle,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { SITE, cleanDisplayLabel, formatINR, productPath } from '../config/site';
import InstallAppButton from './InstallAppButton';

const RECENT_SEARCH_KEY = 'v0rix9-recent-searches';

function cleanLabel(raw = '') {
  return String(raw).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export default function Navbar({
  theme,
  currentPath = '/',
  onToggleTheme,
  products,
  wishlistCount,
  onNavigate,
  onOpenFeedback,
  onOpenWishlist,
}) {
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_SEARCH_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const searchBoxRef = useRef(null);

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 16);
        const h = document.documentElement;
        const total = h.scrollHeight - h.clientHeight;
        setScrollProgress(total > 0 ? Math.min(100, (y / total) * 100) : 0);
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, [currentPath]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const saveSearchTerm = (term) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
      try {
        localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) =>
        `${p.name || ''} ${cleanLabel(p.name)} ${p.short_description || ''} ${p.product_type || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [products, query]);

  const openResult = (item) => {
    saveSearchTerm(query || cleanLabel(item.name));
    setDropdownOpen(false);
    setMobileSearchOpen(false);
    setQuery('');
    onNavigate(productPath(item));
  };

  const goCategories = () => {
    setDropdownOpen(false);
    setMobileSearchOpen(false);
    if (currentPath === '/' && document.getElementById('categories')) {
      document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      onNavigate('/category/all');
    }
  };

  const isProductRoute = currentPath.startsWith('/product/');

  return (
    <>
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div
          className="scroll-progress-bar"
          style={{ width: `${scrollProgress}%` }}
          aria-hidden="true"
        />

        <div className="container header-inner">
          <a
            href="/"
            className="header-brand"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
          >
            V0RIX<span>9</span>
          </a>

          <div className="header-search-wrap" ref={searchBoxRef}>
            <div className="header-search-box">
              <Search size={16} className="header-search-icon" />
              <input
                type="search"
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setDropdownOpen(true);
                }}
                placeholder="Search APKs, courses, bundles, tools..."
                aria-label="Search digital products"
                autoComplete="off"
              />
              {query && (
                <button
                  type="button"
                  className="search-clear-x"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {dropdownOpen && (
              <div className="search-dropdown" role="listbox">
                {!query.trim() ? (
                  recentSearches.length > 0 ? (
                    <div className="search-dd-section">
                      <div className="search-dd-head">
                        <span>Recent Searches</span>
                        <button
                          type="button"
                          onClick={() => {
                            setRecentSearches([]);
                            try {
                              localStorage.removeItem(RECENT_SEARCH_KEY);
                            } catch {
                              // ignore
                            }
                          }}
                        >
                          Clear
                        </button>
                      </div>
                      <div className="recent-chips">
                        {recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            className="recent-chip"
                            onClick={() => setQuery(term)}
                          >
                            <Clock size={12} /> {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="search-dd-empty">
                      Type a keyword to find Free &amp; Paid resources instantly.
                    </div>
                  )
                ) : results.length === 0 ? (
                  <div className="search-dd-empty">
                    No matching products for &ldquo;{query.trim()}&rdquo;.
                  </div>
                ) : (
                  <div className="search-dd-list">
                    {results.map((item) => {
                      const isFree = Number(item.price || 0) <= 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="search-dd-item"
                          onClick={() => openResult(item)}
                        >
                          {item.image_url ? (
                            <img src={item.image_url} alt={item.name || 'V0RIX9 product'} loading="lazy" className="search-dd-thumb" decoding="async" width="84" height="84" />
                          ) : (
                            <span className="search-dd-thumb placeholder">V9</span>
                          )}
                          <span className="search-dd-copy">
                            <strong>{cleanLabel(item.name)}</strong>
                            <small>{cleanDisplayLabel(item.product_type || 'Digital Asset')}</small>
                          </span>
                          <span className={`search-dd-price ${isFree ? 'is-free' : ''}`}>
                            {formatINR(item.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <nav className="header-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={currentPath === '/explore' ? 'is-active' : ''}
              onClick={() => onNavigate('/explore')}
            >
              Explore
            </button>
            <button
              type="button"
              className={currentPath.startsWith('/category/') ? 'is-active' : ''}
              onClick={goCategories}
            >
              Categories
            </button>
            <button
              type="button"
              className={currentPath === '/free' ? 'is-active' : ''}
              onClick={() => onNavigate('/free')}
            >
              Free Vault
            </button>
            <button type="button" onClick={onOpenFeedback}>
              Request
            </button>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="hdr-icon-btn mobile-search-trigger"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
            >
              <Search size={18} />
            </button>

            <InstallAppButton variant="header" currentPath={currentPath} />

            <button
              type="button"
              className="hdr-icon-btn"
              onClick={onOpenWishlist}
              aria-label="Saved wishlist"
              title="Saved Items"
            >
              <Heart size={17} />
              {wishlistCount > 0 && (
                <span className="icon-badge badge-pop" key={wishlistCount}>
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              className="theme-pill-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Day mode' : 'Switch to Night mode'}
              title={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode'}
            >
              <span className="theme-icon-spin" key={theme}>
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </span>
              <span>{theme === 'dark' ? 'Day' : 'Night'}</span>
            </button>
          </div>
        </div>
      </header>

      {mobileSearchOpen && (
        <div className="search-overlay" role="dialog" aria-modal="true" aria-label="Search V0RIX9">
          <div className="search-top">
            <div className="search-input-wrap">
              <Search size={18} className="muted" />
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search APKs, courses, PDFs, tools..."
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                  <X size={16} />
                </button>
              )}
            </div>
            <button
              type="button"
              className="hdr-icon-btn"
              onClick={() => {
                setMobileSearchOpen(false);
                setQuery('');
              }}
              aria-label="Close search"
            >
              <X size={18} />
            </button>
          </div>

          <div className="container">
            {!query.trim() ? (
              recentSearches.length > 0 ? (
                <div className="recent-chips" style={{ justifyContent: 'flex-start' }}>
                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      className="recent-chip"
                      onClick={() => setQuery(term)}
                    >
                      <Clock size={12} /> {term}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="empty-box">
                  Search free downloads, bundles, tools &amp; courses on {SITE.brand}.
                </div>
              )
            ) : results.length === 0 ? (
              <div className="empty-box">No results found for &ldquo;{query.trim()}&rdquo;.</div>
            ) : (
              <div className="search-dd-list mobile-list">
                {results.map((item) => {
                  const isFree = Number(item.price || 0) <= 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="search-dd-item"
                      onClick={() => openResult(item)}
                    >
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.name || 'V0RIX9 product'} loading="lazy" className="search-dd-thumb" decoding="async" width="84" height="84" />
                      ) : (
                        <span className="search-dd-thumb placeholder">V9</span>
                      )}
                      <span className="search-dd-copy">
                        <strong>{cleanLabel(item.name)}</strong>
                        <small>{item.short_description || item.product_type || 'Digital Asset'}</small>
                      </span>
                      <span className={`search-dd-price ${isFree ? 'is-free' : ''}`}>
                        {formatINR(item.price)}
                      </span>
                      <ArrowUpRight size={15} className="muted" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav (Hidden on Product Detail page so Sticky Buy Bar owns the thumb-zone) */}
      {!isProductRoute && (
        <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
          <button
            type="button"
            className={currentPath === '/' ? 'active' : ''}
            onClick={() => onNavigate('/')}
          >
            <Home size={19} />
            <span>Home</span>
          </button>
          <button
            type="button"
            className={currentPath === '/explore' ? 'active' : ''}
            onClick={() => onNavigate('/explore')}
          >
            <Compass size={19} />
            <span>Explore</span>
          </button>
          <button
            type="button"
            className={currentPath === '/free' ? 'active' : ''}
            onClick={() => onNavigate('/free')}
          >
            <Sparkles size={19} />
            <span>Free</span>
          </button>
          <button type="button" onClick={onOpenWishlist} className="mob-nav-rel">
            <Heart size={19} />
            {wishlistCount > 0 && <i className="mob-badge">{wishlistCount}</i>}
            <span>Saved</span>
          </button>
          <button type="button" onClick={onOpenFeedback}>
            <MessageCircle size={19} />
            <span>Request</span>
          </button>
        </nav>
      )}
    </>
  );
}