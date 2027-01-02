// src/pages/AdminPage.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  Trash2,
  TrendingUp,
  UploadCloud,
  Wand2,
  X,
} from 'lucide-react';
import {
  SITE,
  formatINR,
  getCleanDescription,
  getFreeDownloadUrl,
  productPath,
} from '../config/site';
import {
  fetchAdminDashboardData,
  getPrivateDownloadUrl,
  saveAdminCategory,
  saveAdminProduct,
  supabase,
} from '../services/supabase';
import {
  buildFeedbackReply,
  buildOrderReply,
  generateProductWithAI,
  getAISettings,
  normalizeProductTitle,
  runStoreAudit,
  saveAISettings,
  testGeminiConnection,
} from '../services/aiAdmin';

const EMPTY_PRODUCT = {
  name: '',
  category_id: '',
  short_description: '',
  description: '',
  price: '49',
  image_url: '',
  download_url: '',
  free_download_url: '',
  status: 'published',
  product_type: 'Digital Asset',
  is_featured: false,
};

export default function AdminPage({ theme, onToggleTheme, onNotify, onNavigate, onRefreshStore }) {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const [tab, setTab] = useState('overview');
  const [data, setData] = useState({
    orders: [],
    reviews: [],
    views: [],
    products: [],
    categories: [],
    feedback: [],
  });

  const [search, setSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [reviewFilter, setReviewFilter] = useState('all');
  const [feedbackFilter, setFeedbackFilter] = useState('all');
  const [expandedOrderId, setExpandedOrderId] = useState(null);

  // Product Form + Drag & Drop
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [productFile, setProductFile] = useState(null);
  const [productPreview, setProductPreview] = useState('');
  const [editingProductId, setEditingProductId] = useState(null);
  const [dragOverProd, setDragOverProd] = useState(false);
  const prodFileInputRef = useRef(null);

  // Category Form + Drag & Drop
  const [categoryForm, setCategoryForm] = useState({ name: '', image_url: '' });
  const [categoryFile, setCategoryFile] = useState(null);
  const [categoryPreview, setCategoryPreview] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [dragOverCat, setDragOverCat] = useState(false);
  const catFileInputRef = useRef(null);

  // AI Operations State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSettings, setAiSettings] = useState(() => getAISettings());
  const [showAiConfig, setShowAiConfig] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);
  const [aiTestBusy, setAiTestBusy] = useState(false);

  const isAdmin = session?.user?.app_metadata?.role === 'admin';

  // Manage local preview object URLs safely
  useEffect(() => {
    if (!productFile) {
      setProductPreview('');
      return;
    }
    const url = URL.createObjectURL(productFile);
    setProductPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [productFile]);

  useEffect(() => {
    if (!categoryFile) {
      setCategoryPreview('');
      return;
    }
    const url = URL.createObjectURL(categoryFile);
    setCategoryPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [categoryFile]);

  async function loadAdmin() {
    setBusy(true);
    try {
      const next = await fetchAdminDashboardData();
      setData(next);
    } catch (err) {
      onNotify(err?.message || 'Admin data could not load.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: res }) => {
      setSession(res.session);
      if (res.session?.user?.app_metadata?.role === 'admin') loadAdmin();
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_ev, nextSession) => {
      setSession(nextSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    if (!supabase) return onNotify('Supabase .env missing.');
    setBusy(true);
    const { data: res, error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return onNotify(error.message);
    if (res.user?.app_metadata?.role !== 'admin') {
      await supabase.auth.signOut();
      return onNotify('This account does not have admin permission.');
    }
    setSession(res.session);
    await loadAdmin();
    onNotify('Welcome to V0RIX9 Control Panel.');
  }

  function exportCSV(filename, rows) {
    if (!rows.length) return onNotify('No records to export.');
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    // Neutralise spreadsheet formula injection: customer-supplied fields
    // (name/message) starting with =, +, -, @ must not execute in Excel/Sheets.
    const cell = (v) => {
      const text = String(v ?? '');
      const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csv = [
      keys.join(','),
      ...rows.map((r) => keys.map((k) => cell(r[k])).join(',')),
    ].join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filename}`);
  }

  async function handleMagicFill(customInput) {
    const raw = (customInput ?? aiPrompt ?? productForm.name).trim();
    if (!raw) {
      onNotify('Type a rough title or filename first (e.g. "500tb_reels_bundle").');
      return false;
    }
    setAiBusy(true);
    try {
      // Use the key currently typed in the panel, even if Save was not tapped.
      saveAISettings(aiSettings);
      const isFree = Number(productForm.price || 0) <= 0;
      const draft = await generateProductWithAI({
        rawInput: raw,
        categories: data.categories,
        isFree,
        settings: aiSettings,
      });
      setProductForm((prev) => ({
        ...prev,
        name: draft.name,
        short_description: draft.short_description,
        description: draft.description,
        product_type: draft.product_type || prev.product_type,
        category_id: draft.category_id || prev.category_id,
        price: isFree ? '0' : prev.price && Number(prev.price) > 0 ? prev.price : draft.price,
      }));

      if (draft.ai_error) {
        setAiStatus({
          type: 'error',
          message: `${draft.source} used because live AI failed. ${draft.ai_error}`,
        });
        onNotify(`Filled with ${draft.source}. Live AI error is shown in the banner.`);
      } else if (draft.source === 'Gemini Live AI' || draft.source === 'Live AI Worker') {
        setAiStatus({
          type: 'success',
          message: `${draft.source} generated this draft. Review it before saving.`,
        });
        onNotify(`Filled with ${draft.source}! Review & save.`);
      } else {
        setAiStatus({
          type: 'info',
          message:
            'Built-in V0RIX9 AI used. Paste a Gemini key in AI Engine and tap Test Gemini API for live AI.',
        });
        onNotify(`Filled with ${draft.source}! Review & save.`);
      }
      return true;
    } catch (err) {
      const message = err?.message || 'AI Magic Fill failed.';
      setAiStatus({ type: 'error', message });
      onNotify(message);
      return false;
    } finally {
      setAiBusy(false);
    }
  }

  async function handleTestGemini() {
    setAiTestBusy(true);
    setAiStatus({ type: 'info', message: 'Testing Gemini API with the key in this browser...' });
    try {
      // Save first so the tested key is exactly the one generation will use.
      saveAISettings(aiSettings);
      const result = await testGeminiConnection(aiSettings);
      setAiStatus({
        type: result.ok ? 'success' : 'error',
        message: result.message,
      });
      onNotify(result.message);
    } catch (err) {
      const message = err?.message || 'Gemini API test failed.';
      setAiStatus({ type: 'error', message });
      onNotify(message);
    } finally {
      setAiTestBusy(false);
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveAdminProduct({
        form: productForm,
        imageFile: productFile,
        editingId: editingProductId,
      });
      setProductForm(EMPTY_PRODUCT);
      setProductFile(null);
      setEditingProductId(null);
      setAiPrompt('');
      await loadAdmin();
      onRefreshStore();
      onNotify(editingProductId ? 'Product updated.' : 'Product published!');
    } catch (err) {
      onNotify(err?.message || 'Could not save product.');
    } finally {
      setBusy(false);
    }
  }

  async function startEditProduct(p) {
    setTab('products');
    setEditingProductId(p.id);
    const paidUrl = await getPrivateDownloadUrl(p.id);
    setProductForm({
      name: p.name || '',
      category_id: p.category_id || '',
      short_description: p.short_description || '',
      description: getCleanDescription(p.description || ''),
      price: String(p.price ?? 0),
      image_url: p.image_url || '',
      download_url: paidUrl,
      free_download_url: getFreeDownloadUrl(p),
      status: p.status || 'published',
      product_type: p.product_type || 'Digital Asset',
      is_featured: Boolean(p.is_featured),
    });
    setProductFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleQuickToggleProduct(product, field, nextValue, message) {
    const { error } = await supabase
      .from('products')
      .update({ [field]: nextValue })
      .eq('id', product.id);
    if (error) return onNotify(error.message);
    await loadAdmin();
    onRefreshStore();
    onNotify(message);
  }

  async function handleAutoFixIssue(issue) {
    if (issue.type === 'fix_title' || issue.type === 'fix_short') {
      setBusy(true);
      const { error } = await supabase
        .from('products')
        .update(issue.fixPayload)
        .eq('id', issue.productId);
      setBusy(false);
      if (error) return onNotify(error.message);
      await loadAdmin();
      onRefreshStore();
      onNotify('Auto-fixed directly in Supabase!');
      return;
    }

    if (issue.type === 'edit_product' && issue.product) {
      await startEditProduct(issue.product);
      return;
    }

    if (issue.type === 'new_free') {
      setEditingProductId(null);
      setProductForm({ ...EMPTY_PRODUCT, price: '0' });
      setTab('products');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (issue.type === 'go_tab' && issue.tab) {
      setTab(issue.tab);
    }
  }

  async function handleDelete(table, id, label) {
    if (!confirm(`Delete this ${label} permanently?`)) return;
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) return onNotify(error.message);
    await loadAdmin();
    onRefreshStore();
    onNotify(`${label} deleted.`);
  }

  async function handleUpdateStatus(table, id, status) {
    const { error } = await supabase.from(table).update({ status }).eq('id', id);
    if (error) return onNotify(error.message);
    await loadAdmin();
    onRefreshStore();
    onNotify('Status updated.');
  }

  async function handleSaveCategory(e) {
    e.preventDefault();
    if (!categoryForm.name.trim()) return;
    setBusy(true);
    try {
      await saveAdminCategory({
        form: categoryForm,
        imageFile: categoryFile,
        editingId: editingCategoryId,
      });
      setCategoryForm({ name: '', image_url: '' });
      setCategoryFile(null);
      setEditingCategoryId(null);
      await loadAdmin();
      onRefreshStore();
      onNotify(editingCategoryId ? 'Category updated.' : 'Category added.');
    } catch (err) {
      onNotify(err?.message || 'Could not save category.');
    } finally {
      setBusy(false);
    }
  }

  function handleDropImage(e, target) {
    e.preventDefault();
    if (target === 'product') setDragOverProd(false);
    if (target === 'category') setDragOverCat(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      return onNotify('Please drop a valid image file (PNG, JPG, WEBP).');
    }
    if (file.size > 5 * 1024 * 1024) {
      return onNotify('Image must be 5 MB or smaller.');
    }
    if (target === 'product') setProductFile(file);
    if (target === 'category') setCategoryFile(file);
  }

  async function copyReply(text) {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Reply copied to clipboard.');
    } catch {
      onNotify('Could not copy text.');
    }
  }

  const stats = useMemo(() => {
    const viewMap = data.views.reduce(
      (acc, v) => ((acc[v.product_id] = (acc[v.product_id] || 0) + 1), acc),
      {}
    );
    const revenue = data.orders
      .filter((o) => ['paid', 'delivered'].includes(o.status))
      .reduce((sum, o) => sum + Number(o.unit_price || 0) * Number(o.quantity || 1), 0);

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      const str = d.toDateString();
      return {
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        views: data.views.filter((v) => new Date(v.viewed_at).toDateString() === str).length,
        orders: data.orders.filter(
          (o) => new Date(o.created_at).toDateString() === str && o.status !== 'archived'
        ).length,
      };
    });
    const peak = Math.max(1, ...days.map((d) => Math.max(d.views, d.orders)));

    return {
      viewMap,
      revenue,
      days,
      peak,
      freeCount: data.products.filter((p) => Number(p.price || 0) <= 0).length,
      pendingOrders: data.orders.filter((o) => o.status === 'pending').length,
      pendingReviews: data.reviews.filter((r) => r.status === 'pending').length,
      newFeedback: data.feedback.filter((f) => f.status === 'new').length,
    };
  }, [data]);

  const audit = useMemo(() => runStoreAudit(data), [data]);

  const filteredOrders = data.orders.filter(
    (o) =>
      o.status !== 'archived' &&
      (orderFilter === 'all' || o.status === orderFilter) &&
      `${o.order_number || ''} ${o.customer_name || ''} ${o.email || ''} ${
        o.product_name_snapshot || ''
      }`
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  if (!isAdmin) {
    return (
      <main className="page-wrap">
        <div className="container" style={{ maxWidth: 440, marginTop: 48 }}>
          <div className="admin-card">
            <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Shield size={14} /> PRIVATE OWNER ACCESS
            </div>
            <h1 style={{ fontFamily: 'var(--font-display)', margin: '8px 0 6px' }}>
              V0RIX9 Control Panel
            </h1>
            <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
              Sign in with your authorized Supabase admin credentials.
            </p>
            <form className="form-stack" onSubmit={handleLogin}>
              <label className="form-field">
                Admin Email
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="form-field">
                Password
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
                {busy ? 'Verifying...' : 'Sign In to Console'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-full"
                onClick={() => onNavigate('/')}
              >
                Return to Storefront
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  const isFreePrice = Number(productForm.price || 0) <= 0;
  const activeProdImg = productPreview || productForm.image_url;
  const activeCatImg = categoryPreview || categoryForm.image_url;
  const aiStatusBanner = aiStatus ? (
    <div className={`ai-status-banner ai-status-${aiStatus.type}`} role="status">
      {aiStatus.type === 'success' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
      <span>{aiStatus.message}</span>
      <button
        type="button"
        className="ai-status-close"
        aria-label="Dismiss AI status"
        onClick={() => setAiStatus(null)}
      >
        <X size={15} />
      </button>
    </div>
  ) : null;

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand-head">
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
          <span className="admin-role-tag">OWNER OS</span>
        </div>

        <nav className="admin-nav">
          {[
            ['overview', 'Overview', LayoutDashboard, 0],
            ['ai', 'AI Assistant', Bot, audit.issues.length],
            ['products', 'Products', Package, data.products.length],
            ['orders', 'Orders', ShoppingBag, stats.pendingOrders],
            ['reviews', 'Reviews', Star, stats.pendingReviews],
            ['feedback', 'Feedback', MessageCircle, stats.newFeedback],
            ['categories', 'Categories', Menu, data.categories.length],
          ].map(([id, label, Icon, count]) => (
            <button
              key={id}
              type="button"
              className={tab === id ? 'active' : ''}
              onClick={() => {
                setTab(id);
                setSearch('');
              }}
            >
              <Icon size={16} />
              <span>{label}</span>
              {count > 0 && <b className="admin-nav-pill">{count}</b>}
            </button>
          ))}
        </nav>

        <div className="admin-side-foot">
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={() => onNavigate('/')}
          >
            Live Storefront <ArrowUpRight size={14} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={async () => {
              await supabase.auth.signOut();
              setSession(null);
              setData({ orders: [], reviews: [], views: [], products: [], categories: [], feedback: [] });
              onNavigate('/');
            }}
          >
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      <section className="admin-content">
        <div className="admin-header">
          <div>
            <div className="eyebrow">V0RIX9 CONTROL PANEL</div>
            <h1 className="admin-page-title">
              {tab === 'ai' ? 'AI Operations Assistant' : tab}
            </h1>
          </div>

          <div className="admin-head-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingProductId(null);
                setProductForm(EMPTY_PRODUCT);
                setProductFile(null);
                setTab('products');
              }}
            >
              <Plus size={15} /> Add Product
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              title="Day / Night Mode"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={loadAdmin}
              disabled={busy}
            >
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        </div>

        {/* =====================================================
            TAB 1: OVERVIEW + 7-DAY ANALYTICS + AI HEALTH BANNER
            ===================================================== */}
        {tab === 'overview' && (
          <>
            <div className="ai-health-banner">
              <div className="ai-health-score">
                <strong>{audit.score}</strong>
                <span>/ 100</span>
              </div>
              <div className="ai-health-copy">
                <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={12} /> AI STORE HEALTH
                </div>
                <h3>
                  {audit.issues.length === 0
                    ? 'Your storefront is in top shape!'
                    : `${audit.issues.length} quick optimization${audit.issues.length > 1 ? 's' : ''} detected`}
                </h3>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  {audit.issues.length === 0
                    ? 'All product titles, thumbnails, and moderation queues look clean.'
                    : 'Auto-fix messy titles, clean card descriptions, or handle pending queues in 1 click.'}
                </p>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => setTab('ai')}>
                <Bot size={15} /> Open AI Assistant
              </button>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <span>Confirmed Revenue</span>
                <strong>{formatINR(stats.revenue)}</strong>
              </div>
              <div className="stat-card">
                <span>Total Orders</span>
                <strong>{data.orders.length}</strong>
              </div>
              <div className="stat-card">
                <span>Product Views</span>
                <strong>{data.views.length}</strong>
              </div>
              <div className="stat-card">
                <span>Catalog Items</span>
                <strong>
                  {data.products.length}{' '}
                  <small className="muted" style={{ fontSize: 12 }}>
                    ({stats.freeCount} free)
                  </small>
                </strong>
              </div>
              <div className="stat-card">
                <span>Pending Reviews</span>
                <strong>{stats.pendingReviews}</strong>
              </div>
              <div className="stat-card">
                <span>New Feedback</span>
                <strong>{stats.newFeedback}</strong>
              </div>
            </div>

            <div className="admin-two-col">
              <div className="admin-card">
                <div className="admin-card-title-row">
                  <h3>
                    <TrendingUp size={16} /> Last 7 Days Activity
                  </h3>
                  <div className="chart-legend">
                    <span>
                      <i className="leg-views" /> Views
                    </span>
                    <span>
                      <i className="leg-orders" /> Orders
                    </span>
                  </div>
                </div>
                <div className="v9-activity-chart">
                  {stats.days.map((day) => (
                    <div className="v9-chart-col" key={day.key}>
                      <div className="v9-chart-bars">
                        <span
                          className="bar-views"
                          style={{ height: `${Math.max(8, (day.views / stats.peak) * 100)}%` }}
                          title={`${day.views} views`}
                        />
                        <span
                          className="bar-orders"
                          style={{ height: `${Math.max(8, (day.orders / stats.peak) * 100)}%` }}
                          title={`${day.orders} orders`}
                        />
                      </div>
                      <small>{day.label}</small>
                    </div>
                  ))}
                </div>
              </div>

              <div className="admin-card">
                <h3 style={{ marginTop: 0 }}>Most Viewed Products</h3>
                {data.products.length === 0 ? (
                  <p className="muted">No products yet.</p>
                ) : (
                  data.products
                    .slice()
                    .sort((a, b) => (stats.viewMap[b.id] || 0) - (stats.viewMap[a.id] || 0))
                    .slice(0, 6)
                    .map((p) => (
                      <div className="admin-row" key={p.id}>
                        <span>{normalizeProductTitle(p.name)}</span>
                        <strong>{stats.viewMap[p.id] || 0} views</strong>
                      </div>
                    ))
                )}
              </div>
            </div>
          </>
        )}

        {/* =====================================================
            TAB 2: AI OPERATIONS ASSISTANT (1-CLICK FIXES & DRAFTS)
            ===================================================== */}
        {tab === 'ai' && (
          <>
            <div className="admin-card ai-copilot-card">
              <div className="admin-card-title-row">
                <div>
                  <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Wand2 size={13} /> QUICK PRODUCT GENERATOR
                  </div>
                  <h3 style={{ margin: '6px 0 4px' }}>Draft a New Product with AI</h3>
                  <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                    Paste a rough filename or idea — AI will clean the title, pick the right category, write SEO copy, and jump straight to the upload form.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={aiTestBusy}
                    onClick={handleTestGemini}
                  >
                    <RefreshCw size={14} /> {aiTestBusy ? 'Testing...' : 'Test Gemini API'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowAiConfig((v) => !v)}
                  >
                    <Settings size={14} /> AI Engine
                  </button>
                </div>
              </div>

              {showAiConfig && (
                <div className="ai-config-box">
                  <div className="form-row">
                    <label className="form-field">
                      Optional Cloudflare AI Worker URL (HTTPS)
                      <input
                        type="url"
                        placeholder="https://your-ai-worker.workers.dev"
                        value={aiSettings.workerUrl || ''}
                        onChange={(e) => { setAiSettings({ ...aiSettings, workerUrl: e.target.value }); setAiStatus(null); }}
                      />
                    </label>
                    <label className="form-field">
                      Optional Gemini API Key (Stored locally in this browser only)
                      <input
                        type="password"
                        placeholder="AIza..."
                        value={aiSettings.geminiKey || ''}
                        onChange={(e) => { setAiSettings({ ...aiSettings, geminiKey: e.target.value }); setAiStatus(null); }}
                      />
                    </label>
                  </div>
                  <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        saveAISettings(aiSettings);
                        onNotify('AI settings saved locally.');
                      }}
                    >
                      Save AI Settings
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={aiTestBusy}
                      onClick={handleTestGemini}
                    >
                      <RefreshCw size={14} /> {aiTestBusy ? 'Testing...' : 'Test Gemini API'}
                    </button>
                    <span className="muted" style={{ fontSize: 12, alignSelf: 'center' }}>
                      Test uses the key currently typed above and saves it in this browser. Leave blank to use Built-in V0RIX9 Smart AI (works offline &amp; free).
                    </span>
                  </div>
                </div>
              )}

              {aiStatusBanner}

              <div className="ai-prompt-row">
                <input
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder='Example: "1000_ai_reels_viral_pack" or "Free CapCut Templates Bundle"'
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={aiBusy}
                  onClick={async () => {
                    setEditingProductId(null);
                    const generated = await handleMagicFill(aiPrompt);
                    if (generated) setTab('products');
                  }}
                >
                  <Sparkles size={15} /> {aiBusy ? 'Generating...' : 'Generate & Open Form'}
                </button>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-title-row">
                <h3>
                  Store Health Checklist ({audit.score}/100)
                </h3>
                <span className="muted" style={{ fontSize: 12 }}>
                  {audit.issues.length} item{audit.issues.length === 1 ? '' : 's'}
                </span>
              </div>

              {audit.issues.length === 0 ? (
                <div className="ai-all-good">
                  <CheckCircle2 size={28} />
                  <strong>Zero issues found</strong>
                  <span>Every published product, thumbnail, and queue looks clean.</span>
                </div>
              ) : (
                <div className="ai-issue-list">
                  {audit.issues.map((issue) => (
                    <div className="ai-issue-row" key={issue.id}>
                      <div className={`ai-sev-dot sev-${issue.severity}`}>
                        <AlertTriangle size={15} />
                      </div>
                      <div className="ai-issue-copy">
                        <strong>{issue.title}</strong>
                        <p>{issue.detail}</p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => handleAutoFixIssue(issue)}
                      >
                        {issue.type === 'fix_title' || issue.type === 'fix_short'
                          ? 'Auto-Fix Now'
                          : issue.type === 'edit_product'
                          ? 'Fix in Editor'
                          : issue.type === 'new_free'
                          ? 'Add Free Drop'
                          : 'Open Queue'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* =====================================================
            TAB 3: PRODUCTS (DRAG-DROP + FREE/PAID SWITCH + AI FILL)
            ===================================================== */}
        {tab === 'products' && (
          <>
            <div className="admin-card">
              <div className="admin-card-title-row">
                <h3 style={{ margin: 0 }}>
                  {editingProductId ? 'Edit Product' : 'Add New Product'}
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={aiBusy}
                  onClick={() => handleMagicFill(productForm.name || aiPrompt)}
                >
                  <Wand2 size={14} /> {aiBusy ? 'Writing...' : 'AI Magic Fill'}
                </button>
              </div>

              {aiStatusBanner}

              <form className="form-stack" onSubmit={handleSaveProduct}>
                {/* Clean Free vs Paid Mode Switcher */}
                <div className="pricing-mode-switch" role="group" aria-label="Pricing mode">
                  <button
                    type="button"
                    className={!isFreePrice ? 'active' : ''}
                    onClick={() =>
                      setProductForm((prev) => ({
                        ...prev,
                        price: Number(prev.price) > 0 ? prev.price : '49',
                        free_download_url: '',
                      }))
                    }
                  >
                    Paid Asset (Cashfree Unlock)
                  </button>
                  <button
                    type="button"
                    className={isFreePrice ? 'active is-free' : ''}
                    onClick={() =>
                      setProductForm((prev) => ({
                        ...prev,
                        price: '0',
                        download_url: '',
                      }))
                    }
                  >
                    Free Vault Drop (₹0 Direct Link)
                  </button>
                </div>

                <div className="product-editor-grid">
                  {/* Left: Drag & Drop Cover Image Box */}
                  <div>
                    <div
                      className={`dropzone-box ${dragOverProd ? 'is-drag' : ''}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverProd(true);
                      }}
                      onDragLeave={() => setDragOverProd(false)}
                      onDrop={(e) => handleDropImage(e, 'product')}
                      onClick={() => prodFileInputRef.current?.click()}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          prodFileInputRef.current?.click();
                        }
                      }}
                    >
                      <input
                        ref={prodFileInputRef}
                        type="file"
                        hidden
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => setProductFile(e.target.files?.[0] || null)}
                      />
                      {activeProdImg ? (
                        <>
                          <img src={activeProdImg} alt="Thumbnail preview" className="dropzone-img" />
                          <span className="dropzone-replace">
                            <ImagePlus size={14} /> Replace Cover
                          </span>
                        </>
                      ) : (
                        <div className="dropzone-empty">
                          <UploadCloud size={26} />
                          <strong>Drop 1:1 Cover Image</strong>
                          <small>or click to browse (JPG/PNG/WEBP · Max 5 MB)</small>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Core Fields */}
                  <div className="form-stack" style={{ marginTop: 0 }}>
                    <label className="form-field">
                      Product Title *
                      <input
                        required
                        placeholder="e.g. 4000+ Viral Instagram Reels Bundle"
                        value={productForm.name}
                        onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                      />
                    </label>

                    <div className="form-row">
                      <label className="form-field">
                        {isFreePrice ? 'Price (FREE)' : 'Price (INR) *'}
                        <input
                          required
                          type="number"
                          min={0}
                          disabled={isFreePrice}
                          value={productForm.price}
                          onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                        />
                      </label>

                      <label className="form-field">
                        Category
                        <select
                          value={productForm.category_id}
                          onChange={(e) =>
                            setProductForm({ ...productForm, category_id: e.target.value })
                          }
                        >
                          <option value="">Uncategorized</option>
                          {data.categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="form-row">
                      <label className="form-field">
                        Asset Type Label
                        <input
                          placeholder="e.g. Creator Bundle, eBook, APK"
                          value={productForm.product_type}
                          onChange={(e) =>
                            setProductForm({ ...productForm, product_type: e.target.value })
                          }
                        />
                      </label>

                      <label className="form-field">
                        Visibility Status
                        <select
                          value={productForm.status}
                          onChange={(e) =>
                            setProductForm({ ...productForm, status: e.target.value })
                          }
                        >
                          <option value="published">Published (Live)</option>
                          <option value="draft">Draft (Hidden)</option>
                        </select>
                      </label>
                    </div>

                    {isFreePrice ? (
                      <label className="form-field">
                        Free Direct Download URL (Opens immediately for users)
                        <input
                          type="url"
                          placeholder="https://drive.google.com/... or direct link"
                          value={productForm.free_download_url}
                          onChange={(e) =>
                            setProductForm({ ...productForm, free_download_url: e.target.value })
                          }
                        />
                      </label>
                    ) : (
                      <label className="form-field">
                        Private Google Drive Link (Unlocked ONLY after verified Cashfree payment)
                        <input
                          type="url"
                          placeholder="https://drive.google.com/..."
                          value={productForm.download_url}
                          onChange={(e) =>
                            setProductForm({ ...productForm, download_url: e.target.value })
                          }
                        />
                      </label>
                    )}
                  </div>
                </div>

                <label className="form-field">
                  Short Description (Shown on Cards)
                  <input
                    placeholder="Crisp 1-line value pitch..."
                    value={productForm.short_description}
                    onChange={(e) =>
                      setProductForm({ ...productForm, short_description: e.target.value })
                    }
                  />
                </label>

                <label className="form-field">
                  Full Description (Shown on Product Detail Page)
                  <textarea
                    rows={4}
                    placeholder="Include what's inside, compatibility, and delivery details..."
                    value={productForm.description}
                    onChange={(e) =>
                      setProductForm({ ...productForm, description: e.target.value })
                    }
                  />
                </label>

                <label className="admin-check-pill">
                  <input
                    type="checkbox"
                    checked={productForm.is_featured}
                    onChange={(e) =>
                      setProductForm({ ...productForm, is_featured: e.target.checked })
                    }
                  />
                  <span>
                    <strong>Feature in &ldquo;The latest&rdquo; Showcase</strong>
                    <small>Highlights this item at the top of the storefront</small>
                  </span>
                </label>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                    {editingProductId ? <Check size={16} /> : <Plus size={16} />}
                    {busy ? 'Saving...' : editingProductId ? 'Save Changes' : 'Publish Product'}
                  </button>
                  {editingProductId && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-lg"
                      onClick={() => {
                        setEditingProductId(null);
                        setProductForm(EMPTY_PRODUCT);
                        setProductFile(null);
                      }}
                    >
                      <X size={15} /> Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="admin-card">
              <div className="admin-toolbar">
                <h3>All Products ({data.products.length})</h3>
                <input
                  placeholder="Search products..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => exportCSV('v0rix9-products.csv', data.products)}
                >
                  <Download size={14} /> Export CSV
                </button>
              </div>

              {data.products
                .filter((p) =>
                  `${p.name} ${p.short_description || ''}`
                    .toLowerCase()
                    .includes(search.toLowerCase())
                )
                .map((p) => {
                  const isPublished = p.status === 'published';
                  const catName =
                    data.categories.find((c) => c.id === p.category_id)?.name || 'Uncategorized';
                  return (
                    <div className="admin-row" key={p.id}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {p.image_url ? (
                          <img src={p.image_url} alt="" className="admin-thumb" />
                        ) : (
                          <span className="admin-thumb admin-thumb-empty">V9</span>
                        )}
                        <div>
                          <strong>{p.name}</strong>
                          <div className="muted" style={{ fontSize: 12 }}>
                            {formatINR(p.price)} · {catName} · {stats.viewMap[p.id] || 0} views
                          </div>
                        </div>
                      </div>

                      <div className="admin-quick-actions">
                        <button
                          type="button"
                          className={`quick-chip ${p.is_featured ? 'is-on' : ''}`}
                          onClick={() =>
                            handleQuickToggleProduct(
                              p,
                              'is_featured',
                              !p.is_featured,
                              p.is_featured ? 'Removed from Featured.' : 'Added to Featured!'
                            )
                          }
                          title="Toggle Featured"
                        >
                          <Star size={13} fill={p.is_featured ? 'currentColor' : 'none'} />
                          Featured
                        </button>

                        <button
                          type="button"
                          className={`quick-chip ${isPublished ? 'is-live' : ''}`}
                          onClick={() =>
                            handleQuickToggleProduct(
                              p,
                              'status',
                              isPublished ? 'draft' : 'published',
                              isPublished ? 'Moved to Draft.' : 'Published Live!'
                            )
                          }
                          title="Toggle Visibility"
                        >
                          {isPublished ? <Eye size={13} /> : <EyeOff size={13} />}
                          {isPublished ? 'Live' : 'Draft'}
                        </button>

                        <a
                          href={productPath(p)}
                          target="_blank"
                          rel="noreferrer"
                          className="icon-btn"
                          title="Open Live Page"
                          aria-label="Open live product page"
                        >
                          <ArrowUpRight size={15} />
                        </a>

                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => startEditProduct(p)}
                          aria-label="Edit product"
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handleDelete('products', p.id, 'Product')}
                          aria-label="Delete product"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </>
        )}

        {/* =====================================================
            TAB 4: ORDERS (SMART WHATSAPP REPLY + STATUS CONTROL)
            ===================================================== */}
        {tab === 'orders' && (
          <div className="admin-card">
            <div className="admin-toolbar">
              <h3>Orders</h3>
              <input
                placeholder="Search order, name, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                {['pending', 'contacted', 'payment_pending', 'paid', 'delivered', 'cancelled'].map(
                  (s) => (
                    <option key={s} value={s}>
                      {s.replace('_', ' ')}
                    </option>
                  )
                )}
              </select>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => exportCSV('v0rix9-orders.csv', data.orders)}
              >
                <Download size={14} /> Export CSV
              </button>
            </div>

            {filteredOrders.length === 0 && (
              <div className="empty-box" style={{ marginTop: 16 }}>
                <strong>No orders match this filter.</strong>
                <p style={{ margin: '6px 0 0' }}>
                  {orderFilter === 'all' && !search
                    ? 'New orders will appear here as soon as a customer checks out.'
                    : 'Try a different status or clear the search to see all orders.'}
                </p>
                {(orderFilter !== 'all' || search) && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ marginTop: 12 }}
                    onClick={() => {
                      setOrderFilter('all');
                      setSearch('');
                    }}
                  >
                    Show All Orders
                  </button>
                )}
              </div>
            )}
            {filteredOrders.map((o) => {
                const replyMsg = buildOrderReply(o);
                const digits = String(o.whatsapp || o.phone || '').replace(/\D/g, '');
                return (
                  <div className="admin-row" key={o.id} style={{ display: 'block' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <strong>
                        {o.order_number || o.id} · {o.product_name_snapshot}
                      </strong>
                      <span className={`status-pill ${o.status}`}>
                        {o.status.replace('_', ' ')}
                      </span>
                    </div>

                    <p className="muted" style={{ margin: '6px 0', fontSize: 13 }}>
                      {o.customer_name} · {o.email} · {o.phone} · Total:{' '}
                      <strong>
                        {formatINR(Number(o.unit_price || 0) * Number(o.quantity || 1))}
                      </strong>
                    </p>

                    {expandedOrderId === o.id && (
                      <div className="order-expand-box">
                        <div>
                          <small className="muted">Submitted</small>
                          <strong>
                            {o.created_at ? new Date(o.created_at).toLocaleString('en-IN') : '—'}
                          </strong>
                        </div>
                        <div>
                          <small className="muted">Quantity</small>
                          <strong>{o.quantity || 1}</strong>
                        </div>
                        {o.customer_message && (
                          <div style={{ gridColumn: '1 / -1' }}>
                            <small className="muted">Customer Note</small>
                            <p style={{ margin: '4px 0 0', fontSize: 13 }}>{o.customer_message}</p>
                          </div>
                        )}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        gap: 8,
                        flexWrap: 'wrap',
                        marginTop: 10,
                        alignItems: 'center',
                      }}
                    >
                      <select
                        value={o.status}
                        onChange={(e) => handleUpdateStatus('orders', o.id, e.target.value)}
                      >
                        {[
                          'pending',
                          'contacted',
                          'payment_pending',
                          'paid',
                          'delivered',
                          'cancelled',
                        ].map((s) => (
                          <option key={s} value={s}>
                            {s.replace('_', ' ')}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setExpandedOrderId(expandedOrderId === o.id ? null : o.id)}
                      >
                        {expandedOrderId === o.id ? 'Hide Details' : 'Details'}
                      </button>

                      {digits && (
                        <a
                          href={`https://wa.me/${digits}?text=${encodeURIComponent(replyMsg)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-free"
                        >
                          <MessageCircle size={14} /> Smart WhatsApp
                        </a>
                      )}

                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => copyReply(replyMsg)}
                      >
                        <Copy size={14} /> Copy Reply
                      </button>

                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleUpdateStatus('orders', o.id, 'archived')}
                      >
                        Archive
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {/* =====================================================
            TAB 5: REVIEWS MODERATION
            ===================================================== */}
        {tab === 'reviews' && (
          <div className="admin-card">
            <div className="admin-toolbar">
              <h3>Reviews ({data.reviews.length})</h3>
              <select value={reviewFilter} onChange={(e) => setReviewFilter(e.target.value)}>
                <option value="all">All Reviews</option>
                {['pending', 'approved', 'rejected'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            {data.reviews
              .filter((r) => reviewFilter === 'all' || r.status === reviewFilter)
              .map((r) => (
                <div className="admin-row" key={r.id}>
                  <div>
                    <strong>{r.customer_name}</strong> · {r.rating}/5{' '}
                    <span className={`status-pill ${r.status}`}>{r.status}</span>
                    <div style={{ fontSize: 13, marginTop: 4 }}>{r.title}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {r.review_text}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {r.status !== 'approved' && (
                      <button
                        type="button"
                        className="btn btn-free"
                        onClick={() => handleUpdateStatus('reviews', r.id, 'approved')}
                      >
                        Approve
                      </button>
                    )}
                    {r.status === 'pending' && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleUpdateStatus('reviews', r.id, 'rejected')}
                      >
                        Reject
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => handleDelete('reviews', r.id, 'Review')}
                      aria-label="Delete review"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* =====================================================
            TAB 6: FEEDBACK & NEWSLETTER INBOX
            ===================================================== */}
        {tab === 'feedback' && (
          <div className="admin-card">
            <div className="admin-toolbar">
              <h3>Feedback &amp; Newsletter ({data.feedback.length})</h3>
              <input
                placeholder="Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select value={feedbackFilter} onChange={(e) => setFeedbackFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                {['new', 'reviewing', 'planned', 'completed', 'declined'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => exportCSV('v0rix9-feedback.csv', data.feedback)}
              >
                <Download size={14} /> Export CSV
              </button>
            </div>
            {data.feedback
              .filter(
                (f) =>
                  (feedbackFilter === 'all' || f.status === feedbackFilter) &&
                  `${f.message || ''} ${f.customer_name || ''} ${f.email || ''}`
                    .toLowerCase()
                    .includes(search.toLowerCase())
              )
              .map((f) => {
                const replyText = buildFeedbackReply(f);
                const digits = String(f.phone || '').replace(/\D/g, '');
                return (
                  <div className="admin-row" key={f.id}>
                    <div style={{ maxWidth: 620 }}>
                      <span className={`status-pill ${f.status}`}>{f.status}</span>{' '}
                      <strong>{f.customer_name || 'Visitor'}</strong>{' '}
                      <span className="muted" style={{ fontSize: 12 }}>
                        {f.phone ? `· ${f.phone}` : ''} {f.email ? `· ${f.email}` : ''}
                      </span>
                      <p style={{ margin: '6px 0 0', fontSize: 13 }}>{f.message}</p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        value={f.status}
                        onChange={(e) =>
                          handleUpdateStatus('feedback_requests', f.id, e.target.value)
                        }
                      >
                        {['new', 'reviewing', 'planned', 'completed', 'declined'].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      {digits && (
                        <a
                          href={`https://wa.me/${digits}?text=${encodeURIComponent(replyText)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="icon-btn"
                          title="Reply on WhatsApp"
                          aria-label="Reply on WhatsApp"
                        >
                          <MessageCircle size={15} />
                        </a>
                      )}

                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => copyReply(replyText)}
                        title="Copy Smart Reply"
                        aria-label="Copy smart reply"
                      >
                        <Copy size={15} />
                      </button>

                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => handleDelete('feedback_requests', f.id, 'Feedback')}
                        aria-label="Delete feedback"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {/* =====================================================
            TAB 7: CATEGORIES (DRAG & DROP COVER + ITEM COUNT)
            ===================================================== */}
        {tab === 'categories' && (
          <>
            <div className="admin-card">
              <h3 style={{ marginTop: 0 }}>
                {editingCategoryId ? 'Edit Category' : 'Add Category'}
              </h3>
              <form className="form-stack" onSubmit={handleSaveCategory}>
                <div className="cat-editor-grid">
                  <div
                    className={`dropzone-box cat-drop ${dragOverCat ? 'is-drag' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverCat(true);
                    }}
                    onDragLeave={() => setDragOverCat(false)}
                    onDrop={(e) => handleDropImage(e, 'category')}
                    onClick={() => catFileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                  >
                    <input
                      ref={catFileInputRef}
                      type="file"
                      hidden
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={(e) => setCategoryFile(e.target.files?.[0] || null)}
                    />
                    {activeCatImg ? (
                      <>
                        <img src={activeCatImg} alt="Category cover" className="dropzone-img" />
                        <span className="dropzone-replace">
                          <ImagePlus size={14} /> Replace
                        </span>
                      </>
                    ) : (
                      <div className="dropzone-empty">
                        <UploadCloud size={22} />
                        <strong>Drop Cover</strong>
                        <small>Optional (Max 5 MB)</small>
                      </div>
                    )}
                  </div>

                  <div className="form-stack" style={{ marginTop: 0 }}>
                    <label className="form-field">
                      Category Name *
                      <input
                        required
                        placeholder="e.g. AI Tools & Prompts"
                        value={categoryForm.name}
                        onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                      />
                    </label>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <button type="submit" className="btn btn-primary" disabled={busy}>
                        {editingCategoryId ? 'Save Category' : 'Add Category'}
                      </button>
                      {editingCategoryId && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            setEditingCategoryId(null);
                            setCategoryForm({ name: '', image_url: '' });
                            setCategoryFile(null);
                          }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </form>
            </div>

            <div className="admin-card">
              <h3 style={{ marginTop: 0 }}>Categories ({data.categories.length})</h3>
              {data.categories.map((c) => {
                const count = data.products.filter((p) => p.category_id === c.id).length;
                return (
                  <div className="admin-row" key={c.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {c.image_url ? (
                        <img src={c.image_url} alt="" className="admin-thumb" />
                      ) : (
                        <span className="admin-thumb admin-thumb-empty">V9</span>
                      )}
                      <div>
                        <strong>{c.name}</strong>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {count} {count === 1 ? 'product' : 'products'}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => {
                          setEditingCategoryId(c.id);
                          setCategoryForm({ name: c.name, image_url: c.image_url || '' });
                          setCategoryFile(null);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        aria-label="Edit category"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => handleDelete('categories', c.id, 'Category')}
                        aria-label="Delete category"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}