param(
    [string]$Message = ""
)

$ErrorActionPreference = "Stop"

# Move to repository root
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RepoRoot

Write-Host "==> Running syntax checks..." -ForegroundColor Cyan
Push-Location (Join-Path $RepoRoot "wedding_invitation")
try {
    npm run check
    if ($LASTEXITCODE -ne 0) {
        throw "Syntax checks failed. Aborting push."
    }
} finally {
    Pop-Location
}

Write-Host "==> Ensuring no nested .git folder blocks tracking..." -ForegroundColor Cyan
$NestedGit = Join-Path $RepoRoot "wedding_invitation\.git"
if (Test-Path $NestedGit) {
    throw "Found nested wedding_invitation\.git folder. Remove it first so files are tracked normally."
}

Write-Host "==> Staging project files..." -ForegroundColor Cyan
git add -A
if ($LASTEXITCODE -ne 0) {
    throw "git add failed."
}

$Changes = git status --porcelain
if (-not $Changes) {
    Write-Host "==> No new changes to commit." -ForegroundColor Yellow
} else {
    if ([string]::IsNullOrWhiteSpace($Message)) {
        $Stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
        $Message = "Update wedding project files ($Stamp)"
    }
    Write-Host "==> Committing: $Message" -ForegroundColor Cyan
    git commit -m $Message
    if ($LASTEXITCODE -ne 0) {
        throw "git commit failed."
    }
}

Write-Host "==> Pushing to GitHub (origin main)..." -ForegroundColor Cyan
git push -u origin main
if ($LASTEXITCODE -ne 0) {
    throw "git push failed. Run 'git pull --rebase origin main' if remote has newer commits."
}

Write-Host "==> Done! All files are synced to GitHub." -ForegroundColor Green
