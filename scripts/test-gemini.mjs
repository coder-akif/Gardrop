// Gemini anahtarını doğrudan Google'a sorarak kontrol eder (Supabase'e hiç bağlanmaz).
// PowerShell:
//   $env:GEMINI_API_KEY = "ANAHTARIN"
//   node scripts\test-gemini.mjs
//   Remove-Item Env:GEMINI_API_KEY      # işin bitince anahtarı sil
const key = process.env.GEMINI_API_KEY?.trim();
if (!key) { console.error('Önce anahtarı ver:  $env:GEMINI_API_KEY = "ANAHTARIN"'); process.exit(1); }

const base = "https://generativelanguage.googleapis.com/v1beta";
const headers = { "x-goog-api-key": key };
console.log(`Anahtar uzunluğu: ${key.length} karakter, başlangıcı: ${key.slice(0, 4)}...`);

let r = await fetch(`${base}/models?pageSize=200`, { headers });
console.log("\n1) Model listesi: HTTP", r.status);
const j = await r.json().catch(() => ({}));
if (!r.ok) { console.log("   Hata:", j?.error?.message ?? JSON.stringify(j)); process.exit(1); }

const names = (j.models ?? [])
  .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
  .map((m) => m.name.replace("models/", ""))
  .filter((n) => n.startsWith("gemini"));
console.log("   Kullanabildiğin modeller:\n   " + names.join("\n   "));

console.log("\n2) Deneme istekleri:");
for (const m of ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite"]) {
  r = await fetch(`${base}/models/${m}:generateContent`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: "Sadece 'merhaba' de." }] }] }),
  });
  const t = await r.json().catch(() => ({}));
  const ok = r.ok ? "OK -> " + (t.candidates?.[0]?.content?.parts?.[0]?.text ?? "").trim().slice(0, 40) : (t?.error?.message ?? "").slice(0, 170);
  console.log(`   ${m.padEnd(24)} HTTP ${r.status}  ${ok}`);
}
