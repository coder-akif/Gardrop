// Günlük genel kullanım sınırı (ücretsiz kotayı korur).
// migrations/migration_02.sql çalıştırılmış olmalı. Çalıştırılmadıysa sınır devre dışı kalır (uyarı loglanır).
import { createClient } from "npm:@supabase/supabase-js@2";

export async function withinDailyLimit(kind: string, limit: number): Promise<boolean> {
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
