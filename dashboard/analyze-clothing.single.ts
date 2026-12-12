// Dijital Gardırop — analyze-clothing (TEK DOSYA sürümü, Supabase panelinden yapıştırmak için)
// Kaynak: supabase/functions/* dosyalarının birleştirilmiş hâli.
import { createClient } from "npm:@supabase/supabase-js@2";

// ===== _shared/http.ts =====
// Ortak HTTP yardımcıları: CORS, JSON cevap, origin kontrolü

function parseAllowed(raw: string | undefined | null): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

/** Origin başlığı yoksa (curl, test betiği) izin verilir; asıl koruma JWT + günlük limittir. */
function originAllowed(origin: string | null, allowed: string[]): boolean {
  if (!origin) return true;
  const o = origin.replace(/\/+$/, "");
  if (allowed.includes(o)) return true;
  // Yerel geliştirme
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
}

function corsHeaders(origin: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin ?? "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json; charset=utf-8" },
  });
}

// ===== _shared/gemini.ts =====
// Google Gemini (generateContent) istemcisi.
// - Anahtar: GEMINI_API_KEY (Supabase Secrets)
// - Model:   GEMINI_MODEL (opsiyonel). Çalışmazsa / kota dolarsa sıradaki modele geçer.

// Sırayla denenir. (2.5 serisi yeni kullanıcılara kapandı; 3.5-flash-lite senin hesabında test edildi, çalışıyor.)
const DEFAULT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"];

class GeminiError extends Error {
  constructor(
    public code: "no_key" | "quota" | "bad_response" | "unavailable",
    message: string,
    public detail?: string, // teşhis için: hangi model hangi hatayı verdi (anahtar içermez)
  ) {
    super(message);
  }
}

interface GeminiRequest {
  system?: string;
  parts: unknown[]; // [{text}, {inline_data:{mime_type,data}}]
  schema?: unknown; // responseSchema
  temperature?: number;
  maxOutputTokens?: number;
}

function modelList(): string[] {
  const custom = (Deno.env.get("GEMINI_MODEL") ?? "").trim();
  const list = custom ? [custom, ...DEFAULT_MODELS] : DEFAULT_MODELS;
  return [...new Set(list)];
}

function buildBody(req: GeminiRequest, withThinkingOff: boolean) {
  const generationConfig: Record<string, unknown> = {
    temperature: req.temperature ?? 0.2,
    maxOutputTokens: req.maxOutputTokens ?? 2048,
    responseMimeType: "application/json",
  };
  if (req.schema) generationConfig.responseSchema = req.schema;
  if (withThinkingOff) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  const body: Record<string, unknown> = {
    contents: [{ role: "user", parts: req.parts }],
    generationConfig,
  };
  if (req.system) body.systemInstruction = { parts: [{ text: req.system }] };
  return body;
}

async function post(model: string, key: string, body: unknown): Promise<Response> {
  return await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
    },
  );
}

function parseJsonText(text: string): unknown {
  const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  return JSON.parse(clean);
}

async function callGemini(req: GeminiRequest): Promise<{ data: unknown; model: string }> {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) throw new GeminiError("no_key", "GEMINI_API_KEY tanımlı değil");

  let lastStatus = 0;
  let quotaHit = false;
  const details: string[] = [];
  const short = (t: string) => {
    try { const j = JSON.parse(t); return String(j?.error?.message ?? t).slice(0, 160); } catch { return t.slice(0, 160); }
  };

  for (const model of modelList()) {
    try {
      // 1) düşünmeyi kapatarak dene (hızlı + ucuz)
      let res = await post(model, key, buildBody(req, true));
      // Bazı modeller thinkingConfig kabul etmez -> onsuz tekrar dene
      if (res.status === 400) res = await post(model, key, buildBody(req, false));

      lastStatus = res.status;
      if (!res.ok) {
        const msg = short(await res.text());
        details.push(`${model}: HTTP ${res.status} ${msg}`);
        console.error("Gemini hata", model, res.status, msg);
        if (res.status === 429) quotaHit = true;
        continue; // sıradaki modeli dene
      }

      const payload = await res.json();
      const text = payload?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
      if (!text) {
        const why = payload?.promptFeedback?.blockReason ?? payload?.candidates?.[0]?.finishReason ?? "boş yanıt";
        details.push(`${model}: yanıt boş (${why})`);
        console.error("Gemini boş yanıt", model, JSON.stringify(payload).slice(0, 300));
        continue;
      }
      try {
        return { data: parseJsonText(text), model };
      } catch {
        details.push(`${model}: JSON okunamadı`);
        console.error("Gemini JSON parse hatası", model, text.slice(0, 200));
        continue;
      }
    } catch (e) {
      details.push(`${model}: bağlantı hatası ${String(e).slice(0, 100)}`);
      console.error("Gemini istek hatası", model, e);
    }
  }

  if (quotaHit) throw new GeminiError("quota", "Gemini ücretsiz kotası şu an dolu", details.join(" | "));
  throw new GeminiError("unavailable", `Gemini yanıt vermedi (son durum: ${lastStatus})`, details.join(" | "));
}

// ===== _shared/usage.ts =====
// Günlük genel kullanım sınırı (ücretsiz kotayı korur).
// migrations/migration_02.sql çalıştırılmış olmalı. Çalıştırılmadıysa sınır devre dışı kalır (uyarı loglanır).

async function withinDailyLimit(kind: string, limit: number): Promise<boolean> {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return true;
    const db = createClient(url, key, { auth: { persistSession: false } });
    const { data, error } = await db.rpc("bump_ai_usage", { p_kind: kind, p_limit: limit });
    if (error) {
      console.warn("bump_ai_usage çalışmadı (migration_02 çalıştırıldı mı?):", error.message);
      return true;
    }
    const row = Array.isArray(data) ? data[0] : data;
    return row?.allowed !== false;
  } catch (e) {
    console.warn("Limit kontrolü atlandı:", e);
    return true;
  }
}

// ===== _shared/clothing.ts =====
// Kıyafet verisini doğrulama / düzeltme (Gemini çıktısına asla körü körüne güvenme)

const CATEGORIES = ["ust_giyim", "kislik", "alt_giyim", "ayakkabi", "dis_giyim"] as const;
const PATTERNS = ["duz", "cizgili", "kareli", "desenli", "baskili"] as const;
const STYLES = ["gunluk", "sik", "spor", "ofis"] as const;

// Sitedeki renk seçicisiyle birebir aynı 16 renk
const PALETTE: Record<string, string> = {
  siyah: "#222222", beyaz: "#fafafa", gri: "#9e9e9e", bej: "#d9c9a3", krem: "#f3e9d2",
  lacivert: "#1f3a5f", mavi: "#3b6ea5", kirmizi: "#c0392b", yesil: "#4f7942", sari: "#e0b93c",
  mor: "#7d5ba6", pembe: "#e08ab0", turuncu: "#d97a3c", bordo: "#722f37",
  kahverengi: "#6b4423", haki: "#7d7c4a",
};
const COLORS = Object.keys(PALETTE);

interface ClothingResult {
  is_clothing: boolean;
  name: string;
  category: string | null;
  subtype: string | null;
  color: string | null;
  color_hex: string | null;
  pattern: string | null;
  style: string | null;
  description: string | null;
  confidence: number;
}

const KEYWORDS: Array<[string, RegExp]> = [
  ["kislik", /(sweat|hoodie|kapüşon|kapuson|kazak|hırka|hirka|polar|süveter|suveter|boğazlı|bogazli)/i],
  ["dis_giyim", /(ceket|mont|kaban|palto|yağmurluk|yagmurluk|parka|trençkot|trenckot|blazer|bomber)/i],
  ["alt_giyim", /(pantolon|jean|kot|şort|sort|etek|eşofman altı|esofman alti|tayt|chino)/i],
  ["ayakkabi", /(ayakkabı|ayakkabi|sneaker|bot|çizme|cizme|terlik|sandalet|loafer|spor ayakkabı)/i],
  ["ust_giyim", /(tişört|tisort|t-shirt|gömlek|gomlek|polo|bluz|atlet|body|crop)/i],
];

function guessCategory(text: string): string | null {
  for (const [cat, re] of KEYWORDS) if (re.test(text)) return cat;
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function nearestColor(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  let best = "siyah", bestD = Infinity;
  for (const [name, h] of Object.entries(PALETTE)) {
    const [r2, g2, b2] = hexToRgb(h);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bestD) { bestD = d; best = name; }
  }
  return best;
}

const str = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/\s+/g, " ");
  return t ? t.slice(0, max) : null;
};
const oneOf = (v: unknown, list: readonly string[]): string | null =>
  typeof v === "string" && list.includes(v.trim().toLowerCase()) ? v.trim().toLowerCase() : null;

function normalizeClothing(raw: unknown): ClothingResult {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const name = str(r.name, 80);
  const subtype = str(r.subtype, 40);
  const description = str(r.description, 200);

  let hex: string | null = typeof r.color_hex === "string" && /^#[0-9a-fA-F]{6}$/.test(r.color_hex.trim())
    ? r.color_hex.trim().toLowerCase() : null;
  let color = oneOf(r.color, COLORS);
  if (!color && hex) color = nearestColor(hex);
  if (color && !hex) hex = PALETTE[color];

  let category = oneOf(r.category, CATEGORIES);
  if (!category) category = guessCategory(`${subtype ?? ""} ${name ?? ""}`);

  let confidence = typeof r.confidence === "number" ? r.confidence : Number(r.confidence);
  if (!Number.isFinite(confidence)) confidence = 0.5;
  confidence = Math.max(0, Math.min(1, confidence));

  const isClothing = r.is_clothing !== false && !!(name || category);

  return {
    is_clothing: isClothing,
    name: name ?? (subtype ? subtype : "Kıyafet"),
    category,
    subtype,
    color,
    color_hex: hex,
    pattern: oneOf(r.pattern, PATTERNS),
    style: oneOf(r.style, STYLES),
    description,
    confidence,
  };
}

// Gemini responseSchema (OpenAPI alt kümesi)
const CLOTHING_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_clothing: { type: "BOOLEAN" },
    name: { type: "STRING" },
    category: { type: "STRING", enum: [...CATEGORIES] },
    subtype: { type: "STRING" },
    color: { type: "STRING", enum: COLORS },
    color_hex: { type: "STRING" },
    pattern: { type: "STRING", enum: [...PATTERNS] },
    style: { type: "STRING", enum: [...STYLES] },
    description: { type: "STRING" },
    confidence: { type: "NUMBER" },
  },
  required: ["is_clothing", "name", "category", "subtype", "color", "color_hex", "pattern", "style", "description", "confidence"],
};

const CLOTHING_SYSTEM_PROMPT = `Sen bir gardırop asistanısın. Sana bir kıyafetin fotoğrafı verilecek. Fotoğraftaki ANA kıyafeti tanıyıp yalnızca istenen JSON alanlarını doldurursun. Tüm metinler Türkçe olur.

KATEGORİ KURALLARI (category, tam olarak şu değerlerden biri):
- ust_giyim : ince veya orta kalınlıkta üstler: tişört, gömlek, polo, bluz, atlet
- kislik    : kalın üstler: sweatshirt, hoodie, kazak, hırka, polar, süveter
- alt_giyim : pantolon, jean, şort, etek, tayt, eşofman altı
- ayakkabi  : ayakkabı, sneaker, bot, çizme, terlik, sandalet
- dis_giyim : ceket, mont, kaban, palto, yağmurluk, blazer, bomber

ALANLAR:
- is_clothing: Fotoğrafta tanınabilir bir kıyafet/ayakkabı varsa true, yoksa (manzara, yemek, kişi, boş görsel vb.) false.
- name: Kısa ve doğal Türkçe isim, renk dahil. Örn: "Lacivert Oxford Gömlek", "Gri Kapüşonlu Sweatshirt", "Siyah Slim Fit Jean".
- subtype: Tek-iki kelimelik tür. Örn: "Gömlek", "Hoodie", "Jean", "Sneaker".
- color: Baskın renk; şu listeden biri: ${COLORS.join(", ")}. En yakınını seç (açık mavi jean -> mavi, koyu jean -> lacivert, açık kahve/sütlü kahve -> bej).
- color_hex: Baskın rengin gerçek tonu, "#rrggbb" biçiminde.
- pattern: duz | cizgili | kareli | desenli | baskili (üzerinde büyük yazı/görsel baskı varsa baskili).
- style: gunluk | sik | spor | ofis
- description: En fazla 15 kelimelik kısa açıklama: kumaş/kalınlık/kesim/belirgin detay. Örn: "kalın örgü, boğazlı, bol kesim". Fotoğraftan görmediğin şeyi uydurma.
- confidence: 0 ile 1 arası; fotoğraf net ve kıyafet açıkça tanınıyorsa yüksek, belirsizse düşük.

Fotoğrafta birden çok kıyafet varsa en belirgin/ortadaki olanı seç. Emin olmadığın alanlarda en olası değeri seç ve confidence'ı düşür.`;

// ===== analyze-clothing/index.ts =====
// Edge Function: analyze-clothing
// Girdi : POST { image_base64: "<base64>", mime_type: "image/jpeg" }
// Çıktı : { ok:true, item:{ name, category, subtype, color, color_hex, pattern, style, description, confidence }, model }
//         { ok:false, error:"<kod>", message:"<Türkçe açıklama>" }




const MAX_BASE64_CHARS = 2_800_000; // ~2 MB görsel
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
const DAILY_LIMIT = Number(Deno.env.get("DAILY_LIMIT_ANALYZE") ?? "150");

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const allowed = parseAllowed(Deno.env.get("ALLOWED_ORIGIN"));

  if (req.method === "OPTIONS") {
    return originAllowed(origin, allowed)
      ? new Response(null, { status: 204, headers: corsHeaders(origin) })
      : new Response(null, { status: 403 });
  }
  if (!originAllowed(origin, allowed)) {
    return json({ ok: false, error: "forbidden_origin", message: "Bu adresten erişime izin verilmiyor." }, 403, origin);
  }
  if (req.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed", message: "Sadece POST desteklenir." }, 405, origin);
  }

  let body: { image_base64?: unknown; mime_type?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "bad_request", message: "Geçersiz istek." }, 400, origin);
  }

  const mime = typeof body.mime_type === "string" ? body.mime_type.toLowerCase() : "image/jpeg";
  const b64 = typeof body.image_base64 === "string"
    ? body.image_base64.replace(/^data:[^;]+;base64,/, "")
    : "";
  if (!b64 || !ALLOWED_MIME.includes(mime)) {
    return json({ ok: false, error: "bad_image", message: "Fotoğraf okunamadı (JPEG, PNG veya WebP olmalı)." }, 400, origin);
  }
  if (b64.length > MAX_BASE64_CHARS) {
    return json({ ok: false, error: "image_too_large", message: "Fotoğraf çok büyük, küçültüp tekrar dene." }, 413, origin);
  }

  if (!(await withinDailyLimit("analyze", DAILY_LIMIT))) {
    return json({ ok: false, error: "daily_limit", message: "Bugünkü yapay zekâ analiz limiti doldu. Yarın tekrar dene ya da elle ekle." }, 429, origin);
  }

  try {
    const { data, model } = await callGemini({
      system: CLOTHING_SYSTEM_PROMPT,
      parts: [
        { text: "Bu fotoğraftaki kıyafeti analiz et." },
        { inline_data: { mime_type: mime, data: b64 } },
      ],
      schema: CLOTHING_SCHEMA,
      temperature: 0.2,
    });

    const item = normalizeClothing(data);
    if (!item.is_clothing) {
      return json({ ok: false, error: "not_clothing", message: "Fotoğrafta bir kıyafet tanıyamadım. Daha net bir fotoğraf dene." }, 422, origin);
    }
    return json({ ok: true, item, model }, 200, origin);
  } catch (e) {
    if (e instanceof GeminiError) {
      const map: Record<string, [number, string]> = {
        no_key: [500, "Sunucuda yapay zekâ anahtarı ayarlı değil."],
        quota: [429, "Yapay zekânın ücretsiz kotası şu an dolu. Birazdan tekrar dene ya da elle ekle."],
        bad_response: [502, "Yapay zekâ anlaşılmaz bir cevap verdi."],
        unavailable: [503, "Yapay zekâ şu an yanıt vermiyor."],
      };
      const [status, message] = map[e.code] ?? [500, "Bilinmeyen hata."];
      console.error("analyze-clothing:", e.code, e.message);
      return json({ ok: false, error: e.code, message, detail: e.detail }, status, origin);
    }
    console.error("analyze-clothing beklenmeyen hata:", e);
    return json({ ok: false, error: "server_error", message: "Beklenmeyen bir hata oldu." }, 500, origin);
  }
});
