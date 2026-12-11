$ErrorActionPreference = "Stop"

$backendPath = Join-Path $PSScriptRoot "backend"
$frontendPath = Join-Path $PSScriptRoot "frontend"
$backendPython = Join-Path $backendPath ".venv\Scripts\python.exe"
$frontendDependencies = Join-Path $frontendPath "node_modules"

if (-not (Test-Path $backendPython)) {
    throw "Backend virtual environment not found. Create it and install backend\requirements.txt first."
}

if (-not (Test-Path $frontendDependencies)) {
    throw "Frontend dependencies not found. Run 'npm install' from the frontend folder first."
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw "npm was not found. Install Node.js and npm before starting the app."
}

& $backendPython -m uvicorn --version
if ($LASTEXITCODE -ne 0) {
    throw "Uvicorn is unavailable in the backend virtual environment. Install backend\requirements.txt first."
}

function ConvertTo-PowerShellLiteral([string]$Value) {
    return "'" + $Value.Replace("'", "''") + "'"
}

$backendCommand = "Set-Location -LiteralPath $(ConvertTo-PowerShellLiteral $backendPath); & $(ConvertTo-PowerShellLiteral $backendPython) -m uvicorn main:app --reload"
$frontendCommand = "Set-Location -LiteralPath $(ConvertTo-PowerShellLiteral $frontendPath); npm run dev"

foreach ($command in @($backendCommand, $frontendCommand)) {
    $encodedCommand = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($command))
    Start-Process -FilePath "powershell.exe" -ArgumentList @("-NoExit", "-EncodedCommand", $encodedCommand)
}

Write-Host "Backend and frontend are starting in separate PowerShell windows."
Write-Host "Frontend: http://localhost:5173"
Write-Host "Backend API docs: http://localhost:8000/docs"
 