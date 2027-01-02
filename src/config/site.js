// src/config/site.js
export const SITE = {
  brand: 'V0RIX9',
  tagline: 'Digital, Elevated',
  description:
    'V0RIX9 is an independent Indian digital marketplace and technology creator brand founded by Sahil Verma, offering digital products, creator resources, AI content tools, educational materials, and technology-focused content.',
  founder: 'Sahil Verma',
  url: 'https://v0rix9.in',
  logo: '/v0rix9-logo1.png',
  logoNight: '/v0rix9-logo1.png',
  logoDay: '/v0rix9-logo.png',
  logoDayFallback: '/v0rix9-icon.svg', // must exist in public/ (previous .jpg fallback 404'd)
  email: 'v0rix9.store@gmail.com',
  whatsappNumber: '+91 86070 05647',
  whatsappUrl: 'https://wa.me/918607005647',
  instagramHandle: '@ig_vermaa',
  instagramUrl: 'https://www.instagram.com/ig_vermaa/',
  telegramUrl: 'https://t.me/v0rix9',
  youtubeUrl: 'https://www.youtube.com/channel/UCNv-9pSGjqntGZiyvWWNH3g',
  apkDownloadUrl: 'https://drive.google.com/uc?export=download&id=1adIfWfVPGhCiR8Fq6bRiNSB6yEuTU2jW',
  paymentWorkerBase: 'https://v0rix9-payments.v0rix9-store.workers.dev',
  copyrightYear: new Date().getFullYear(),
};

// Display-only spelling cleanup for labels stored in the database.
// URLs, slugs and stored data are never changed by this helper.
export const cleanDisplayLabel = (value = '') =>
  String(value)
    .replace(/\bUSEFULL\b/gi, 'USEFUL')
    .replace(/\bSTUDY\s+METRIAL\b/gi, 'STUDY MATERIAL')
    .replace(/\bMETRIAL\b/gi, 'MATERIAL')
    .replace(/\s+/g, ' ')
    .trim();

export const formatINR = (amount) => {
  const num = Number(amount || 0);
  if (num <= 0) return 'FREE';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
};

export const slugify = (value = '') =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const productPath = (p) =>
  `/product/${encodeURIComponent(`${slugify(p.slug || p.name)}-${p.id}`)}`;

export const categoryPath = (c) =>
  `/category/${encodeURIComponent(`${slugify(c.slug || c.name)}-${c.id}`)}`;

export const isSafeUrl = (url = '') => {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

// 60fps Apple-grade eased horizontal scroller (zero abrupt snap/jerk on < > clicks)
export function smoothScrollContainer(el, deltaX, duration = 560) {
  if (!el) return;
  if (el.__v9ScrollRaf) cancelAnimationFrame(el.__v9ScrollRaf);

  const start = el.scrollLeft;
  const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
  const target = Math.max(0, Math.min(maxScroll, start + deltaX));
  const change = target - start;
  if (Math.abs(change) < 1) return;

  const prevSnap = el.style.scrollSnapType;
  el.style.scrollSnapType = 'none';
  const startTime = performance.now();

  const tick = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 4); // Smooth easeOutQuart deceleration
    el.scrollLeft = start + change * eased;

    if (t < 1) {
      el.__v9ScrollRaf = requestAnimationFrame(tick);
    } else {
      el.scrollLeft = target;
      el.style.scrollSnapType = prevSnap || '';
      el.__v9ScrollRaf = null;
    }
  };

  el.__v9ScrollRaf = requestAnimationFrame(tick);
}

const FREE_LINK_REGEX = /\n?\[FREE_LINK\]:\s*(https?:\/\/\S+)/i;

export const getFreeDownloadUrl = (product) => {
  if (!product) return '';
  if (product.free_download_url && isSafeUrl(product.free_download_url)) {
    return product.free_download_url.trim();
  }
  const match = String(product.description || '').match(FREE_LINK_REGEX);
  return match && isSafeUrl(match[1]) ? match[1].trim() : '';
};

export const getCleanDescription = (text = '') =>
  String(text || '').replace(FREE_LINK_REGEX, '').trim();

export const attachFreeLink = (description = '', freeUrl = '') => {
  const clean = getCleanDescription(description);
  const link = freeUrl.trim();
  if (!link) return clean;
  return clean ? `${clean}\n\n[FREE_LINK]: ${link}` : `[FREE_LINK]: ${link}`;
};