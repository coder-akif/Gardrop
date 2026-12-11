// Yayınlanan yapay zekâ servisini bir kıyafet fotoğrafıyla dener.
// Kullanım:  node scripts/test-analyze.mjs foto.jpg      (Node 18+)
import { readFileSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const file = process.argv[2];
if (!file) { console.error("Kullanım: node scripts/test-analyze.mjs foto.jpg"); process.exit(1); }

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "index.html"), "utf8");
const url  = html.match(/const SUPABASE_URL\s*=\s*'([^']+)'/)?.[1];
const anon = html.match(/const SUPABASE_ANON_KEY\s*=\s*'([^']+)'/)?.[1];
if (!url || !anon) { console.error("index.html içinde SUPABASE_URL / ANON_KEY bulunamadı."); process.exit(1); }

const mime = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" }[extname(file).toLowerCase()];
if (!mime) { console.error("Sadece jpg, png veya webp."); process.exit(1); }

// Panelden yüklenen fonksiyonun adresi "rapid-api" (panel varsayılanı). Farklıysa: AI_FN=ad node scripts/test-analyze.mjs foto.jpg
const FN = process.env.AI_FN || "rapid-api";
const res = await fetch(`${url}/functions/v1/${FN}`, {
  method: "POST",
  headers: { "Content-Type": "application/json", apikey: anon, Authorization: `Bearer ${anon}` },
  body: JSON.stringify({ image_base64: readFileSync(file).toString("base64"), mime_type: mime }),
});
console.log("HTTP", res.status);
console.log(JSON.stringify(await res.json(), null, 2));
