// Kıyafet verisini doğrulama / düzeltme (Gemini çıktısına asla körü körüne güvenme)

export const CATEGORIES = ["ust_giyim", "kislik", "alt_giyim", "ayakkabi", "dis_giyim"] as const;
export const PATTERNS = ["duz", "cizgili", "kareli", "desenli", "baskili"] as const;
export const STYLES = ["gunluk", "sik", "spor", "ofis"] as const;

// Sitedeki renk seçicisiyle birebir aynı 16 renk
export const PALETTE: Record<string, string> = {
  siyah: "#222222", beyaz: "#fafafa", gri: "#9e9e9e", bej: "#d9c9a3", krem: "#f3e9d2",
  lacivert: "#1f3a5f", mavi: "#3b6ea5", kirmizi: "#c0392b", yesil: "#4f7942", sari: "#e0b93c",
  mor: "#7d5ba6", pembe: "#e08ab0", turuncu: "#d97a3c", bordo: "#722f37",
  kahverengi: "#6b4423", haki: "#7d7c4a",
};
export const COLORS = Object.keys(PALETTE);

export interface ClothingResult {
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

export function nearestColor(hex: string): string {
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

export function normalizeClothing(raw: unknown): ClothingResult {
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
export const CLOTHING_SCHEMA = {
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

export const CLOTHING_SYSTEM_PROMPT = `Sen bir gardırop asistanısın. Sana bir kıyafetin fotoğrafı verilecek. Fotoğraftaki ANA kıyafeti tanıyıp yalnızca istenen JSON alanlarını doldurursun. Tüm metinler Türkçe olur.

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
