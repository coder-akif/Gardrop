# Windows PowerShell için: gizli anahtarı kasaya koyar + yapay zekâ servisini yayınlar.
# Çalıştır:  powershell -ExecutionPolicy Bypass -File scripts\kur.ps1
$Ref    = "rejwihnijceusztpggng"
$Origin = "https://gardroppakif.netlify.app"

Set-Location (Join-Path $PSScriptRoot "..")

$useNpx = $false
if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) {
  if (Get-Command npx -ErrorAction SilentlyContinue) { $useNpx = $true }
  else { Write-Host "Supabase CLI bulunamadi. Kur: https://supabase.com/docs/guides/cli" -ForegroundColor Red; exit 1 }
}
function SB { if ($useNpx) { & npx supabase @args } else { & supabase @args } }

$sec = Read-Host "Gemini API anahtarini yapistir (yazarken gorunmez), sonra Enter" -AsSecureString
$key = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
if ([string]::IsNullOrWhiteSpace($key)) { Write-Host "Anahtar bos." -ForegroundColor Red; exit 1 }

Write-Host "Gizli bilgiler Supabase kasasina yaziliyor..."
SB secrets set "GEMINI_API_KEY=$key" "ALLOWED_ORIGIN=$Origin" --project-ref $Ref
if ($LASTEXITCODE -ne 0) { Write-Host "Secrets yazilamadi. 'supabase login' yaptin mi?" -ForegroundColor Red; exit 1 }
$key = $null

Write-Host "analyze-clothing yayinlaniyor..."
SB functions deploy analyze-clothing --project-ref $Ref
if ($LASTEXITCODE -ne 0) {
  Write-Host "Docker'siz yontemle tekrar deneniyor..."
  SB functions deploy analyze-clothing --project-ref $Ref --use-api
}
if ($LASTEXITCODE -eq 0) { Write-Host "Bitti. Test: node scripts\test-analyze.mjs foto.jpg" -ForegroundColor Green }
