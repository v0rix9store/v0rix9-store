// src/services/aiAdmin.js — Built-in V0RIX9 AI Operations Engine (+ Optional Live AI Endpoint)
import { getCleanDescription, getFreeDownloadUrl, slugify } from '../config/site';

const AI_SETTINGS_KEY = 'v0rix9-admin-ai-settings';
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const TYPO_MAP = {
  resourses: 'Resources',
  resourse: 'Resource',
  usefull: 'Useful',
  heath: 'Health',
  bundel: 'Bundle',
  bundels: 'Bundles',
  coursee: 'Course',
  softwares: 'Software',
  ebooks: 'eBooks',
  ebook: 'eBook',
  apk: 'APK',
  apks: 'APKs',
  pdf: 'PDF',
  pdfs: 'PDFs',
  ai: 'AI',
  pc: 'PC',
  ui: 'UI',
  ux: 'UX',
  vhs: 'VHS',
  hd: 'HD',
  tb: 'TB',
  gb: 'GB',
  ig: 'Instagram',
};

export function getAISettings() {
  try {
    return JSON.parse(localStorage.getItem(AI_SETTINGS_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveAISettings(next) {
  try {
    localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(next || {}));
  } catch {
    // ignore
  }
}

function cleanErrorText(value = '') {
  return String(value || '')
    .replace(/AIza[0-9A-Za-z_-]+/g, '[hidden key]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500);
}

async function readApiError(res, provider) {
  let detail = '';
  let status = '';

  try {
    const body = await res.text();
    if (body) {
      try {
        const json = JSON.parse(body);
        detail = json?.error?.message || json?.message || '';
        status = json?.error?.status || json?.status || '';
      } catch {
        detail = body;
      }
    }
  } catch {
    // Keep the HTTP status below even if the body cannot be read.
  }

  const cleanDetail = cleanErrorText(detail) || res.statusText || 'Request failed';
  const cleanStatus = cleanErrorText(status);
  return `${provider} API error ${res.status}${cleanStatus ? ` ${cleanStatus}` : ''}: ${cleanDetail}`;
}

function networkError(provider, err) {
  const detail = cleanErrorText(err?.message || err) || 'Network request failed';
  return `${provider} API network error: ${detail}`;
}

export async function testGeminiConnection(settingsOverride) {
  const settings = settingsOverride || getAISettings();
  const geminiKey = String(settings?.geminiKey || '').trim();

  if (!geminiKey) {
    return {
      ok: false,
      message: 'Gemini API key is missing. Paste the key above, then test again.',
    };
  }

  if (geminiKey.length <= 15) {
    return {
      ok: false,
      message: 'Gemini API key looks incomplete. Paste the full key, then test again.',
    };
  }

  try {
    const res = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Header, not a ?key= query param, so the key stays out of URLs/logs.
        'x-goog-api-key': geminiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Reply with exactly: OK' }] }],
        generationConfig: { maxOutputTokens: 16, temperature: 0 },
      }),
    });

    if (!res.ok) {
      return { ok: false, message: await readApiError(res, 'Gemini') };
    }

    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!reply.trim()) {
      const finishReason = data?.candidates?.[0]?.finishReason;
      return {
        ok: false,
        message: `Gemini API responded but returned no text${finishReason ? ` (${cleanErrorText(finishReason)})` : ''}.`,
      };
    }

    return { ok: true, message: `Gemini API working (${GEMINI_MODEL}).` };
  } catch (err) {
    return { ok: false, message: networkError('Gemini', err) };
  }
}

export function normalizeProductTitle(raw = '') {
  const spaced = String(raw)
    .replace(/[_|]+/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!spaced) return '';

  const smallWords = new Set(['a', 'an', 'and', 'for', 'in', 'of', 'on', 'the', 'to', 'with']);
  return spaced
    .split(' ')
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (TYPO_MAP[lower]) return TYPO_MAP[lower];
      if (index > 0 && smallWords.has(lower)) return lower;
      if (/^\d+(tb|gb|mb|k)\+?$/i.test(word)) return word.toUpperCase();
      if (/^[A-Z0-9+&-]{2,}$/.test(word) && word.length <= 5) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function cleanShortCopy(raw = '') {
  return String(raw || '')
    .replace(/^short\s*description\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchBestCategory(text, categories = []) {
  const q = text.toLowerCase();
  if (!categories.length) return '';

  for (const cat of categories) {
    const name = String(cat.name || '').toLowerCase();
    const tokens = name.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
    if (tokens.some((tok) => q.includes(tok))) return cat.id;
  }

  const hints = [
    { keys: ['reel', 'reels', 'instagram', 'viral', 'shorts', 'video'], cat: ['reel', 'instagram', 'bundle'] },
    { keys: ['book', 'ebook', 'pdf', 'notes', 'guide'], cat: ['book', 'pdf'] },
    { keys: ['windows', 'pc', 'software', 'tool', 'utility'], cat: ['windows', 'software', 'pc'] },
    { keys: ['course', 'tutorial', 'masterclass', 'learn'], cat: ['course'] },
    { keys: ['android', 'apk', 'mod', 'hack', 'mobile'], cat: ['android', 'apk', 'hack'] },
    { keys: ['trick', 'prompt', 'template', 'pack', 'mega'], cat: ['trick', 'useful'] },
  ];

  for (const rule of hints) {
    if (rule.keys.some((k) => q.includes(k))) {
      const found = categories.find((c) =>
        rule.cat.some((ck) => String(c.name || '').toLowerCase().includes(ck))
      );
      if (found) return found.id;
    }
  }

  return '';
}

function suggestPriceINR(text, isFree) {
  if (isFree) return '0';
  const q = text.toLowerCase();
  if (/500\s*tb|100\s*tb|mega|ultimate|all in one/i.test(q)) return '149';
  if (/course|masterclass|pro software|windows/i.test(q)) return '99';
  if (/4000|2000|1000|bundle|pack/i.test(q)) return '49';
  if (/500\+|ebook|pdf|template/i.test(q)) return '29';
  return '49';
}

function detectAssetType(text) {
  const q = text.toLowerCase();
  if (/reel|video|vhs|bundle|pack/i.test(q)) return 'Creator Bundle';
  if (/course|masterclass|learn/i.test(q)) return 'Course';
  if (/ebook|book|pdf|guide/i.test(q)) return 'eBook / PDF';
  if (/apk|android/i.test(q)) return 'Android Tool';
  if (/windows|software|pc/i.test(q)) return 'PC Software';
  return 'Digital Asset';
}

function buildSmartDraft(promptText, categories, isFree) {
  const cleanTitle = normalizeProductTitle(promptText) || 'Curated Digital Bundle';
  const productType = detectAssetType(cleanTitle);
  const categoryId = matchBestCategory(cleanTitle, categories);
  const suggestedPrice = suggestPriceINR(cleanTitle, isFree);

  const shortDescription = isFree
    ? `Free verified ${productType.toLowerCase()} — download instantly on mobile or PC with zero checkout.`
    : `Curated ${productType.toLowerCase()} built to save hours of work — instant download unlock after checkout.`;

  const description = [
    `${cleanTitle} is carefully organized for creators, students, and builders who want fast, reliable digital assets without hunting across broken links.`,
    '',
    'What you get:',
    '• Cleanly structured files ready to use on Mobile, Tablet & PC',
    isFree
      ? '• 100% Free instant direct access — no payment required'
      : '• Instant verified download link unlocked right after Cashfree payment',
    '• Direct human support on WhatsApp & Email if you ever need help',
  ].join('\n');

  return {
    name: cleanTitle,
    short_description: shortDescription,
    description,
    category_id: categoryId,
    product_type: productType,
    price: suggestedPrice,
    source: 'Built-in V0RIX9 AI',
  };
}

export async function generateProductWithAI({
  rawInput,
  categories = [],
  isFree = false,
  settings: settingsOverride,
}) {
  const promptText = String(rawInput || '').trim();
  if (!promptText) {
    throw new Error('Enter a product name, filename, or short idea first.');
  }

  const fallback = buildSmartDraft(promptText, categories, isFree);
  const settings = settingsOverride || getAISettings();
  const aiErrors = [];

  if (settings.workerUrl && /^https:\/\//.test(settings.workerUrl.trim())) {
    try {
      const res = await fetch(settings.workerUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: 'generate_product',
          input: promptText,
          isFree,
          categories: categories.map((c) => ({ id: c.id, name: c.name })),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        return { ...fallback, ...json, source: 'Live AI Worker' };
      }
      aiErrors.push(await readApiError(res, 'Live AI Worker'));
    } catch (err) {
      aiErrors.push(networkError('Live AI Worker', err));
    }
  }

  const geminiKey = String(settings.geminiKey || '').trim();
  if (geminiKey && geminiKey.length <= 15) {
    aiErrors.push('Gemini API key looks incomplete. Paste the full key, then test again.');
  } else if (geminiKey) {
    try {
      const catNames = categories.map((c) => `${c.name} (id: ${c.id})`).join(', ');
      const sysPrompt = `You are the V0RIX9 digital store product copywriter. Given raw input "${promptText}" (isFree: ${isFree}), return ONLY valid JSON with keys: name (clean crisp title without underscores or typos), short_description (max 110 chars, punchy, no prefix like "Short Description:"), description (3-5 crisp lines with bullet points), product_type (2 words max), category_id (best matching id from [${catNames}] or ""), price (string number in INR, "0" if isFree).`;

      const res = await fetch(GEMINI_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Header, not a ?key= query param, so the key stays out of URLs/logs.
          'x-goog-api-key': geminiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: sysPrompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });

      if (!res.ok) {
        aiErrors.push(await readApiError(res, 'Gemini'));
      } else {
        const data = await res.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!reply.trim()) {
          const finishReason = data?.candidates?.[0]?.finishReason;
          aiErrors.push(
            `Gemini API responded but returned no text${finishReason ? ` (${cleanErrorText(finishReason)})` : ''}.`
          );
        } else {
          const jsonText = reply
            .trim()
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/, '');
          const parsed = JSON.parse(jsonText);
          return {
            ...fallback,
            name: parsed.name || fallback.name,
            short_description: cleanShortCopy(parsed.short_description || fallback.short_description),
            description: parsed.description || fallback.description,
            product_type: parsed.product_type || fallback.product_type,
            category_id: parsed.category_id || fallback.category_id,
            price: isFree ? '0' : String(parsed.price || fallback.price),
            source: 'Gemini Live AI',
          };
        }
      }
    } catch (err) {
      if (err instanceof SyntaxError) {
        aiErrors.push('Gemini API responded, but its product JSON could not be read.');
      } else {
        aiErrors.push(networkError('Gemini', err));
      }
    }
  }

  return {
    ...fallback,
    ai_error: aiErrors.length ? aiErrors.join(' | ') : undefined,
  };
}

export function runStoreAudit({ products = [], categories = [], orders = [], reviews = [], feedback = [] }) {
  const issues = [];
  const usedSlugs = new Set(products.map((item) => String(item.slug || '').toLowerCase()));

  products.forEach((p) => {
    const cleanName = normalizeProductTitle(p.name || '');
    if (cleanName && cleanName !== p.name) {
      let nextSlug = slugify(cleanName) || 'item';
      if (nextSlug !== String(p.slug || '').toLowerCase() && usedSlugs.has(nextSlug)) {
        nextSlug = `${nextSlug}-${String(p.id).slice(0, 6)}`;
      }
      usedSlugs.add(nextSlug);

      issues.push({
        id: `title-${p.id}`,
        severity: 'high',
        type: 'fix_title',
        productId: p.id,
        title: `Messy Title: "${p.name}"`,
        detail: `Suggested clean title: "${cleanName}"`,
        fixPayload: { name: cleanName, slug: nextSlug },
      });
    }

    const rawShort = String(p.short_description || '');
    if (/^short\s*description\s*:/i.test(rawShort)) {
      const fixedShort = cleanShortCopy(rawShort);
      issues.push({
        id: `short-${p.id}`,
        severity: 'medium',
        type: 'fix_short',
        productId: p.id,
        title: `Prefix Clutter in "${cleanName || p.name}"`,
        detail: 'Remove "Short Description:" prefix so cards look clean.',
        fixPayload: { short_description: fixedShort },
      });
    }

    if (!p.image_url) {
      issues.push({
        id: `img-${p.id}`,
        severity: 'high',
        type: 'edit_product',
        product: p,
        title: `Missing Thumbnail: "${cleanName || p.name}"`,
        detail: 'Upload a square 1:1 cover image so Apple gallery cards look sharp.',
      });
    }

    const isFree = Number(p.price || 0) <= 0;
    if (isFree && !getFreeDownloadUrl(p)) {
      issues.push({
        id: `freelink-${p.id}`,
        severity: 'high',
        type: 'edit_product',
        product: p,
        title: `Missing Free Download URL: "${cleanName || p.name}"`,
        detail: 'Add any valid https:// download link so users get instant access.',
      });
    }

    if (!getCleanDescription(p.description || '')) {
      issues.push({
        id: `desc-${p.id}`,
        severity: 'low',
        type: 'edit_product',
        product: p,
        title: `Empty Description: "${cleanName || p.name}"`,
        detail: 'Open Edit & click AI Magic Fill to write a clear description.',
      });
    }
  });

  const freeCount = products.filter((p) => Number(p.price || 0) <= 0).length;
  if (freeCount === 0) {
    issues.push({
      id: 'no-free-drops',
      severity: 'medium',
      type: 'new_free',
      title: 'Free Vault is Currently Empty',
      detail: 'Add 1–2 high-value ₹0 free drops to boost repeat visits and organic SEO traffic.',
    });
  }

  const pendingOrders = orders.filter((o) => o.status === 'pending').length;
  if (pendingOrders > 0) {
    issues.push({
      id: 'pending-orders',
      severity: 'high',
      type: 'go_tab',
      tab: 'orders',
      title: `${pendingOrders} Pending Order${pendingOrders > 1 ? 's' : ''} Waiting`,
      detail: 'Verify payment status or follow up via WhatsApp.',
    });
  }

  const pendingReviews = reviews.filter((r) => r.status === 'pending').length;
  if (pendingReviews > 0) {
    issues.push({
      id: 'pending-reviews',
      severity: 'medium',
      type: 'go_tab',
      tab: 'reviews',
      title: `${pendingReviews} Review${pendingReviews > 1 ? 's' : ''} Awaiting Approval`,
      detail: 'Approve verified reviews to display social proof on product pages.',
    });
  }

  const newFeedback = feedback.filter((f) => f.status === 'new').length;
  if (newFeedback > 0) {
    issues.push({
      id: 'new-feedback',
      severity: 'low',
      type: 'go_tab',
      tab: 'feedback',
      title: `${newFeedback} Unread User Request${newFeedback > 1 ? 's' : ''}`,
      detail: 'Check what products or bundles visitors are requesting.',
    });
  }

  const emptyCats = categories.filter((c) => !products.some((p) => p.category_id === c.id));
  if (emptyCats.length > 0) {
    issues.push({
      id: 'empty-cats',
      severity: 'info',
      type: 'go_tab',
      tab: 'categories',
      title: `${emptyCats.length} Empty Categor${emptyCats.length > 1 ? 'ies' : 'y'}`,
      detail: `Hidden from the public store until filled: ${emptyCats.map((c) => c.name).join(', ')}. Add a product or rename/delete the category.`,
    });
  }

  const score = Math.max(
    40,
    100 -
      issues.reduce(
        (acc, item) => acc + (item.severity === 'high' ? 12 : item.severity === 'medium' ? 6 : item.severity === 'low' ? 3 : 0),
        0
      )
  );

  return { score, issues };
}

export function buildOrderReply(order) {
  const name = order.customer_name || 'there';
  const item = normalizeProductTitle(order.product_name_snapshot || 'your digital product');
  const ref = order.order_number || order.id;

  if (order.status === 'paid' || order.status === 'delivered') {
    return `Hi ${name}, thank you for ordering ${item} from V0RIX9 (Order ${ref})! Let us know if you need any help accessing your download link.`;
  }
  return `Hi ${name}, regarding your V0RIX9 order ${ref} for ${item} — please let us know if you faced any issue completing checkout and we will help you right away.`;
}

export function buildFeedbackReply(item) {
  const name = item.customer_name || 'there';
  return `Hi ${name}, thanks for reaching out to V0RIX9! We received your request ("${String(
    item.message || ''
  ).slice(0, 70)}") and our team is reviewing it now.`;
}