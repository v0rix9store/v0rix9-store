// src/App.jsx
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { SITE, slugify } from './config/site';
import { useTheme } from './hooks/useTheme';
import { fetchStorefrontData, isSupabaseConfigured } from './services/supabase';
import Navbar from './components/Navbar';
import AnimatedBackground from './components/AnimatedBackground';
import Footer from './components/Footer';
import InstallAppButton from './components/InstallAppButton';
import { CheckoutModal, FeedbackModal, ReviewModal } from './components/Modals';
import { QuickViewModal, WishlistDrawer } from './components/StoreOverlays';
import HomePage from './pages/HomePage';

// Route-level code splitting: shoppers should not download the admin console
// (or other routes) in the initial bundle.
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const ProductPage = lazy(() => import('./pages/ProductPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

function readStoredList(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function RouteFallback() {
  return (
    <main className="page-wrap">
      <div className="container">
        <div className="empty-box" role="status">Loading…</div>
      </div>
    </main>
  );
}

// A render error on one page must not blank the whole store.
class PageErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="page-wrap">
        <div className="container">
          <div className="empty-box" role="alert">
            <h1>Something went wrong</h1>
            <p>This page could not be displayed. Please try again.</p>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Reload page
            </button>
          </div>
        </div>
      </main>
    );
  }
}
export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [path, setPath] = useState(() => window.location.pathname || '/');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [wishlist, setWishlist] = useState(() => readStoredList('v0rix9-wishlist'));
  const [recentlyViewed, setRecentlyViewed] = useState(() => readStoredList('v0rix9-recent'));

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
      setLoadError(true);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchStorefrontData();
      setProducts(res.products);
      setCategories(res.categories);
      setReviews(res.reviews);
      setLoadError(false);
    } catch (err) {
      console.error(err);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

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
  let routeSlug = '';
  try {
    routeSlug = decodeURIComponent(parts[1] || '').toLowerCase();
  } catch {
    routeSlug = String(parts[1] || '').toLowerCase();
  }
  const isKnownRoute = ['', 'explore', 'free', 'category', 'product', 'control-panel'].includes(routeType);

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
    } else if (!isKnownRoute) {
      document.title = `Page not found · ${SITE.brand}`;
    } else {
      document.title = `${SITE.brand} — ${SITE.tagline}`;
    }

    const description = document.querySelector('meta[name="description"]');
    if (description) {
      const productDesc = currentProduct
        ? String(currentProduct.short_description || currentProduct.description || '')
            .replace(/\[FREE_LINK\]:\s*\S+/i, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 155)
        : '';
      description.setAttribute('content', productDesc || SITE.description);
    }
    const canonical = document.querySelector('link[rel="canonical"]');
    const pageUrl = `${SITE.url}${path === '/' ? '/' : path}`;
    if (canonical) canonical.setAttribute('href', pageUrl);
    // Keep social cards in sync with the route (brand entity consistency).
    const metaDesc = description?.getAttribute('content') || SITE.description;
    const setMeta = (sel, val) => document.querySelector(sel)?.setAttribute('content', val);
    setMeta('meta[property="og:title"]', document.title);
    setMeta('meta[property="og:description"]', metaDesc);
    setMeta('meta[property="og:url"]', pageUrl);
    setMeta('meta[name="twitter:title"]', document.title);
    setMeta('meta[name="twitter:description"]', metaDesc);
    if (currentProduct?.image_url) {
      setMeta('meta[property="og:image"]', currentProduct.image_url);
      setMeta('meta[name="twitter:image"]', currentProduct.image_url);
    }
    // Route-level structured data: Product + BreadcrumbList on product
    // pages, BreadcrumbList elsewhere. Only real, visible data is used.
    let ld = document.getElementById('v0rix9-route-ld');
    if (!ld) {
      ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.id = 'v0rix9-route-ld';
      document.head.appendChild(ld);
    }
    const crumbs = [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE.url}/` }];
    const graph = [];
    if (currentProduct) {
      if (currentCategory) {
        crumbs.push({
          '@type': 'ListItem',
          position: 2,
          name: currentCategory.name,
          item: `${SITE.url}/category/${slugify(currentCategory.slug || currentCategory.name)}-${currentCategory.id}`,
        });
      }
      crumbs.push({
        '@type': 'ListItem',
        position: crumbs.length + 1,
        name: currentProduct.name,
        item: pageUrl,
      });
      const price = Number(currentProduct.price || 0);
      graph.push({
        '@type': 'Product',
        name: currentProduct.name,
        description: metaDesc,
        image: currentProduct.image_url || `${SITE.url}/v0rix9-logo1.png`,
        url: pageUrl,
        brand: { '@type': 'Brand', name: 'V0RIX9' },
        offers: {
          '@type': 'Offer',
          url: pageUrl,
          priceCurrency: 'INR',
          price: price.toFixed(2),
          availability: 'https://schema.org/InStock',
          seller: { '@id': `${SITE.url}/#organization` },
        },
      });
    } else if (currentCategory) {
      crumbs.push({
        '@type': 'ListItem',
        position: 2,
        name: currentCategory.name,
        item: pageUrl,
      });
    } else if (routeType === 'explore' || routeType === 'free') {
      crumbs.push({
        '@type': 'ListItem',
        position: 2,
        name: routeType === 'free' ? 'Free Vault' : 'Explore Marketplace',
        item: pageUrl,
      });
    }
    if (crumbs.length > 1) graph.push({ '@type': 'BreadcrumbList', itemListElement: crumbs });
    ld.textContent = graph.length
      ? JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
      : '';
  }, [path, routeType, currentProduct, currentCategory, isKnownRoute]);

  if (path === '/control-panel') {
    return (
      <>
        <Suspense fallback={<RouteFallback />}>
        <AdminPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onNotify={notify}
          onNavigate={navigate}
          onRefreshStore={loadStore}
        />
        </Suspense>
        {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
      </>
    );
  }

  return (
    <>
      <AnimatedBackground theme={theme} />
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

      {loadError && !loading && (
        <div className="container">
          <div className="load-error-banner" role="alert">
            <span>We could not load the store right now. Please check your connection and try again.</span>
            <button type="button" className="btn btn-secondary" onClick={loadStore}>
              Retry
            </button>
          </div>
        </div>
      )}

      <PageErrorBoundary key={path}>
      <Suspense fallback={<RouteFallback />}>
      {!isKnownRoute ? (
        <main className="page-wrap">
          <div className="container">
            <div className="empty-box">
              <h1>Page not found</h1>
              <p>The page you are looking for does not exist or may have moved.</p>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/explore')}>
                Browse the store
              </button>
            </div>
          </div>
        </main>
      ) : routeType === 'explore' ? (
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
      </Suspense>
      </PageErrorBoundary>

      <Footer onOpenFeedback={() => setFeedbackOpen(true)} onNotify={notify} />

      <InstallAppButton
        variant="floating"
        currentPath={path}
        hidden={Boolean(checkoutProduct || quickViewProduct || wishlistDrawerOpen)}
      />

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

      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
    </>
  );
}