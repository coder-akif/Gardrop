# Windows PowerShell: gizli anahtarı kasaya koyar + yapay zekâ servisini yayınlar (Supabase CLI v2 ve v3 uyumlu)
# Çalıştır:  powershell -ExecutionPolicy Bypass -File scripts\kur.ps1
$Ref    = "rejwihnijceusztpggng"
$Origin = "https://gardroppakif.netlify.app"
$Fn     = "analyze-clothing"

Set-Location (Join-Path $PSScriptRoot "..")

$useNpx = $false
if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) {
  if (Get-Command npx -ErrorAction SilentlyContinue) { $useNpx = $true }
  else { Write-Host "Supabase CLI bulunamadi. Kur: https://supabase.com/docs/guides/cli" -ForegroundColor Red; exit 1 }
}
function SB { if ($useNpx) { & npx supabase @args } else { & supabase @args } }

# Sürüm: v3'te --remote ve --yes gerekir; v2'de --project-ref
$verText = (SB --version 2>&1 | Out-String)
$major = 2
if ($verText -match '(\d+)\.\d+\.\d+') { $major = [int]$Matches[1] }
Write-Host "Supabase CLI surumu: $($verText.Trim())  (ana surum: $major)"
if ($major -ge 3) { $target = @("--remote", $Ref); $yes = @("--yes") } else { $target = @("--project-ref", $Ref); $yes = @() }

$sec = Read-Host "Gemini API anahtarini yapistir (yazarken gorunmez), sonra Enter" -AsSecureString
$key = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
if ([string]::IsNullOrWhiteSpace($key)) { Write-Host "Anahtar bos." -ForegroundColor Red; exit 1 }

Write-Host "`n[1/3] Gizli bilgiler Supabase kasasina yaziliyor..."
SB secrets set "GEMINI_API_KEY=$key" "ALLOWED_ORIGIN=$Origin" @target @yes
$key = $null

Write-Host "`n[2/3] $Fn yayinlaniyor..."
SB functions deploy $Fn @target @yes
if ($LASTEXITCODE -ne 0) {
  Write-Host "Ilk deneme olmadi, Docker'siz yontemle tekrar deneniyor..." -ForegroundColor Yellow
  SB functions deploy $Fn @target @yes --use-api
}

Write-Host "`n[3/3] Kontrol ediliyor..."
$fnList  = (SB functions list @target 2>&1 | Out-String)
$secList = (SB secrets list @target 2>&1 | Out-String)
$okFn  = $fnList  -match $Fn
$okSec = $secList -match "GEMINI_API_KEY"
if ($okFn)  { Write-Host "OK  Servis yayinda: $Fn" -ForegroundColor Green } else { Write-Host "HATA Servis listede yok: $Fn" -ForegroundColor Red }
if ($okSec) { Write-Host "OK  GEMINI_API_KEY kasada" -ForegroundColor Green } else { Write-Host "HATA GEMINI_API_KEY kasada yok" -ForegroundColor Red }
if ($okFn -and $okSec) { Write-Host "`nHazir. Test: node scripts\test-analyze.mjs `"foto.jpg`"" -ForegroundColor Green }
else { Write-Host "`nBasarisiz. Yukaridaki ilk hata mesajini bana gonder ya da docs\ADIM_2.md icindeki 'Plan B (panelden)' yolunu kullan." -ForegroundColor Yellow }
