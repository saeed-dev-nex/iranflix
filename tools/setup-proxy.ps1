<#
.SYNOPSIS
  IRFLIX proxy auto-setup (Windows).
  Finds the local proxy of your VPN app, tests it against TMDB, and writes
  OUTBOUND_PROXY_URL into backend/.env automatically.

.USAGE
  From the project root:
    powershell -ExecutionPolicy Bypass -File tools\setup-proxy.ps1

  Options:
    -ProxyUrl http://127.0.0.1:10809   use this address directly (skip detection)
    -TestOnly                          only test, do not change backend/.env
    -Clear                             remove OUTBOUND_PROXY_URL (direct connection)
#>
param(
    [string]$ProxyUrl = "",
    [switch]$TestOnly,
    [switch]$Clear
)

$ErrorActionPreference = "Continue"
$TestUrl = "https://api.themoviedb.org/3/configuration"

# --- locate project root (script lives in tools\, or run from root) ---
$Root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $Root "backend\.env.example"))) {
    $Root = (Get-Location).Path
}
$EnvFile = Join-Path $Root "backend\.env"
if (-not (Test-Path $EnvFile)) {
    Write-Host "backend\.env not found. Run this from the IRFLIX project root." -ForegroundColor Red
    exit 1
}

function Test-Proxy([string]$Url) {
    # Any HTTP status (even 401 without API key) means the path works.
    $code = & curl.exe -s -o NUL -w "%{http_code}" --max-time 6 -x $Url $TestUrl 2>$null
    return ($code -and $code -ne "000")
}

function Set-EnvValue([string]$Key, [string]$Value) {
    Copy-Item $EnvFile "$EnvFile.bak" -Force
    $lines = Get-Content $EnvFile
    $found = $false
    $out = foreach ($line in $lines) {
        if ($line -match "^\s*$Key\s*=") {
            $found = $true
            "$Key=$Value"
        } else { $line }
    }
    if (-not $found) { $out += "$Key=$Value" }
    Set-Content -Path $EnvFile -Value $out -Encoding UTF8
}

if ($Clear) {
    Set-EnvValue "OUTBOUND_PROXY_URL" ""
    Write-Host "Proxy cleared. Backend will connect directly. Restart the backend." -ForegroundColor Green
    exit 0
}

# --- build candidate list ---
$candidates = New-Object System.Collections.Generic.List[string]
if ($ProxyUrl) {
    $candidates.Add($ProxyUrl)
} else {
    # 1) Windows system proxy (many VPN apps set this)
    try {
        $reg = Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings" -ErrorAction Stop
        if ($reg.ProxyEnable -eq 1 -and $reg.ProxyServer) {
            $server = ($reg.ProxyServer -split ";")[0]
            if ($server -match "=") { $server = ($server -split "=")[1] }
            if ($server -match "^\d+\.\d+\.\d+\.\d+:\d+$" -or $server -match "^[\w\.-]+:\d+$") {
                $candidates.Add("http://$server")
                $candidates.Add("socks5h://$server")
            }
        }
    } catch { }
    # 2) Common local proxy ports of VPN apps
    $ports = 10809, 10808, 1080, 7890, 7891, 2080, 2081, 12334, 20171, 20172, 33210, 1087, 8080, 3128
    foreach ($p in $ports) {
        $candidates.Add("http://127.0.0.1:$p")
        $candidates.Add("socks5h://127.0.0.1:$p")
    }
}

Write-Host "Testing direct connection first..." -ForegroundColor Cyan
$direct = & curl.exe -s -o NUL -w "%{http_code}" --max-time 6 $TestUrl 2>$null
if ($direct -and $direct -ne "000") {
    Write-Host "Direct connection to TMDB already works (HTTP $direct). Proxy may not be needed on this network." -ForegroundColor Yellow
}

Write-Host "Searching for a working local proxy (make sure your VPN app is ON)..." -ForegroundColor Cyan
$working = $null
foreach ($c in $candidates) {
    # skip ports where nothing listens (fast check)
    if ($c -match ":(\d+)$") {
        $port = [int]$Matches[1]
        $tcp = New-Object System.Net.Sockets.TcpClient
        try {
            $iar = $tcp.BeginConnect("127.0.0.1", $port, $null, $null)
            if (-not $iar.AsyncWaitHandle.WaitOne(300)) { $tcp.Close(); continue }
            $tcp.EndConnect($iar)
        } catch { $tcp.Close(); continue }
        $tcp.Close()
    }
    Write-Host "  trying $c ..." -NoNewline
    if (Test-Proxy $c) {
        Write-Host " OK" -ForegroundColor Green
        $working = $c
        break
    } else {
        Write-Host " no" -ForegroundColor DarkGray
    }
}

if (-not $working) {
    Write-Host ""
    Write-Host "No working local proxy found." -ForegroundColor Red
    Write-Host "1) Turn your VPN app ON and run this script again."
    Write-Host "2) Or find the local proxy port in your VPN app settings and run:"
    Write-Host "   powershell -ExecutionPolicy Bypass -File tools\setup-proxy.ps1 -ProxyUrl http://127.0.0.1:PORT"
    Write-Host "3) For a server without VPN, use the relay: see docs\PROXY_SIMPLE_FA.md"
    exit 1
}

# backend expects socks5:// (socks5h is curl-only spelling)
$envValue = $working -replace "^socks5h://", "socks5://"
Write-Host ""
Write-Host "Working proxy: $envValue" -ForegroundColor Green

if ($TestOnly) {
    Write-Host "TestOnly: backend\.env not changed."
    exit 0
}

Set-EnvValue "OUTBOUND_PROXY_URL" $envValue
Write-Host "Written to backend\.env (backup: backend\.env.bak)" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1) Restart the backend (Ctrl+C, then pnpm dev:all)."
Write-Host "2) Open the admin panel, log in as superadmin, and check:"
Write-Host "   GET http://127.0.0.1:5000/api/admin/outbound-test"
Write-Host "   mode should say 'proxy' and ok should be true (401 without API key is fine)."
