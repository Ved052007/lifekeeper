# PowerShell script to start Inngest dev server on Windows
$NextUrl = if ($env:NEXT_PUBLIC_APP_URL) { $env:NEXT_PUBLIC_APP_URL } else { "http://localhost:3000" }
$Endpoint = "$NextUrl/api/inngest"

Write-Host "⏳ Waiting for Next.js endpoint to be ready at $Endpoint..."

$MaxAttempts = 30
for ($i = 1; $i -le $MaxAttempts; $i++) {
    try {
        $res = Invoke-WebRequest -Uri $Endpoint -TimeoutSec 2 -UseBasicParsing -ErrorAction SilentlyContinue
        if ($res.StatusCode -lt 500) {
            Write-Host "✅ Next.js Inngest endpoint is ready!" -ForegroundColor Green
            break
        }
    } catch {
        # endpoint not ready yet
    }

    if ($i -eq $MaxAttempts) {
        Write-Host "⚠️ Next.js not ready after 30 seconds, starting Inngest anyway..." -ForegroundColor Yellow
        break
    }
    Start-Sleep -Seconds 1
}

Write-Host "🚀 Starting Inngest Dev Server..." -ForegroundColor Cyan
npx.cmd inngest-cli@latest dev -u $Endpoint
