// Post-build: write a static HTML shell per published product with correct
// title/description/Open Graph/Product schema, so search engines and social
// shares see product-specific meta instead of the generic homepage meta.
//
// Safety: the shell is byte-identical to dist/index.html except for <head>
// meta. The same hashed JS/CSS assets load, React routing is unchanged, and
// payment/checkout code is untouched. Cloudflare Workers static assets serve
// dist/product/<slug>/index.html for that exact path and keep the SPA
// fallback for everything else (including products added after this build).
// If Supabase env vars are absent (local builds), this step skips cleanly.
import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://v0rix9.in';
const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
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

const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const cleanText = (s = '', max = 300) =>
  String(s)
    .replace(/\[FREE_LINK\]:\s*\S+/gi, '')
    .replace(/[#*_>`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

async function run() {
  loadDotEnv();
  const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
  const supabaseKey =
    process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  const shellPath = path.join(DIST, 'index.html');
  if (!supabaseUrl || !supabaseKey) {
    console.warn('Prerender product meta: Supabase env not set; skipping (SPA fallback still works).');
    return;
  }
  if (!fs.existsSync(shellPath)) {
    console.warn('Prerender product meta: dist/index.html missing; skipping.');
    return;
  }
  const shell = fs.readFileSync(shellPath, 'utf8');

  let products;
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/products?select=id,name,slug,price,image_url,short_description,description,status&status=eq.published`,
      { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    products = await res.json();
  } catch (err) {
    console.warn('Prerender product meta fetch skipped:', err.message);
    return;
  }

  let written = 0;
  for (const p of products || []) {
    const slug = `${slugify(p.slug || p.name)}-${p.id}`;
    const url = `${SITE_URL}/product/${encodeURIComponent(slug)}`;
    const price = Number(p.price || 0);
    const title = `${cleanText(p.name, 90)} — V0RIX9`;
    const description =
      cleanText(p.short_description || p.description, 180) ||
      `${cleanText(p.name, 80)} digital product on V0RIX9, founded by Sahil Verma.`;
    const image = p.image_url || `${SITE_URL}/v0rix9-logo1.png`;
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: cleanText(p.name, 120),
      description,
      image,
      url,
      brand: { '@type': 'Brand', name: 'V0RIX9' },
      offers: {
        '@type': 'Offer',
        url,
        priceCurrency: 'INR',
        price: String(price),
        availability: 'https://schema.org/InStock',
      },
    };

    let html = shell
      .replace(/<title>.*?<\/title>/s, `<title>${esc(title)}</title>`)
      .replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
        `<meta name="description" content="${esc(description)}" />`
      )
      .replace(
        /<link rel="canonical" href="[^"]*" \/>/,
        `<link rel="canonical" href="${esc(url)}" />`
      )
      .replace(
        /<meta property="og:title" content="[^"]*" \/>/,
        `<meta property="og:title" content="${esc(title)}" />`
      )
      .replace(
        /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
        `<meta property="og:description" content="${esc(description)}" />`
      )
      .replace(
        /<meta property="og:type" content="[^"]*" \/>/,
        '<meta property="og:type" content="product" />'
      )
      .replace(
        /<meta property="og:url" content="[^"]*" \/>/,
        `<meta property="og:url" content="${esc(url)}" />`
      )
      .replace(
        /<meta property="og:image" content="[^"]*" \/>/,
        `<meta property="og:image" content="${esc(image)}" />`
      )
      .replace(
        /<meta name="twitter:title" content="[^"]*" \/>/,
        `<meta name="twitter:title" content="${esc(title)}" />`
      )
      .replace(
        /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
        `<meta name="twitter:description" content="${esc(description)}" />`
      )
      .replace(
        /<meta name="twitter:image" content="[^"]*" \/>/,
        `<meta name="twitter:image" content="${esc(image)}" />`
      )
      .replace(
        '</head>',
        `<script type="application/ld+json">${JSON.stringify(schema)}</script>\n  </head>`
      );

    const dir = path.join(DIST, 'product', slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    written += 1;
  }
  console.log(`Prerendered product meta shells: ${written}`);
}

run();
