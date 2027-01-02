import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://v0rix9.in';
const ROOT = process.cwd();

function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

const slugify = (s = '') =>
  String(s)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const xmlEscape = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

async function fetchJson(url, key) {
  const res = await fetch(url, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function run() {
  loadDotEnv();

  const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
  const supabaseKey =
    process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  const today = new Date().toISOString().slice(0, 10);

  const entries = [
    { loc: `${SITE_URL}/`, priority: '1.0', changefreq: 'daily', lastmod: today },
    { loc: `${SITE_URL}/explore`, priority: '0.9', changefreq: 'daily', lastmod: today },
    { loc: `${SITE_URL}/free`, priority: '0.9', changefreq: 'daily', lastmod: today },
    { loc: `${SITE_URL}/category/all`, priority: '0.8', changefreq: 'daily', lastmod: today },
    { loc: `${SITE_URL}/about.html`, priority: '0.8', changefreq: 'monthly', lastmod: today },
    { loc: `${SITE_URL}/contact.html`, priority: '0.5', changefreq: 'monthly', lastmod: today },
    { loc: `${SITE_URL}/privacy-policy.html`, priority: '0.4', changefreq: 'yearly', lastmod: today },
    { loc: `${SITE_URL}/terms.html`, priority: '0.4', changefreq: 'yearly', lastmod: today },
    { loc: `${SITE_URL}/refund-cancellation.html`, priority: '0.4', changefreq: 'yearly', lastmod: today },
    { loc: `${SITE_URL}/guides.html`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${SITE_URL}/guides/viral-hindi-reels-hooks.html`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${SITE_URL}/guides/ai-prompts-for-reels.html`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${SITE_URL}/guides/grow-new-instagram-account-india.html`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${SITE_URL}/guides/free-vs-paid-digital-products.html`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${SITE_URL}/guides/mobile-video-editing-basics.html`, priority: '0.7', changefreq: 'monthly', lastmod: today },
  ];

  // Auto-add every guide page in public/guides so new guides reach the sitemap.
  try {
    const guidesDir = path.join(ROOT, 'public', 'guides');
    for (const file of fs.readdirSync(guidesDir).sort()) {
      if (!file.endsWith('.html')) continue;
      const loc = `${SITE_URL}/guides/${file}`;
      if (!entries.some((e) => e.loc === loc)) {
        entries.push({ loc, priority: '0.7', changefreq: 'monthly', lastmod: today });
      }
    }
  } catch (err) {
    console.warn('Sitemap guides scan skipped:', err.message);
  }

  if (supabaseUrl && supabaseKey) {
    try {
      const [categories, products] = await Promise.all([
        fetchJson(
          `${supabaseUrl}/rest/v1/categories?select=id,name,slug&is_active=eq.true`,
          supabaseKey
        ),
        fetchJson(
          `${supabaseUrl}/rest/v1/products?select=id,name,slug,created_at,category_id&status=eq.published`,
          supabaseKey
        ),
      ]);

      // Skip empty categories: they are hidden in the public UI, so they
      // should not be advertised to search engines either.
      const usedCategoryIds = new Set((products || []).map((p) => p.category_id));
      for (const c of (categories || []).filter((c) => usedCategoryIds.has(c.id))) {
        entries.push({
          loc: `${SITE_URL}/category/${encodeURIComponent(`${slugify(c.slug || c.name)}-${c.id}`)}`,
          priority: '0.8',
          changefreq: 'weekly',
          lastmod: today,
        });
      }

      for (const p of products || []) {
        entries.push({
          loc: `${SITE_URL}/product/${encodeURIComponent(`${slugify(p.slug || p.name)}-${p.id}`)}`,
          priority: '0.85',
          changefreq: 'weekly',
          lastmod: p.created_at ? String(p.created_at).slice(0, 10) : today,
        });
      }
    } catch (err) {
      console.warn('Sitemap dynamic fetch skipped:', err.message);
    }
  } else {
    console.warn('Sitemap: Supabase env not set; writing static routes only.');
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (e) =>
        `  <url><loc>${xmlEscape(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`
    ),
    '</urlset>',
    '',
  ].join('\n');

  fs.writeFileSync(path.join(ROOT, 'public', 'sitemap.xml'), xml, 'utf8');
  console.log(`Generated public/sitemap.xml with ${entries.length} URLs.`);
}

run();