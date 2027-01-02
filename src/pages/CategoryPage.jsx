// src/pages/CategoryPage.jsx
import { cleanDisplayLabel } from '../config/site';
import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import { ProductCard } from '../components/ProductShelf';
import { ShelfSkeleton } from '../components/StoreOverlays';

export default function CategoryPage({
  category,
  products,
  loading,
  wishlist,
  onToggleWishlist,
  onNavigate,
  onQuickView,
}) {
  const [priceFilter, setPriceFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    if (!category) return [];
    let list =
      category.id === 'all'
        ? [...products]
        : products.filter((p) => p.category_id === category.id);

    if (priceFilter === 'free') list = list.filter((p) => Number(p.price || 0) <= 0);
    if (priceFilter === 'paid') list = list.filter((p) => Number(p.price || 0) > 0);

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((p) =>
        `${p.name || ''} ${p.short_description || ''}`.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'price-low') list.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    if (sortBy === 'price-high') list.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }

    return list;
  }, [category, products, priceFilter, sortBy, query]);

  if (loading) {
    return (
      <main className="page-wrap">
        <div className="container">
          <ShelfSkeleton count={4} variant="gallery" />
        </div>
      </main>
    );
  }

  if (!category) {
    return (
      <main className="page-wrap">
        <div className="container">
          <div className="empty-box">
            <h2>Category not found</h2>
            <p>This collection may have been moved or removed.</p>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('/')}>
              <ArrowLeft size={16} /> Back to Store
            </button>
          </div>
        </div>
      </main>
    );
  }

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
          <a
            href="/explore"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/explore');
            }}
          >
            Categories
          </a>
          <span>/</span>
          <strong>{cleanDisplayLabel(category.name)}</strong>
        </div>

        <div className="catalog-hero">
          <div>
            <div className="eyebrow">COLLECTION</div>
            <h1 className="catalog-hero-title">
              {cleanDisplayLabel(category.name)}.{' '}
              <span>Curated digital assets ready for instant use.</span>
            </h1>
          </div>
          <div className="catalog-hero-stat">
            <strong>{items.length}</strong>
            <span>{items.length === 1 ? 'item' : 'items'}</span>
          </div>
        </div>

        <div className="catalog-controls">
          <div className="catalog-search-box">
            <Search size={16} className="muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search inside ${cleanDisplayLabel(category.name)}...`}
              aria-label={`Search ${cleanDisplayLabel(category.name)}`}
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

          <div className="mode-tabs" role="tablist">
            {[
              ['all', 'All'],
              ['free', 'Free'],
              ['paid', 'Paid'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={priceFilter === id}
                className={`mode-tab ${priceFilter === id ? 'active' : ''}`}
                onClick={() => setPriceFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            className="catalog-sort-select"
            aria-label="Sort category products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="newest">Sort: Newest</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
          </select>
        </div>

        {items.length === 0 ? (
          <div className="empty-box">
            <p style={{ margin: '0 0 12px' }}>No products available in this view yet.</p>
            {(priceFilter !== 'all' || query) && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setPriceFilter('all');
                  setQuery('');
                }}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="product-grid">
            {items.map((item, idx) => (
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
        )}
      </div>
    </main>
  );
}