// src/pages/HomePage.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Package, Shield, Zap } from 'lucide-react';
import { categoryPath, cleanDisplayLabel } from '../config/site';
import Hero from '../components/Hero';
import ProductShelf, { ProductCard } from '../components/ProductShelf';
import CategoryBento from '../components/CategoryBento';
import useScrollReveal from '../hooks/useScrollReveal';

export default function HomePage({
  theme,
  products,
  categories,
  reviews,
  loading,
  wishlist,
  onToggleWishlist,
  onNavigate,
  onQuickView,
  wishlistTrigger,
}) {
  const [tab, setTab] = useState('all');
  const [selectedCat, setSelectedCat] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [visibleCount, setVisibleCount] = useState(12);
  const mainRef = useRef(null);
  useScrollReveal(mainRef, [products.length, reviews.length, loading]);

  useEffect(() => {
    if (wishlistTrigger > 0) {
      setTab('wishlist');
      setSelectedCat('all');
      document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [wishlistTrigger]);

  const freeProducts = useMemo(
    () => products.filter((p) => Number(p.price || 0) <= 0),
    [products]
  );

  const featuredProducts = useMemo(() => {
    const featured = products.filter((p) => p.is_featured);
    const others = products.filter((p) => !p.is_featured);
    return [...featured, ...others].slice(0, 10);
  }, [products]);

  const visibleCategories = useMemo(
    () => categories.filter((cat) => products.some((p) => p.category_id === cat.id)),
    [categories, products]
  );

  const categoryShelves = useMemo(() => {
    return categories
      .map((cat) => ({
        category: cat,
        items: products.filter((p) => p.category_id === cat.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (tab === 'paid') list = list.filter((p) => Number(p.price || 0) > 0);
    if (tab === 'free') list = list.filter((p) => Number(p.price || 0) <= 0);
    if (tab === 'wishlist') list = list.filter((p) => wishlist.includes(p.id));
    if (selectedCat !== 'all') list = list.filter((p) => p.category_id === selectedCat);

    if (sortBy === 'price-low') list.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    if (sortBy === 'price-high') list.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }
    return list;
  }, [products, tab, selectedCat, sortBy, wishlist]);

  return (
    <main ref={mainRef} className="v9-home-3d">
      <Hero
        theme={theme}
        totalCount={products.length}
        freeCount={freeProducts.length}
        categoryCount={visibleCategories.length}
        onExplore={() => document.getElementById('featured')?.scrollIntoView({ behavior: 'smooth' })}
        onOpenFree={() => document.getElementById('free-vault')?.scrollIntoView({ behavior: 'smooth' })}
      />

      <div className="v9-marquee" aria-hidden="true">
        <div className="v9-marquee-track">
          {[0, 1].map((copy) => (
            <span className="v9-marquee-chunk" key={copy}>
              {[
                'Instant Download',
                'Free Vault',
                'Creator Packs',
                'Courses & Masterclasses',
                'AI Tools & Prompts',
                'Editing Assets',
                'Templates & E-books',
                'V0RIX9',
              ].map((label) => (
                <span className="v9-marquee-item" key={label}>
                  {label}
                  <i className="v9-marquee-dot" />
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* 1. Categories — Apple Image-1 Big Tinted Horizontal Showcase Cards */}
      <CategoryBento categories={categories} products={products} onNavigate={onNavigate} />

      {/* 2. Featured & Latest Highlights */}
      <ProductShelf
        id="featured"
        title="The latest"
        subtitle="Featured picks and the newest additions."
        items={featuredProducts}
        wishlist={wishlist}
        onToggleWishlist={onToggleWishlist}
        onNavigate={onNavigate}
        onQuickView={onQuickView}
        variant="showcase"
        emptyText={loading ? 'Loading featured drops...' : 'No products available yet.'}
      />

      {/* 3. Dynamic Category-Wise Product Shelves (Apple Image-2 Gallery Cards) */}
      {categoryShelves.map(({ category, items }) => (
        <ProductShelf
          key={category.id}
          title={cleanDisplayLabel(category.name)}
          subtitle={`Curated ${cleanDisplayLabel(category.name).toLowerCase()} ready to download.`}
          items={items}
          wishlist={wishlist}
          onToggleWishlist={onToggleWishlist}
          onNavigate={onNavigate}
          viewAllHref={categoryPath(category)}
          onQuickView={onQuickView}
          variant="gallery"
        />
      ))}

      {/* 4. Free Vault Shelf */}
      <ProductShelf
        id="free-vault"
        title="Free Vault"
        subtitle="Zero-cost tools & assets for everyone."
        items={freeProducts}
        wishlist={wishlist}
        onToggleWishlist={onToggleWishlist}
        onNavigate={onNavigate}
        onQuickView={onQuickView}
        variant="gallery"
        emptyText={
          loading
            ? 'Loading free resources...'
            : 'Free resources appear here automatically when you add a ₹0 product in Admin.'
        }
      />

      {/* 5. Scalable Full Catalog */}
      <section className="ap-section v9-reveal" id="explore">
        <div className="container">
          <div className="ap-section-head">
            <h2 className="ap-two-tone">
              All Assets. <span>Filter across the full catalog.</span>
            </h2>
            <span className="muted">{filteredProducts.length} items</span>
          </div>

          <div className="mode-bar">
            <div className="mode-tabs" role="tablist">
              {[
                ['all', `All (${products.length})`],
                ['paid', 'Paid'],
                ['free', `Free (${freeProducts.length})`],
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

            <div className="admin-toolbar" style={{ marginBottom: 0 }}>
              <select
                aria-label="Filter by category"
                value={selectedCat}
                onChange={(e) => {
                  setSelectedCat(e.target.value);
                  setVisibleCount(12);
                }}
              >
                <option value="all">All Categories</option>
                {visibleCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {cleanDisplayLabel(c.name)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="newest">Newest</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="empty-box">Loading V0RIX9 catalog...</div>
          ) : filteredProducts.length === 0 ? (
            <div className="empty-box">
              No items match this filter.
              <div style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setTab('all');
                    setSelectedCat('all');
                  }}
                >
                  Reset Filters
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="product-grid">
                {filteredProducts.slice(0, visibleCount).map((item, idx) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    saved={wishlist.includes(item.id)}
                    onToggleWishlist={onToggleWishlist}
                    onNavigate={onNavigate}
                    variant="gallery"
                    tintIndex={idx}
                  />
                ))}
              </div>

              {filteredProducts.length > visibleCount && (
                <div style={{ textAlign: 'center', marginTop: 28 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-lg"
                    onClick={() => setVisibleCount((c) => c + 12)}
                  >
                    Load More ({filteredProducts.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* 6. Trust Strip */}
      <section className="ap-section v9-reveal">
        <div className="container">
          <div className="ap-section-head">
            <h2 className="ap-two-tone">
              The V0RIX9 difference. <span>Built for speed and trust.</span>
            </h2>
          </div>
          <div className="trust-strip">
            <article className="trust-card v9-reveal">
              <Zap size={20} color="var(--accent)" />
              <h3>Instant Access</h3>
              <p>Free assets open immediately. Paid items unlock verified Google Drive downloads after payment.</p>
            </article>
            <article className="trust-card v9-reveal">
              <Shield size={20} color="var(--accent)" />
              <h3>Cashfree Verified</h3>
              <p>Encrypted UPI, card, and netbanking checkout powered by Cashfree with server-side verification.</p>
            </article>
            <article className="trust-card v9-reveal">
              <Package size={20} color="var(--accent)" />
              <h3>Direct Support</h3>
              <p>Need help with a download or custom bundle? Reach us anytime on WhatsApp or Email.</p>
            </article>
          </div>
        </div>
      </section>

      {reviews.length > 0 && (
        <section className="ap-section v9-reveal" id="reviews">
          <div className="container">
            <div className="ap-section-head">
              <h2 className="ap-two-tone">
                Community voices. <span>Customer feedback.</span>
              </h2>
            </div>

            <div className="reviews-grid">
              {reviews.slice(0, 6).map((rev, idx) => (
                <article
                  key={rev.id}
                  className="review-card v9-reveal"
                  style={{ '--reveal-delay': `${(idx % 3) * 110}ms` }}
                >
                  <div className="review-stars">
                    {'★'.repeat(Math.max(1, Math.min(5, Number(rev.rating) || 5)))}
                  </div>
                  <h3>{rev.title || 'Customer review'}</h3>
                  <p>{rev.review_text}</p>
                  <div className="review-author">{rev.customer_name}</div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}