// src/pages/ExplorePage.jsx
import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search, Sparkles, X } from 'lucide-react';
import { ProductCard } from '../components/ProductShelf';
import { cleanDisplayLabel } from '../config/site';
import { ShelfSkeleton } from '../components/StoreOverlays';

export default function ExplorePage({
  mode = 'explore', // 'explore' | 'free'
  products,
  categories,
  loading,
  wishlist,
  onToggleWishlist,
  onNavigate,
  onQuickView,
}) {
  const isFreeVault = mode === 'free';
  const [tab, setTab] = useState(isFreeVault ? 'free' : 'all');
  const [selectedCat, setSelectedCat] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [searchText, setSearchText] = useState('');
  const [visibleCount, setVisibleCount] = useState(12);

  const visibleCategories = useMemo(
    () =>
      categories
        .map((cat) => ({ ...cat, count: products.filter((p) => p.category_id === cat.id).length }))
        .filter((cat) => cat.count > 0),
    [categories, products]
  );

  const freeCount = useMemo(
    () => products.filter((p) => Number(p.price || 0) <= 0).length,
    [products]
  );

  const filtered = useMemo(() => {
    let list = [...products];

    if (isFreeVault || tab === 'free') {
      list = list.filter((p) => Number(p.price || 0) <= 0);
    } else if (tab === 'paid') {
      list = list.filter((p) => Number(p.price || 0) > 0);
    } else if (tab === 'wishlist') {
      list = list.filter((p) => wishlist.includes(p.id));
    }

    if (selectedCat !== 'all') {
      list = list.filter((p) => p.category_id === selectedCat);
    }

    const q = searchText.trim().toLowerCase();
    if (q) {
      list = list.filter((p) =>
        `${p.name || ''} ${p.short_description || ''} ${p.description || ''} ${p.product_type || ''}`
          .toLowerCase()
          .includes(q)
      );
    }

    if (sortBy === 'price-low') list.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    if (sortBy === 'price-high') list.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }

    return list;
  }, [products, isFreeVault, tab, selectedCat, searchText, sortBy, wishlist]);

  const hasFilters =
    (!isFreeVault && tab !== 'all') || selectedCat !== 'all' || searchText.trim() !== '';

  return (
    <main className="page-wrap">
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
          <strong>{isFreeVault ? 'Free Vault' : 'Explore Marketplace'}</strong>
        </div>

        <div className={`catalog-hero ${isFreeVault ? 'is-free-vault' : ''}`}>
          <div>
            <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {isFreeVault ? <Sparkles size={13} /> : null}
              {isFreeVault ? 'ZERO COST RESOURCES' : 'COMPLETE CATALOG'}
            </div>
            <h1 className="catalog-hero-title">
              {isFreeVault ? 'Free Vault.' : 'Explore All Assets.'}{' '}
              <span>
                {isFreeVault
                  ? 'Instant downloads with zero checkout.'
                  : 'Browse every free & paid digital resource.'}
              </span>
            </h1>
          </div>

          <div className="catalog-hero-stat">
            <strong>{filtered.length}</strong>
            <span>{filtered.length === 1 ? 'item found' : 'items found'}</span>
          </div>
        </div>

        {/* Search + Tabs + Sort Toolbar */}
        <div className="catalog-controls">
          <div className="catalog-search-box">
            <Search size={16} className="muted" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setVisibleCount(12);
              }}
              placeholder={
                isFreeVault
                  ? 'Search free tools, PDFs, APKs...'
                  : 'Filter by title, bundle, course...'
              }
              aria-label="Filter catalog"
            />
            {searchText && (
              <button
                type="button"
                className="search-clear-x"
                onClick={() => setSearchText('')}
                aria-label="Clear filter"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {!isFreeVault && (
            <div className="mode-tabs" role="tablist">
              {[
                ['all', `All (${products.length})`],
                ['paid', 'Paid'],
                ['free', `Free (${freeCount})`],
                ['wishlist', `Saved (${wishlist.length})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  className={`mode-tab ${tab === id ? 'active' : ''}`}
                  onClick={() => {
                    setTab(id);
                    setVisibleCount(12);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <select
            className="catalog-sort-select"
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="newest">Sort: Newest</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
          </select>
        </div>

        {/* Horizontal Category Filter Chips */}
        {visibleCategories.length > 0 && (
          <div className="filter-chip-row" role="group" aria-label="Filter by category">
            <button
              type="button"
              className={`filter-chip ${selectedCat === 'all' ? 'active' : ''}`}
              onClick={() => {
                setSelectedCat('all');
                setVisibleCount(12);
              }}
            >
              All Categories
            </button>
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`filter-chip ${selectedCat === cat.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedCat(cat.id);
                  setVisibleCount(12);
                }}
              >
                {cleanDisplayLabel(cat.name)} ({cat.count})
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <ShelfSkeleton count={4} variant="gallery" />
        ) : filtered.length === 0 ? (
          <div className="empty-box">
            <p style={{ margin: '0 0 14px' }}>
              {isFreeVault && freeCount === 0
                ? 'Free drops will appear here as soon as a ₹0 item is published in Admin.'
                : 'No products match your current filter.'}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              {hasFilters && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setTab(isFreeVault ? 'free' : 'all');
                    setSelectedCat('all');
                    setSearchText('');
                  }}
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate(isFreeVault ? '/explore' : '/')}
              >
                <ArrowLeft size={15} /> {isFreeVault ? 'Browse All Products' : 'Back to Home'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="product-grid">
              {filtered.slice(0, visibleCount).map((item, idx) => (
                <ProductCard
                  key={item.id}
                  item={item}
                  saved={wishlist.includes(item.id)}
                  onToggleWishlist={onToggleWishlist}
                  onNavigate={onNavigate}
                  onQuickView={onQuickView}
                  variant="gallery"
                  tintIndex={idx}
                  staggerIndex={idx}
                />
              ))}
            </div>

            {filtered.length > visibleCount && (
              <div style={{ textAlign: 'center', marginTop: 30 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={() => setVisibleCount((c) => c + 12)}
                >
                  Load More ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}