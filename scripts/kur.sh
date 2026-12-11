#!/usr/bin/env bash
# Mac / Linux / Git Bash için: gizli anahtarı kasaya koyar + yapay zekâ servisini yayınlar.
# Çalıştır:  bash scripts/kur.sh
set -e
REF="rejwihnijceusztpggng"
ORIGIN="https://gardroppakif.netlify.app"

cd "$(dirname "$0")/.."

if command -v supabase >/dev/null 2>&1; then SB="supabase"
elif command -v npx >/dev/null 2>&1; then SB="npx supabase"
else echo "❌ Supabase CLI bulunamadı. Kur: https://supabase.com/docs/guides/cli"; exit 1; fi

echo "➡  Gemini API anahtarını yapıştır (yazarken görünmez), sonra Enter:"
read -r -s KEY; echo
if [ -z "$KEY" ]; then echo "❌ Anahtar boş."; exit 1; fi

echo "➡  Gizli bilgiler Supabase kasasına yazılıyor..."
$SB secrets set "GEMINI_API_KEY=$KEY" "ALLOWED_ORIGIN=$ORIGIN" --project-ref "$REF"
unset KEY

echo "➡  analyze-clothing yayınlanıyor..."
$SB functions deploy analyze-clothing --project-ref "$REF" \
  || { echo "↻ Docker'sız yöntemle tekrar deneniyor..."; $SB functions deploy analyze-clothing --project-ref "$REF" --use-api; }

echo "✅ Bitti. Test: node scripts/test-analyze.mjs foto.jpg"
