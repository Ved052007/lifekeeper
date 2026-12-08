# PowerShell script to start Docling microservice on Windows
Write-Host "🚀 Checking Docling service configuration..." -ForegroundColor Cyan

if ($env:DOCLING_ENABLED -ne "true") {
    Write-Host "ℹ️ DOCLING_ENABLED is not set to true. Skipping Docling Python microservice." -ForegroundColor Yellow
    Write-Host "   The application will use built-in Node.js processors (pdf-parse, mammoth, exceljs, tesseract)."
    exit 0
}

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Error: Python is not found in PATH. Please install Python 3.11+." -ForegroundColor Red
    exit 1
}

$ServiceDir = $PSScriptRoot
Set-Location $ServiceDir

if (-not (Test-Path "$ServiceDir\venv")) {
    Write-Host "📦 Creating Python virtual environment..." -ForegroundColor Cyan
    python -m venv venv
    & "$ServiceDir\venv\Scripts\pip.exe" install --upgrade pip -q
    & "$ServiceDir\venv\Scripts\pip.exe" install -r "$ServiceDir\requirements.txt" -q
}

$Port = if ($env:PORT) { $env:PORT } else { "8001" }
$HostName = if ($env:HOST) { $env:HOST } else { "0.0.0.0" }

Write-Host "🌐 Starting Docling server on http://$HostName`:$Port" -ForegroundColor Green
& "$ServiceDir\venv\Scripts\python.exe" "$ServiceDir\main.py"
