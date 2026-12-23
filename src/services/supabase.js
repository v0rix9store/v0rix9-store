// src/services/supabase.js
import { createClient } from '@supabase/supabase-js';
import { attachFreeLink, slugify } from '../config/site';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null;

function requireDb() {
  if (!supabase) {
    throw new Error('Supabase .env file root folder mein add karein.');
  }
  return supabase;
}

function isValidHttpUrl(raw = '') {
  try {
    const u = new URL(String(raw).trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

async function ensureUniqueSlug(db, table, rawName, excludeId = null) {
  const base = slugify(rawName) || 'item';
  let query = db.from(table).select('id,slug').ilike('slug', `${base}%`);
  const { data } = await query;

  const taken = new Set(
    (data || [])
      .filter((row) => !excludeId || row.id !== excludeId)
      .map((row) => String(row.slug || '').toLowerCase())
  );

  if (!taken.has(base.toLowerCase())) return base;

  for (let i = 2; i <= 50; i++) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }

  return `${base}-${Date.now().toString(36).slice(-5)}`;
}

export async function fetchStorefrontData() {
  const db = requireDb();
  const [productsRes, categoriesRes, reviewsRes] = await Promise.all([
    db.from('products').select('*').eq('status', 'published').order('created_at', { ascending: false }),
    db.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    db.from('reviews').select('*').eq('status', 'approved').order('created_at', { ascending: false }),
  ]);

  if (productsRes.error) throw productsRes.error;
  if (categoriesRes.error) throw categoriesRes.error;

  return {
    products: productsRes.data || [],
    categories: categoriesRes.data || [],
    reviews: reviewsRes.data || [],
  };
}

export async function trackProductView(productId) {
  if (!supabase || !productId) return;
  const key = 'v0rix9-viewed-session-v1';
  try {
    const seen = JSON.parse(sessionStorage.getItem(key) || '[]');
    if (seen.includes(productId)) return;
    sessionStorage.setItem(key, JSON.stringify([...seen, productId].slice(-250)));
  } catch {
    // ignore
  }
  await supabase.from('product_views').insert({ product_id: productId });
}

export async function submitProductReview({ productId, customer_name, rating, title, review_text }) {
  const db = requireDb();
  const { error } = await db.from('reviews').insert({
    product_id: productId,
    customer_name: customer_name.trim(),
    rating: Number(rating),
    title: title.trim(),
    review_text: review_text.trim(),
    status: 'pending',
  });
  if (error) throw error;
}

export async function submitFeedbackRequest(payload) {
  const db = requireDb();
  const { error } = await db.from('feedback_requests').insert({
    feedback_type: payload.feedback_type,
    message: payload.message.trim(),
    customer_name: payload.customer_name.trim(),
    phone: payload.phone.trim(),
    email: payload.email.trim().toLowerCase() || null,
    status: 'new',
  });
  if (error) throw error;
}

export async function subscribeNewsletter(email) {
  const db = requireDb();
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const { error } = await db.from('feedback_requests').insert({
    feedback_type: 'other',
    customer_name: 'Newsletter Subscriber',
    phone: '0000000000',
    email: cleanEmail,
    message: `[NEWSLETTER] Subscribed with email: ${cleanEmail}`,
    status: 'new',
  });
  if (error) throw error;
}

export async function fetchAdminDashboardData() {
  const db = requireDb();
  const [orders, reviews, views, products, categories, feedback] = await Promise.all([
    db.from('orders').select('*').order('created_at', { ascending: false }),
    db.from('reviews').select('*,products(name)').order('created_at', { ascending: false }),
    db.from('product_views').select('product_id,viewed_at'),
    db.from('products').select('*').order('created_at', { ascending: false }),
    db.from('categories').select('*').order('sort_order', { ascending: true }),
    db.from('feedback_requests').select('*').order('created_at', { ascending: false }),
  ]);

  const failed = [orders, reviews, views, products, categories, feedback].find((r) => r.error);
  if (failed?.error) throw failed.error;

  return {
    orders: orders.data || [],
    reviews: reviews.data || [],
    views: views.data || [],
    products: products.data || [],
    categories: categories.data || [],
    feedback: feedback.data || [],
  };
}

export async function uploadImageToBucket(file, folder = '') {
  const db = requireDb();
  // No SVG: it can carry script and become stored XSS when served inline.
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new Error('Choose a valid image file (PNG, JPG, or WEBP).');
  }
  if (file.size > 5 * 1024 * 1024) throw new Error('Image must be 5 MB or smaller.');

  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${folder ? `${folder}/` : ''}${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await db.storage
    .from('product-images')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;

  return db.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

export async function getPrivateDownloadUrl(productId) {
  const db = requireDb();
  const { data } = await db
    .from('product_downloads')
    .select('drive_url')
    .eq('product_id', productId)
    .maybeSingle();
  return data?.drive_url || '';
}

export async function saveAdminProduct({ form, imageFile, editingId }) {
  const db = requireDb();

  const cleanName = String(form.name || '').trim();
  if (!cleanName) throw new Error('Product title is required.');

  const price = Math.max(0, Number(form.price || 0));
  if (!Number.isFinite(price)) throw new Error('Enter a valid price.');

  const freeLink = String(form.free_download_url || '').trim();
  const paidLink = String(form.download_url || '').trim();

  // Validate links BEFORE writing to database so partial/orphan products never happen
  if (price === 0 && freeLink && !isValidHttpUrl(freeLink)) {
    throw new Error('Free download link must start with https:// or http://');
  }
  if (price > 0 && paidLink && !isValidHttpUrl(paidLink)) {
    throw new Error('Download link must start with https:// or http://');
  }

  let imageUrl = form.image_url || '';
  if (imageFile) {
    imageUrl = await uploadImageToBucket(imageFile);
  }

  const uniqueSlug = await ensureUniqueSlug(db, 'products', cleanName, editingId);
  const finalDescription =
    price === 0 ? attachFreeLink(form.description, freeLink) : attachFreeLink(form.description, '');

  const payload = {
    name: cleanName,
    slug: uniqueSlug,
    category_id: form.category_id || null,
    short_description: String(form.short_description || '').trim(),
    description: finalDescription,
    price,
    image_url: imageUrl,
    status: form.status || 'published',
    product_type: String(form.product_type || 'Digital Asset').trim() || 'Digital Asset',
    is_featured: Boolean(form.is_featured),
  };

  const query = editingId
    ? db.from('products').update(payload).eq('id', editingId).select('id').single()
    : db.from('products').insert(payload).select('id').single();

  const { data: saved, error } = await query;
  if (error) throw error;

  const productId = editingId || saved?.id;

  if (price > 0 && paidLink) {
    const { error: linkErr } = await db
      .from('product_downloads')
      .upsert(
        { product_id: productId, drive_url: paidLink, updated_at: new Date().toISOString() },
        { onConflict: 'product_id' }
      );
    if (linkErr) throw linkErr;
  } else if (editingId && (!paidLink || price === 0)) {
    await db.from('product_downloads').delete().eq('product_id', productId);
  }
}

export async function saveAdminCategory({ form, imageFile, editingId }) {
  const db = requireDb();
  const cleanName = String(form.name || '').trim();
  if (!cleanName) throw new Error('Category name is required.');

  let imageUrl = form.image_url || '';
  if (imageFile) {
    imageUrl = await uploadImageToBucket(imageFile, 'categories');
  }

  const uniqueSlug = await ensureUniqueSlug(db, 'categories', cleanName, editingId);
  const payload = {
    name: cleanName,
    slug: uniqueSlug,
    image_url: imageUrl,
  };

  const query = editingId
    ? db.from('categories').update(payload).eq('id', editingId)
    : db.from('categories').insert(payload);

  const { error } = await query;
  if (error) throw error;
}