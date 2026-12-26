# Called by setup.bat. Safe to run again: passwords and data are kept. Works on Windows PowerShell 5.1.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$onWindows = $env:OS -eq 'Windows_NT'
$envFile = Join-Path $root '.env'
$loginFile = Join-Path $PSScriptRoot 'logins'

function Say($t) { Write-Host $t -ForegroundColor Cyan }
function Stop-Here($t) { Write-Host ''; Write-Host $t -ForegroundColor Yellow; exit 1 }
function Write-Text($path, $text) { [IO.File]::WriteAllText($path, $text, (New-Object Text.UTF8Encoding($false))) }
# Docker writes progress to stderr, which Windows PowerShell would treat as a failure.
function Test-Docker { param([string[]]$a) $old = $ErrorActionPreference; $ErrorActionPreference = 'SilentlyContinue'; & docker @a *> $null; $ok = $LASTEXITCODE -eq 0; $ErrorActionPreference = $old; return $ok }
function Get-RandomText($n, $chars) {
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $b = New-Object byte[] 1; $s = ''
  $limit = 256 - (256 % $chars.Length)
  while ($s.Length -lt $n) { $rng.GetBytes($b); if ($b[0] -lt $limit) { $s += $chars[$b[0] % $chars.Length] } }
  return $s
}
function Read-Settings($path) {
  $h = @{}
  foreach ($l in [IO.File]::ReadAllLines($path)) { if ($l -match '^\s*([A-Z_]+)=(.*)$') { $h[$Matches[1]] = $Matches[2].Trim() } }
  return $h
}
function Find-Port($p) {
  for ($i = $p; $i -lt $p + 20; $i++) {
    $t = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $i)
    try { $t.Start(); $t.Stop(); return $i } catch { }
  }
  Stop-Here "Port $p se $($p + 19) tak koi khali nahi mila."
}
function Get-Token($role, $secret) {
  $b64 = { param($x) [Convert]::ToBase64String($x).TrimEnd('=').Replace('+', '-').Replace('/', '_') }
  $u = [Text.Encoding]::UTF8
  $h = (& $b64 $u.GetBytes('{"alg":"HS256","typ":"JWT"}')) + '.' + (& $b64 $u.GetBytes('{"role":"' + $role + '","exp":2082758400}'))
  $mac = New-Object Security.Cryptography.HMACSHA256(, $u.GetBytes($secret))
  return $h + '.' + (& $b64 $mac.ComputeHash($u.GetBytes($h)))
}

Say '1/4  Docker check'
if ($onWindows) { $env:Path += ";$env:ProgramFiles\Docker\Docker\resources\bin" }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Host 'Is PC par Docker Desktop nahi hai. BBM ko is ki zaroorat hai.'
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Stop-Here 'https://www.docker.com/products/docker-desktop se Docker Desktop install karein, PC restart karein, phir setup.bat dobara chalayein.' }
  if ((Read-Host 'Abhi install karun? (y/n)') -notmatch '^[yY]') { Stop-Here 'Theek hai. Docker Desktop install karke setup.bat dobara chalayein.' }
  & winget install --id Docker.DockerDesktop --exact --source winget
  if ($LASTEXITCODE -ne 0) { Stop-Here 'Docker install nahi hua. Upar wala message dekhein, ya docker.com se khud install karein.' }
  Stop-Here 'Docker install ho gaya. Ab PC RESTART karein, Docker Desktop ek dafa khol kar uski shartein qabool karein, phir setup.bat dobara chalayein.'
}
if (-not (Test-Docker info)) {
  $app = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
  if ($onWindows -and (Test-Path $app)) { Write-Host 'Docker Desktop khol raha hun, 1-3 minute lag sakte hain...'; Start-Process $app }
  $end = (Get-Date).AddMinutes(4)
  while (-not (Test-Docker info)) {
    if ((Get-Date) -gt $end) { Stop-Here 'Docker chalu nahi hua. Docker Desktop khol kar dekhein ke wo koi sawal to nahi pooch raha, phir setup.bat dobara chalayein.' }
    Start-Sleep 3
  }
}

Say '2/4  Settings'
$name = if ($env:BBM_NAME) { $env:BBM_NAME } else { 'bbm' }
if (-not (Test-Path $envFile)) {
  # A new password would not open an old database, so never make one while old data exists.
  if (Test-Docker volume, inspect, "${name}_data") { Stop-Here "Is PC par BBM ka purana data mojood hai, lekin is folder mein uski .env file nahi. Purane BBM folder se .env aur local\logins yahan copy karein, phir dobara chalayein. (Data mehfooz hai.)" }
  $hex = '0123456789abcdef'
  Write-Text $envFile ("DB_PASSWORD=$(Get-RandomText 32 $hex)`nJWT_SECRET=$(Get-RandomText 64 $hex)`nWEB_PORT=$(Find-Port 8080)`nDB_PORT=$(Find-Port 5433)`n")
}
if (-not (Test-Path $loginFile)) {
  $easy = 'abcdefghjkmnpqrstuvwxyz23456789'
  Write-Text $loginFile ("OWNER_EMAIL=owner@bbm.test`nOWNER_PASSWORD=$(Get-RandomText 12 $easy)`nMANAGER_EMAIL=manager@bbm.test`nMANAGER_PASSWORD=$(Get-RandomText 12 $easy)`n")
}
$cfg = Read-Settings $envFile; $who = Read-Settings $loginFile
$port = if ($cfg.WEB_PORT) { $cfg.WEB_PORT } else { '8080' }
$api = "http://127.0.0.1:$port"
Write-Text (Join-Path $PSScriptRoot 'config.local.js') ("window.BBM_CONFIG = { url: location.origin, key: '" + (Get-Token 'anon' $cfg.JWT_SECRET) + "' };`n")

Say '3/4  BBM chalu ho raha hai (pehli dafa internet se download hota hai, kuch minute lagenge)'
& docker compose build web
if ($LASTEXITCODE -ne 0) {
  if (-not (Test-Docker image, inspect, "$name-web")) { Stop-Here 'BBM ka page nahi ban saka. Internet check karein aur setup.bat dobara chalayein.' }
  Write-Host 'Naya page nahi ban saka (internet?). Pichla wala chala raha hun.'
}
& docker compose up -d --no-build
if ($LASTEXITCODE -ne 0) { Stop-Here 'BBM chalu nahi hua. Internet check karein aur upar wala message dekhein.' }
$end = (Get-Date).AddMinutes(2); $up = $false
while (-not $up) {
  try { Invoke-WebRequest "$api/auth/v1/health" -UseBasicParsing -TimeoutSec 3 | Out-Null; $up = $true }
  catch { if ((Get-Date) -gt $end) { Stop-Here 'Login wala hissa chalu nahi hua. Dekhne ke liye: docker compose logs auth' }; Start-Sleep 1 }
}

Say '4/4  Database aur logins'
function Invoke-Sql { param([string[]]$a) $r = & docker compose exec -T -e PGOPTIONS=--client-min-messages=warning db psql -U postgres -q -At -v ON_ERROR_STOP=1 @a; if ($LASTEXITCODE -ne 0) { Stop-Here 'Database setup mein masla aya. Upar wala message dekhein.' }; return $r }
Invoke-Sql '-f', '/bbm/schema.sql' | Out-Null
Invoke-Sql '-c', "notify pgrst, 'reload schema'" | Out-Null
$admin = @{ Authorization = 'Bearer ' + (Get-Token 'service_role' $cfg.JWT_SECRET) }
foreach ($r in 'owner', 'manager') {
  $mail = $who[$r.ToUpper() + '_EMAIL']; $safe = $mail.Replace("'", "''")
  if ((Invoke-Sql '-c', "select count(*) from auth.users where lower(email) = lower('$safe')") -eq '0') {
    $body = @{ email = $mail; password = $who[$r.ToUpper() + '_PASSWORD']; email_confirm = $true } | ConvertTo-Json
    Invoke-RestMethod "$api/auth/v1/admin/users" -Method Post -Headers $admin -ContentType 'application/json' -Body $body | Out-Null
  }
  Invoke-Sql '-c', "select public.bbm_set_member('$safe', '$r')" | Out-Null
}

$url = "http://localhost:$port"
if ($onWindows) {
  try {
    $s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'BBM.lnk'))
    $s.TargetPath = Join-Path $root 'setup.bat'; $s.WorkingDirectory = $root; $s.Save()
  } catch { Write-Host 'Desktop shortcut nahi ban saka. setup.bat se hi chalayein.' }
  Start-Process $url
}
Write-Host ''
Write-Host "BBM tayar hai: $url" -ForegroundColor Green
Write-Host 'Logins is file mein hain (Notepad mein kholein): local\logins'
