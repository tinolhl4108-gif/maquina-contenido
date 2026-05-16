import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { APIFY_API_KEY, ANTHROPIC_API_KEY } from '$env/static/private';
import Anthropic from '@anthropic-ai/sdk';

// ── Types ──────────────────────────────────────────────────────────────────────
export type VideoResult = {
  titulo: string;
  url: string;
  red: 'Instagram' | 'TikTok';
  views: number;
  likes: number;
  comentarios: number;
  descripcion: string;
  thumbnail: string;
  engagement: number;
  keyword: string;
  shares?: number | null;
  saves?: number | null;
  followers?: number | null;
  durationSec?: number | null;
  isReel?: boolean;
  audio?: { name: string } | null;
  postedAt?: string | null;
  author?: { username: string } | null;
  viralityRatio?: number | null;
  idioma?: string;
};

type UnifiedPost = {
  red: 'TikTok' | 'Instagram';
  titulo: string;
  url: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  followers: number | null;
  durationSec: number | null;
  thumbnail: string;
  descripcion: string;
  postedAt: string;
  isReel: boolean;
  audio: { name: string } | null;
  author: { username: string } | null;
  keyword: string;
  idioma?: string;
  viralityRatio: number | null;
};

type SearchTerms = {
  tiktok_queries: string[];
  instagram_hashtags: string[];
  market: string;
  idioma: string;
};

// ── Cache en memoria con TTL de 30 min ────────────────────────────────────────
const CACHE_TTL_MS = 30 * 60 * 1000;
const runCache = new Map<string, { videos: VideoResult[]; ttCount: number; keywords: string[]; platform_status: Record<string, string>; cachedAt: number }>();

function icpHash(icp: Record<string, unknown>): string {
  return 'v4:' + JSON.stringify(icp).slice(0, 200);
}

// ── Step 1: Haiku traduce ICP → queries ───────────────────────────────────────
async function generateSearchTerms(icp: Record<string, unknown>): Promise<SearchTerms> {
  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  const dolores = (icp.dolores as string[] | undefined)?.join(' | ') ?? '';
  const motivaciones = (icp.motivaciones as string[] | undefined)?.join(' | ') ?? '';
  const keywords = (icp.keywords as string[] | undefined) ?? [];
  const tono = (icp.tono as string[] | undefined)?.join(', ') ?? '';
  const objeciones = (icp.objeciones as string[] | undefined)?.join(' | ') ?? '';

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 800,
    system: 'You are a JSON API. You ONLY output raw valid JSON. No markdown. No backticks. No explanations. Just the JSON object.',
    messages: [{
      role: 'user',
      content: `Generate Instagram hashtags and TikTok search queries for this exact buyer persona:

SEGMENT: ${String(icp.nombre ?? '')}
DESCRIPTION: ${String(icp.descripcion ?? '').slice(0, 300)}
LOCATION: ${String(icp.ubicacion ?? 'LATAM, USA')}
PROFILE: ${String(icp.industria ?? '')}
PAIN POINTS: ${dolores}
MOTIVATIONS: ${motivaciones}
NICHE KEYWORDS: ${keywords.join(', ')}
COMMUNICATION TONE: ${tono}
COMMON OBJECTIONS: ${objeciones}

Rules for instagram_hashtags — generate exactly 20:
- Tier 1 (6 tags): derived directly from the NICHE KEYWORDS above — convert to hashtag format (no spaces, no special chars)
- Tier 2 (8 tags): built from PAIN POINTS and MOTIVATIONS — what would this person search for? (e.g. rendimientosendolares, proteccionpatrimonial, inversionsegura, fondoprivado)
- Tier 3 (6 tags): broader audience tags that this buyer persona follows (e.g. inversionistalatam, familyoffice, wealthmanagement, finanzaslatam)
- NO generic lifestyle tags (#success #money #rich #motivation #entrepreneur)
- Mix Spanish and English based on the location and profile

Rules for tiktok_queries — generate exactly 3:
- Exact phrases this buyer persona would type in TikTok search
- Based on their pain points and motivations, NOT generic
- Include specific asset class, geography and outcome (e.g. "cómo invertir en real estate Miami desde México", "fondos privados rendimiento dólares LATAM")

Output this exact JSON with no other text:
{"tiktok_queries":["q1","q2","q3"],"instagram_hashtags":["h1","h2","h3","h4","h5","h6","h7","h8","h9","h10","h11","h12","h13","h14","h15","h16","h17","h18","h19","h20"],"market":"US","idioma":"es"}`,
    }, {
      role: 'assistant',
      content: '{"tiktok_queries":',
    }],
  });

  const raw = '{"tiktok_queries":' + (message.content[0].type === 'text' ? message.content[0].text : '');
  console.log('[researcher] Haiku raw:', raw);

  const cleaned = raw
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .replace(/[\r\n]+/g, ' ')
    .trim();

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error(`Haiku no devolvió JSON: ${raw.slice(0, 200)}`);
  const parsed = JSON.parse(cleaned.substring(start, end + 1));

  const tiktok_queries = ((parsed.tiktok_queries ?? []) as string[]).slice(0, 3);

  // Merge: hashtags generated by Haiku + ICP keywords converted directly to hashtags
  const icpHashtags = keywords
    .map((k: string) => k.toLowerCase().replace(/[^a-z0-9áéíóúüñ]/g, ''))
    .filter((h: string) => h.length > 3);
  const haikuHashtags = ((parsed.instagram_hashtags ?? []) as string[]).slice(0, 20);
  const allHashtags = [...new Set([...icpHashtags, ...haikuHashtags])].slice(0, 20);

  if (!tiktok_queries.length) throw new Error('Haiku devolvió tiktok_queries vacío');

  console.log('[researcher] ICP keywords → hashtags:', icpHashtags);
  console.log('[researcher] final hashtags:', allHashtags);

  return {
    tiktok_queries,
    instagram_hashtags: allHashtags,
    market: String(parsed.market ?? 'US'),
    idioma: String(parsed.idioma ?? 'es'),
  };
}

// ── Step 2: Apify sync endpoint (una sola llamada, sin polling) ────────────────
async function runApify(actorId: string, input: object): Promise<unknown[]> {
  const slug = actorId.replace('/', '~');
  // run-sync-get-dataset-items espera a que termine y devuelve los items directamente
  const res = await fetch(
    `https://api.apify.com/v2/acts/${slug}/run-sync-get-dataset-items?token=${APIFY_API_KEY}&format=json&clean=true`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(90_000), // 90s max por actor
    }
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Apify [${slug}] ${res.status}: ${txt.slice(0, 300)}`);
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

// ── Step 2b: Instagram scraper via RapidAPI ──────────────────────────────────
async function runInstagram(hashtags: string[]): Promise<unknown[]> {
  const IG_HOST = 'instagram-scraper-20251.p.rapidapi.com';
  const IG_KEY = 'd48666eb83msh2a8486fb14f5108p12c311jsna280e0d886b8';

  const fetchHashtag = async (hashtag: string): Promise<unknown[]> => {
    const clean = hashtag.replace(/^#/, '').trim();
    const response = await fetch(
      `https://${IG_HOST}/hashtagposts/?keyword=${encodeURIComponent(clean)}&section=top`,
      {
        method: 'GET',
        headers: { 'x-rapidapi-key': IG_KEY, 'x-rapidapi-host': IG_HOST },
        signal: AbortSignal.timeout(30_000),
      }
    );
    if (!response.ok) {
      console.error(`[IG] #${clean}: HTTP ${response.status}`);
      return [];
    }
    const data = await response.json() as Record<string, unknown>;
    const inner = data?.data as Record<string, unknown> | undefined;
    const items = (inner?.items as unknown[]) ?? [];
    console.log(`[IG] #${clean}: ${items.length} items`);
    return items;
  };

  // Fetch all 20 hashtags in parallel
  const settled = await Promise.allSettled(hashtags.map(fetchHashtag));
  const results: unknown[] = [];
  for (const r of settled) {
    if (r.status === 'fulfilled') results.push(...r.value);
    else console.error('[IG] fetch failed:', r.reason);
  }
  console.log(`[IG] total raw posts: ${results.length}`);
  return results;
}

// ── Step 3: Normalización al schema UnifiedPost ────────────────────────────────
function normalizeTikTok(items: unknown[], keyword: string): UnifiedPost[] {
  return (items as Record<string, unknown>[]).map(v => {
    const authorMeta = (v.authorMeta as Record<string, unknown>) ?? {};
    const videoMeta = (v.videoMeta as Record<string, unknown>) ?? {};
    const views = Number(v.playCount ?? 0);
    const followers = Number(authorMeta.fans ?? 0);
    return {
      red: 'TikTok' as const,
      titulo: String(v.text ?? v.desc ?? '').slice(0, 120) || 'Sin título',
      url: String(v.webVideoUrl ?? v.url ?? ''),
      views,
      likes: Number(v.diggCount ?? 0),
      comments: Number(v.commentCount ?? 0),
      shares: Number(v.shareCount ?? 0),
      saves: Number(v.collectCount ?? 0),
      followers: followers || null,
      durationSec: Number(videoMeta.duration ?? 0) || null,
      thumbnail: String(
        (v.covers as Record<string, string>)?.default ??
        (v.video as Record<string, string>)?.cover ?? ''
      ),
      descripcion: String(v.text ?? v.desc ?? '').slice(0, 200),
      postedAt: String(v.createTimeISO ?? ''),
      isReel: false,
      audio: null,
      author: { username: String(authorMeta.name ?? authorMeta.nickName ?? '') },
      keyword,
      viralityRatio: followers > 0 ? views / followers : null,
    };
  });
}


function normalizeInstagram(items: unknown[], keyword: string): UnifiedPost[] {
  const mapped = (items as Record<string, unknown>[]).map(v => {
    // instagram-scraper-api2 format: code, caption.text, like_count, play_count, image_versions2
    const code = String(v.code ?? v.shortcode ?? v.pk ?? '');
    const captionObj = v.caption as Record<string, unknown> | undefined;
    const text = String(captionObj?.text ?? v.caption_text ?? v.accessibility_caption ?? '');
    const likes = Number(v.like_count ?? 0);
    const views = Number(v.play_count ?? v.ig_play_count ?? v.video_view_count ?? 0);
    const comments = Number(v.comment_count ?? 0);
    const shares = Number(v.share_count ?? 0);
    // New API stores thumbnails in image_versions2.candidates[0].url
    const imgVersions = v.image_versions2 as Record<string, unknown> | undefined;
    const candidates = (imgVersions?.candidates as Record<string, unknown>[] | undefined) ?? [];
    const thumb = String(
      candidates[0]?.url ?? v.thumbnail_url ?? v.display_url ?? v.thumbnail_src ?? ''
    );
    const userObj = v.user as Record<string, unknown> | undefined;
    const username = String(userObj?.username ?? '');
    const ts = v.taken_at ?? v.taken_at_timestamp;
    const postedAt = ts ? new Date(Number(ts) * 1000).toISOString() : '';
    const isReel = v.media_type === 2 || v.is_video === true ||
      Array.isArray(v.video_versions) && (v.video_versions as unknown[]).length > 0;

    return {
      red: 'Instagram' as const,
      titulo: text.slice(0, 120) || 'Sin título',
      url: code ? `https://www.instagram.com/reel/${code}/` : '',
      views, likes, comments,
      shares: shares || null, saves: null, followers: null, durationSec: null,
      thumbnail: thumb,
      descripcion: text.slice(0, 200),
      postedAt, isReel, audio: null,
      author: { username },
      keyword,
      viralityRatio: null,
    };
  });

  // Filtro: mínimo 1,000 likes O 10,000 views — más inclusivo para capturar más posts
  const filtered = mapped.filter(p => (p.likes ?? 0) >= 1000 || (p.views ?? 0) >= 10000);
  const result = filtered.length > 0 ? filtered : mapped;
  // Ordenar por likes desc (mayor engagement primero)
  return result.sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0));
}

// ── Filtro de relevancia por nicho ────────────────────────────────────────────
const NICHE_KEYWORDS = [
  // Inversión / finanzas ES
  'invers', 'invertir', 'inversor', 'rendimiento', 'rentabilidad', 'capital',
  'patrimonio', 'finanzas', 'financiero', 'activo', 'portafolio', 'dividendo',
  'dólar', 'dolar', 'flujo de caja', 'pasivo', 'riqueza', 'ahorro',
  // Real estate ES
  'inmobiliario', 'inmueble', 'bienes raíces', 'bienes raices', 'propiedad',
  'renta', 'arrendamiento', 'plusvalía', 'plusvalia', 'desarrollo inmobiliario',
  // Nicho específico ES
  'family office', 'fondo de inversión', 'private equity', 'deuda privada', 'alto patrimonio',
  'latinoamérica', 'latinoamerica', 'america latina', 'latam',
  // Inversión / finanzas EN
  'invest', 'investor', 'returns', 'yield', 'portfolio', 'wealth',
  'financial', 'finance', 'passive income', 'cash flow', 'roi',
  'net worth', 'dividend', 'savings',
  // Real estate EN
  'real estate', 'rental property', 'realty', 'mortgage', 'appreciation',
  // Nicho específico EN
  'private equity', 'private debt', 'high net worth',
  'latin america', 'latam', 'emerging market',
];

// Palabras clave negativas — excluyen posts off-topic
const NEGATIVE_KEYWORDS = [
  'recruiting', 'recruitment', 'interview', 'job offer', 'hiring', 'get hired',
  'mechanic', 'garage', 'carguy', 'racing', 'driving', 'car wash',
  'makeup', 'skincare', 'fashion', 'outfit', 'cooking', 'recipe',
  'gym', 'workout', 'fitness routine', 'weight loss',
  'meme', 'jokes', 'chistes', 'bromas',
];

function isRelevantPost(post: UnifiedPost, extraKeywords: string[] = []): boolean {
  const haystack = (post.descripcion + ' ' + post.titulo).toLowerCase();

  // Rechaza si contiene keywords negativas obvias
  if (NEGATIVE_KEYWORDS.some(kw => haystack.includes(kw))) return false;

  // Requiere al menos 1 keyword de nicho en el texto
  const all = [...NICHE_KEYWORDS, ...extraKeywords.map(k => k.toLowerCase())];
  return all.some(kw => haystack.includes(kw));
}

// ── Step 4: Haiku detecta idioma en batch ─────────────────────────────────────
async function detectLanguages(posts: UnifiedPost[]): Promise<UnifiedPost[]> {
  if (!posts.length) return posts;
  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  const captions = posts
    .map((p, i) => `[${i}] ${p.descripcion.slice(0, 80).replace(/\n/g, ' ').replace(/[\uD800-\uDFFF]/g, '')}`)
    .join('\n');

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 600,
    messages: [{
      role: 'user',
      content: `Detecta el idioma de cada caption numerada. Devuelve ÚNICAMENTE un JSON array sin texto adicional.

Captions:
${captions}

Formato requerido:
[{"i":0,"lang":"es"},{"i":1,"lang":"en"},{"i":2,"lang":"other"}]`,
    }],
  });

  const text = message.content[0].type === 'text' ? message.content[0].text : '[]';
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return posts;

  try {
    const langs = JSON.parse(match[0]) as { i: number; lang: string }[];
    const langMap = new Map(langs.map(l => [l.i, l.lang]));
    return posts.map((p, i) => ({ ...p, idioma: langMap.get(i) ?? 'other' }));
  } catch {
    return posts;
  }
}

// ── Adapter UnifiedPost → VideoResult (frontend schema) ───────────────────────
function toVideoResult(p: UnifiedPost): VideoResult {
  const eng = (p.views ?? 0) + (p.likes ?? 0) + (p.comments ?? 0) + (p.shares ?? 0) + (p.saves ?? 0);
  return {
    titulo: p.titulo,
    url: p.url,
    red: p.red,
    views: p.views ?? 0,
    likes: p.likes ?? 0,
    comentarios: p.comments ?? 0,
    descripcion: p.descripcion,
    thumbnail: p.thumbnail,
    engagement: eng,
    keyword: p.keyword,
    shares: p.shares,
    saves: p.saves,
    followers: p.followers,
    durationSec: p.durationSec,
    isReel: p.isReel,
    audio: p.audio,
    postedAt: p.postedAt,
    author: p.author,
    viralityRatio: p.viralityRatio,
    idioma: p.idioma,
  };
}

// ── POST handler ───────────────────────────────────────────────────────────────
export const POST: RequestHandler = async ({ request }) => {
  const body = await request.json();
  const icp = body?.icp;
  if (!icp) error(400, 'Se requiere el ICP');

  // Cache hit → devuelve resultado sin llamar a Apify
  const cacheKey = icpHash(icp as Record<string, unknown>);
  const cached = runCache.get(cacheKey);
  if (cached && (Date.now() - cached.cachedAt) < CACHE_TTL_MS) {
    console.log('[researcher] cache hit, saltando Apify');
    return json(cached);
  }

  // 1. Haiku genera queries desde el ICP
  let terms: SearchTerms;
  try {
    terms = await generateSearchTerms(icp as Record<string, unknown>);
    console.log('[researcher] terms:', terms);
  } catch (e) {
    error(502, `Error generando queries: ${(e as Error).message}`);
  }

  // 2. Instagram primero, luego TikTok
  const igRaw = await runInstagram(terms.instagram_hashtags);

  const ttRaw = await runApify('clockworks/tiktok-scraper', {
    searchQueries: terms.tiktok_queries,
    proxyCountryCode: terms.market,
    resultsPerPage: 15,
    oldestPostDateUnified: '60 days',
    sortType: 'RELEVANCE',
    shouldDownloadVideos: false,
    shouldDownloadSubtitles: false,
    shouldDownloadCovers: false,
    proxyConfiguration: { useApifyProxy: true },
  }).catch((e: Error) => { console.error('[TikTok]', e.message); return [] as unknown[]; });

  const platform_status = {
    instagram: igRaw.length > 0 ? 'ok' : 'failed',
    tiktok: ttRaw.length > 0 ? 'ok' : 'failed',
  };

  // 3. Normalizar y combinar
  const igRawNorm = normalizeInstagram(igRaw, terms.instagram_hashtags[0] ?? '');
  const ttPosts = normalizeTikTok(ttRaw, terms.tiktok_queries[0] ?? '');

  // Filtro de relevancia: solo posts cuyo caption mencione keywords del nicho
  const extraKw = [...terms.instagram_hashtags, ...terms.tiktok_queries];
  const igPosts = igRawNorm.filter(p => isRelevantPost(p, extraKw));
  console.log(`[researcher] IG relevancia: ${igRawNorm.length} → ${igPosts.length} posts`);

  const combined = [...igPosts, ...ttPosts];

  if (!combined.length) {
    error(502, 'Sin contenido relevante del nicho en Instagram ni TikTok. Intenta de nuevo.');
  }

  // Ordenar por engagement descendente
  const allPosts: UnifiedPost[] = combined.sort((a, b) => {
    const scoreA = (a.views ?? 0) + (a.likes ?? 0) * 10 + (a.comments ?? 0) * 5;
    const scoreB = (b.views ?? 0) + (b.likes ?? 0) * 10 + (b.comments ?? 0) * 5;
    return scoreB - scoreA;
  });

  // 4. Detectar idioma en batch (un solo call Haiku)
  const postsWithLang = await detectLanguages(allPosts);

  // Filtro de idioma: solo español e inglés
  const postsFiltered = postsWithLang.filter(p => p.idioma === 'es' || p.idioma === 'en');
  const videos = (postsFiltered.length > 0 ? postsFiltered : postsWithLang).map(toVideoResult);

  const result = {
    videos,
    ttCount: ttPosts.length,
    igCount: igPosts.length,
    keywords: terms.tiktok_queries,
    hashtags: terms.instagram_hashtags,
    platform_status,
  };

  runCache.set(cacheKey, { ...result, cachedAt: Date.now() });
  return json(result);
};
