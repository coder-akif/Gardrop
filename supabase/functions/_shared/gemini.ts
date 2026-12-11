// Google Gemini (generateContent) istemcisi.
// - Anahtar: GEMINI_API_KEY (Supabase Secrets)
// - Model:   GEMINI_MODEL (opsiyonel). Çalışmazsa / kota dolarsa sıradaki modele geçer.

const DEFAULT_MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-3.1-flash-lite"];

export class GeminiError extends Error {
  constructor(public code: "no_key" | "quota" | "bad_response" | "unavailable", message: string) {
    super(message);
  }
}

export interface GeminiRequest {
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

export async function callGemini(req: GeminiRequest): Promise<{ data: unknown; model: string }> {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) throw new GeminiError("no_key", "GEMINI_API_KEY tanımlı değil");

  let lastStatus = 0;
  let quotaHit = false;

  for (const model of modelList()) {
    try {
      // 1) düşünmeyi kapatarak dene (hızlı + ucuz)
      let res = await post(model, key, buildBody(req, true));
      // Bazı modeller thinkingConfig kabul etmez -> onsuz tekrar dene
      if (res.status === 400) res = await post(model, key, buildBody(req, false));

      lastStatus = res.status;
      if (res.status === 429) { quotaHit = true; continue; }       // bu modelin kotası dolu -> sıradaki
      if (res.status === 404 || res.status >= 500) continue;        // model yok / geçici hata -> sıradaki
      if (!res.ok) {
        console.error("Gemini hata", model, res.status, (await res.text()).slice(0, 300));
        continue;
      }

      const payload = await res.json();
      const text = payload?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
      if (!text) { console.error("Gemini boş yanıt", model, JSON.stringify(payload).slice(0, 300)); continue; }
      try {
        return { data: parseJsonText(text), model };
      } catch {
        console.error("Gemini JSON parse hatası", model, text.slice(0, 200));
        continue;
      }
    } catch (e) {
      console.error("Gemini istek hatası", model, e);
    }
  }

  if (quotaHit) throw new GeminiError("quota", "Gemini ücretsiz kotası şu an dolu");
  throw new GeminiError("unavailable", `Gemini yanıt vermedi (son durum: ${lastStatus})`);
}
