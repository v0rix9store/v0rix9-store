// src/App.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SITE, slugify } from './config/site';
import { useTheme } from './hooks/useTheme';
import { fetchStorefrontData, isSupabaseConfigured } from './services/supabase';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { CheckoutModal, FeedbackModal, ReviewModal } from './components/Modals';
import { QuickViewModal, WishlistDrawer } from './components/StoreOverlays';
import HomePage from './pages/HomePage';
import ExplorePage from './pages/ExplorePage';
import CategoryPage from './pages/CategoryPage';
import ProductPage from './pages/ProductPage';
import AdminPage from './pages/AdminPage';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [path, setPath] = useState(() => window.location.pathname || '/');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const [wishlist, setWishlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('v0rix9-wishlist') || '[]');
    } catch {
      return [];
    }
  });

  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('v0rix9-recent') || '[]');
    } catch {
      return [];
    }
  });

  const [wishlistDrawerOpen, setWishlistDrawerOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [checkoutProduct, setCheckoutProduct] = useState(null);
  const [reviewProduct, setReviewProduct] = useState(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [toast, setToast] = useState('');

  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(window.__v9ToastTimer);
    window.__v9ToastTimer = window.setTimeout(() => setToast(''), 3400);
  }, []);

  const loadStore = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      notify('Add .env file in root folder to connect Supabase.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetchStorefrontData();
      setProducts(res.products);
      setCategories(res.categories);
      setReviews(res.reviews);
    } catch (err) {
      console.error(err);
      notify('Could not load store data. Check .env and internet connection.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  useEffect(() => {
    try {
      localStorage.setItem('v0rix9-wishlist', JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      localStorage.setItem('v0rix9-recent', JSON.stringify(recentlyViewed.slice(0, 12)));
    } catch {
      // ignore
    }
  }, [recentlyViewed]);

  const recordRecent = useCallback((id) => {
    if (!id) return;
    setRecentlyViewed((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 12));
  }, []);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
      setPath(nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const toggleWishlist = useCallback(
    (id) => {
      setWishlist((prev) => {
        const exists = prev.includes(id);
        notify(exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
        return exists ? prev.filter((item) => item !== id) : [id, ...prev];
      });
    },
    [notify]
  );

  const openQuickView = useCallback(
    (product) => {
      if (!product) return;
      recordRecent(product.id);
      setQuickViewProduct(product);
    },
    [recordRecent]
  );

  const parts = path.split('/').filter(Boolean);
  const routeType = parts[0] || '';
  const routeSlug = decodeURIComponent(parts[1] || '').toLowerCase();

  const currentCategory = useMemo(() => {
    if (routeType !== 'category') return null;
    if (routeSlug === 'all') return { id: 'all', name: 'All Products' };
    return categories.find(
      (c) => routeSlug === slugify(c.slug || c.name) || routeSlug.endsWith(`-${c.id}`)
    );
  }, [routeType, routeSlug, categories]);

  const currentProduct = useMemo(() => {
    if (routeType !== 'product') return null;
    return products.find(
      (p) => routeSlug === slugify(p.slug || p.name) || routeSlug.endsWith(`-${p.id}`)
    );
  }, [routeType, routeSlug, products]);

  useEffect(() => {
    if (currentProduct?.id) {
      recordRecent(currentProduct.id);
    }
  }, [currentProduct?.id, recordRecent]);

  const savedProducts = useMemo(
    () => wishlist.map((id) => products.find((p) => p.id === id)).filter(Boolean),
    [wishlist, products]
  );

  useEffect(() => {
    const isAdminRoute = path === '/control-panel';
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) {
      robots.setAttribute(
        'content',
        isAdminRoute ? 'noindex,nofollow' : 'index,follow,max-image-preview:large'
      );
    }
    if (isAdminRoute) {
      document.title = `Control Panel · ${SITE.brand}`;
    } else if (routeType === 'explore') {
      document.title = `Explore Marketplace · ${SITE.brand}`;
    } else if (routeType === 'free') {
      document.title = `Free Vault · ${SITE.brand}`;
    } else if (currentProduct) {
      document.title = `${currentProduct.name} · ${SITE.brand}`;
    } else if (currentCategory) {
      document.title = `${currentCategory.name} · ${SITE.brand}`;
    } else {
      document.title = `${SITE.brand} — ${SITE.tagline}`;
    }
  }, [path, routeType, currentProduct, currentCategory]);

  if (path === '/control-panel') {
    return (
      <>
        <AdminPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onNotify={notify}
          onNavigate={navigate}
          onRefreshStore={loadStore}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  return (
    <>
      <Navbar
        theme={theme}
        currentPath={path}
        onToggleTheme={toggleTheme}
        products={products}
        wishlistCount={savedProducts.length}
        onNavigate={navigate}
        onOpenFeedback={() => setFeedbackOpen(true)}
        onOpenWishlist={() => setWishlistDrawerOpen(true)}
      />

      {routeType === 'explore' ? (
        <ExplorePage
          mode="explore"
          products={products}
          categories={categories}
          loading={loading}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onNavigate={navigate}
          onQuickView={openQuickView}
        />
      ) : routeType === 'free' ? (
        <ExplorePage
          mode="free"
          products={products}
          categories={categories}
          loading={loading}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onNavigate={navigate}
          onQuickView={openQuickView}
        />
      ) : routeType === 'category' ? (
        <CategoryPage
          category={currentCategory}
          products={products}
          loading={loading}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onNavigate={navigate}
          onQuickView={openQuickView}
        />
      ) : routeType === 'product' ? (
        <ProductPage
          product={currentProduct}
          categories={categories}
          products={products}
          reviews={reviews}
          loading={loading}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onNavigate={navigate}
          onQuickView={openQuickView}
          onBuy={(p) => setCheckoutProduct(p)}
          onReview={(p) => setReviewProduct(p)}
          onNotify={notify}
        />
      ) : (
        <HomePage
          theme={theme}
          products={products}
          categories={categories}
          reviews={reviews}
          loading={loading}
          wishlist={wishlist}
          recentlyViewed={recentlyViewed}
          onToggleWishlist={toggleWishlist}
          onNavigate={navigate}
          onQuickView={openQuickView}
        />
      )}

      <Footer onOpenFeedback={() => setFeedbackOpen(true)} onNotify={notify} />

      <WishlistDrawer
        open={wishlistDrawerOpen}
        items={savedProducts}
        onClose={() => setWishlistDrawerOpen(false)}
        onRemove={toggleWishlist}
        onClearAll={() => {
          setWishlist([]);
          notify('Wishlist cleared.');
        }}
        onNavigate={navigate}
        onBuy={(p) => setCheckoutProduct(p)}
      />

      <QuickViewModal
        product={quickViewProduct}
        saved={quickViewProduct ? wishlist.includes(quickViewProduct.id) : false}
        onClose={() => setQuickViewProduct(null)}
        onToggleWishlist={toggleWishlist}
        onBuy={(p) => setCheckoutProduct(p)}
        onNavigate={navigate}
      />

      <CheckoutModal
        product={checkoutProduct}
        onClose={() => setCheckoutProduct(null)}
        onNotify={notify}
        onSuccess={loadStore}
      />

      <ReviewModal
        product={reviewProduct}
        onClose={() => setReviewProduct(null)}
        onNotify={notify}
      />

      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        onNotify={notify}
      />

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}