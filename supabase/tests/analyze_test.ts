// Çalıştır: deno test --allow-env --allow-net=none supabase/tests/analyze_test.ts   (proje kökünden)
function assert(c: unknown, msg = "assert başarısız"): asserts c { if (!c) throw new Error(msg); }
function assertEquals<T>(a: T, b: T) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`Beklenen ${JSON.stringify(b)} ama gelen ${JSON.stringify(a)}`);
}
import { nearestColor, normalizeClothing } from "../functions/_shared/clothing.ts";

Deno.test("normalize: geçerli çıktı aynen kalır", () => {
  const r = normalizeClothing({
    is_clothing: true, name: "Lacivert Gömlek", category: "ust_giyim", subtype: "Gömlek",
    color: "lacivert", color_hex: "#1F3A5F", pattern: "duz", style: "ofis",
    description: "pamuklu", confidence: 0.9,
  });
  assertEquals(r.category, "ust_giyim");
  assertEquals(r.color_hex, "#1f3a5f");
  assertEquals(r.confidence, 0.9);
});

Deno.test("normalize: geçersiz kategori anahtar kelimeyle düzelir", () => {
  const r = normalizeClothing({ name: "Gri Hoodie", category: "tops", subtype: "Hoodie", color: "gri", confidence: 2 });
  assertEquals(r.category, "kislik");
  assertEquals(r.confidence, 1);
});

Deno.test("normalize: geçersiz renk hex'ten en yakın palete çevrilir", () => {
  assertEquals(nearestColor("#1c2f55"), "lacivert");
  const r = normalizeClothing({ name: "X", category: "alt_giyim", color: "turkuaz", color_hex: "#c1392b" });
  assertEquals(r.color, "kirmizi");
});

Deno.test("normalize: renk var hex yoksa palet hex'i eklenir; saçma değerler null olur", () => {
  const r = normalizeClothing({ name: "Y", category: "ayakkabi", color: "beyaz", pattern: "zigzag", style: "abc", confidence: "x" });
  assertEquals(r.color_hex, "#fafafa");
  assertEquals(r.pattern, null);
  assertEquals(r.style, null);
  assertEquals(r.confidence, 0.5);
});

Deno.test("normalize: is_clothing=false korunur", () => {
  assertEquals(normalizeClothing({ is_clothing: false, name: "", category: "" }).is_clothing, false);
});

// ---- Uçtan uca: Deno.serve + sahte Gemini + sahte Supabase RPC ----
Deno.test("handler: uçtan uca akış (sahte Gemini)", async () => {
  Deno.env.set("GEMINI_API_KEY", "test-key");
  Deno.env.set("ALLOWED_ORIGIN", "https://gardroppakif.netlify.app");
  Deno.env.set("SUPABASE_URL", "https://example.supabase.co");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "svc");

  let handler: (r: Request) => Promise<Response> = () => { throw new Error("handler yok"); };
  // deno-lint-ignore no-explicit-any
  (Deno as any).serve = (h: any) => { handler = h; return {}; };

  const calls: string[] = [];
  const realFetch = globalThis.fetch;
  let geminiMode: "ok" | "quota_first" | "all_quota" | "not_clothing" = "ok";
  let rpcAllowed = true;
  globalThis.fetch = (input: Request | URL | string, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("/rest/v1/rpc/bump_ai_usage")) {
      return Promise.resolve(new Response(JSON.stringify([{ allowed: rpcAllowed, used: 1 }]), { status: 200, headers: { "content-type": "application/json" } }));
    }
    if (url.includes("generativelanguage.googleapis.com")) {
      calls.push(url);
      assertEquals((init?.headers as Record<string, string>)["x-goog-api-key"], "test-key");
      const body = JSON.parse(String(init?.body));
      assert(body.contents[0].parts[1].inline_data.data === "QUJD");
      assert(body.generationConfig.responseSchema);
      const ok = (obj: unknown) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }), { status: 200 });
      if (geminiMode === "all_quota") return Promise.resolve(new Response("{}", { status: 429 }));
      if (geminiMode === "quota_first" && calls.length === 1) return Promise.resolve(new Response("{}", { status: 429 }));
      if (geminiMode === "not_clothing") return Promise.resolve(ok({ is_clothing: false, name: "", category: "ust_giyim" }));
      return Promise.resolve(ok({ is_clothing: true, name: "Gri Kazak", category: "kislik", subtype: "Kazak", color: "gri", color_hex: "#888888", pattern: "duz", style: "gunluk", description: "kalın örgü", confidence: 0.93 }));
    }
    return realFetch(input as string, init);
  };

  try {
    await import("../functions/analyze-clothing/index.ts");
    const mk = (extra: RequestInit & { origin?: string } = {}) => new Request("https://x.supabase.co/functions/v1/analyze-clothing", {
      method: "POST",
      headers: { "content-type": "application/json", ...(extra.origin ? { origin: extra.origin } : {}) },
      body: JSON.stringify({ image_base64: "QUJD", mime_type: "image/jpeg" }),
    });
    const good = "https://gardroppakif.netlify.app";

    // başarılı
    let res = await handler(mk({ origin: good }));
    let j = await res.json();
    assertEquals(res.status, 200); assertEquals(j.ok, true);
    assertEquals(j.item.category, "kislik");
    assertEquals(res.headers.get("access-control-allow-origin"), good);

    // yabancı origin reddedilir
    res = await handler(mk({ origin: "https://kotu-site.com" }));
    assertEquals(res.status, 403);

    // preflight
    res = await handler(new Request("https://x/functions/v1/analyze-clothing", { method: "OPTIONS", headers: { origin: good } }));
    assertEquals(res.status, 204);

    // ilk model kota doluysa sıradakine geçer
    geminiMode = "quota_first"; calls.length = 0;
    res = await handler(mk({ origin: good })); j = await res.json();
    assertEquals(j.ok, true); assert(calls.length >= 2); assert(calls[0] !== calls[1]);

    // tüm modeller kota -> 429 quota
    geminiMode = "all_quota";
    res = await handler(mk({ origin: good })); j = await res.json();
    assertEquals(res.status, 429); assertEquals(j.error, "quota");

    // kıyafet değil
    geminiMode = "not_clothing";
    res = await handler(mk({ origin: good })); j = await res.json();
    assertEquals(res.status, 422); assertEquals(j.error, "not_clothing");

    // günlük limit
    geminiMode = "ok"; rpcAllowed = false;
    res = await handler(mk({ origin: good })); j = await res.json();
    assertEquals(res.status, 429); assertEquals(j.error, "daily_limit");
    rpcAllowed = true;

    // kötü görsel
    res = await handler(new Request("https://x/f", { method: "POST", headers: { origin: good, "content-type": "application/json" }, body: JSON.stringify({ image_base64: "", mime_type: "image/gif" }) }));
    assertEquals(res.status, 400);
  } finally {
    globalThis.fetch = realFetch;
  }
});
