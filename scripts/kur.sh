#!/usr/bin/env bash
# Mac / Linux / Git Bash: gizli anahtarı kasaya koyar + servisi yayınlar (Supabase CLI v2 ve v3 uyumlu)
# Çalıştır:  bash scripts/kur.sh
REF="rejwihnijceusztpggng"
ORIGIN="https://gardroppakif.netlify.app"
FN="analyze-clothing"
cd "$(dirname "$0")/.."

if command -v supabase >/dev/null 2>&1; then SB="supabase"
elif command -v npx >/dev/null 2>&1; then SB="npx supabase"
else echo "❌ Supabase CLI bulunamadı. Kur: https://supabase.com/docs/guides/cli"; exit 1; fi

VER="$($SB --version 2>&1)"; echo "Supabase CLI sürümü: $VER"
MAJOR="$(echo "$VER" | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1 | cut -d. -f1)"; MAJOR="${MAJOR:-2}"
if [ "$MAJOR" -ge 3 ]; then TARGET="--remote $REF"; YES="--yes"; else TARGET="--project-ref $REF"; YES=""; fi

echo "➡  Gemini API anahtarını yapıştır (görünmez), sonra Enter:"
read -r -s KEY; echo
[ -z "$KEY" ] && { echo "❌ Anahtar boş."; exit 1; }

echo; echo "[1/3] Gizli bilgiler kasaya yazılıyor..."
$SB secrets set "GEMINI_API_KEY=$KEY" "ALLOWED_ORIGIN=$ORIGIN" $TARGET $YES
unset KEY

echo; echo "[2/3] $FN yayınlanıyor..."
$SB functions deploy $FN $TARGET $YES || { echo "↻ Docker'sız yöntemle tekrar deneniyor..."; $SB functions deploy $FN $TARGET $YES --use-api; }

echo; echo "[3/3] Kontrol ediliyor..."
OK_FN=0; OK_SEC=0
$SB functions list $TARGET 2>&1 | grep -q "$FN" && OK_FN=1
$SB secrets list $TARGET 2>&1 | grep -q "GEMINI_API_KEY" && OK_SEC=1
[ $OK_FN  -eq 1 ] && echo "✅ Servis yayında: $FN" || echo "❌ Servis listede yok: $FN"
[ $OK_SEC -eq 1 ] && echo "✅ GEMINI_API_KEY kasada" || echo "❌ GEMINI_API_KEY kasada yok"
[ $OK_FN -eq 1 ] && [ $OK_SEC -eq 1 ] && echo "Hazır. Test: node scripts/test-analyze.mjs foto.jpg" || echo "Başarısız. İlk hata mesajını bana gönder veya docs/ADIM_2.md'deki Plan B'yi kullan."
