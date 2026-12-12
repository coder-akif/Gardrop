// Edge Function: analyze-clothing
// Girdi : POST { image_base64: "<base64>", mime_type: "image/jpeg" }
// Çıktı : { ok:true, item:{ name, category, subtype, color, color_hex, pattern, style, description, confidence }, model }
//         { ok:false, error:"<kod>", message:"<Türkçe açıklama>" }
import { corsHeaders, json, originAllowed, parseAllowed } from "../_shared/http.ts";
import { callGemini, GeminiError } from "../_shared/gemini.ts";
import { withinDailyLimit } from "../_shared/usage.ts";
import { CLOTHING_SCHEMA, CLOTHING_SYSTEM_PROMPT, normalizeClothing } from "../_shared/clothing.ts";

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
