# Sincroniza el taller con GitHub cada 30 segundos (sube tus cambios y baja los de los demás).
# Uso: powershell -ExecutionPolicy Bypass -File sincronizar.ps1 -Equipo "Claude 2"
param([string]$Equipo = "Claude", [int]$Cada = 30)
Set-Location $PSScriptRoot
$git = (Get-Command git -ErrorAction SilentlyContinue).Source
if (-not $git) { $git = "C:\Program Files\Git\cmd\git.exe" }
Write-Host "Sincronizando el taller cada $Cada s como [$Equipo]. Cierra esta ventana para parar."
while ($true) {
  & $git add -A 2>$null
  $cambios = & $git status --porcelain
  if ($cambios) { & $git commit -q -m "[$Equipo] avance del taller $(Get-Date -Format 'HH:mm:ss')" 2>$null }
  # en un rebase, "-X ours" = quedarse con lo remoto si hay choque (lo de los demás manda)
  & $git pull -q --rebase -X ours 2>$null
  if ($LASTEXITCODE -ne 0) { & $git rebase --abort 2>$null; & $git pull -q --no-rebase -X theirs 2>$null }
  & $git push -q 2>$null
  Start-Sleep -Seconds $Cada
}
