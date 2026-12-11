// Ortak HTTP yardımcıları: CORS, JSON cevap, origin kontrolü

export function parseAllowed(raw: string | undefined | null): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

/** Origin başlığı yoksa (curl, test betiği) izin verilir; asıl koruma JWT + günlük limittir. */
export function originAllowed(origin: string | null, allowed: string[]): boolean {
  if (!origin) return true;
  const o = origin.replace(/\/+$/, "");
  if (allowed.includes(o)) return true;
  // Yerel geliştirme
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
}

export function corsHeaders(origin: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin ?? "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json; charset=utf-8" },
  });
}
