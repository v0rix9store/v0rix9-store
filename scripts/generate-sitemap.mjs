import { readFile, writeFile } from 'node:fs/promises';

const site = 'https://v0rix9.in';
const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://rqegcjpieadpopuqvrcu.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Ft48bqc015Hv59DgV7ssEA_QMQahu5a';

const xmlEscape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
const slugify = value => String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const staticUrls = [
  ['/', 'weekly', '1.0'],
  ['/about.html', 'monthly', '0.6'],
  ['/contact.html', 'monthly', '0.6'],
  ['/privacy-policy.html', 'yearly', '0.3'],
  ['/terms.html', 'yearly', '0.3'],
  ['/refund-cancellation.html', 'yearly', '0.3']
];

async function getRows(table, query) {
  const url = new URL('/rest/v1/' + table, supabaseUrl);
  url.search = query;
  const response = await fetch(url, { headers: { apikey: supabaseKey, Authorization: 'Bearer ' + supabaseKey } });
  if (!response.ok) throw new Error(table + ' query failed: HTTP ' + response.status);
  return response.json();
}

try {
  const [products, categories] = await Promise.all([
    getRows('products', 'select=id,name,slug&status=eq.published&order=created_at.desc'),
    getRows('categories', 'select=id,name,slug&is_active=eq.true&order=sort_order.asc')
  ]);

  const urls = [...staticUrls];
  for (const product of products) {
    if (!product?.id || !(product.slug || product.name)) continue;
    const path = '/product/' + encodeURIComponent(slugify(product.slug || product.name) + '-' + product.id);
    urls.push([path, 'weekly', '0.8']);
  }
  for (const category of categories) {
    if (!category?.id || !(category.slug || category.name)) continue;
    const path = '/category/' + encodeURIComponent(slugify(category.slug || category.name) + '-' + category.id);
    urls.push([path, 'weekly', '0.7']);
  }

  const body = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(([path, frequency, priority]) => '  <url><loc>' + xmlEscape(site + path) + '</loc><changefreq>' + frequency + '</changefreq><priority>' + priority + '</priority></url>').join('\n') +
    '\n</urlset>\n';
  await writeFile(new URL('../public/sitemap.xml', import.meta.url), body, 'utf8');
  console.log('Sitemap generated with ' + urls.length + ' URLs (' + products.length + ' published products, ' + categories.length + ' active categories).');
} catch (error) {
  console.warn('Dynamic sitemap was not refreshed; keeping the checked-in sitemap.xml.', error.message);
  try { await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8'); }
  catch { process.exitCode = 1; }
}
