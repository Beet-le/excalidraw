param(
  [string]$Exe = 'd:\SnowShot\excalidraw\spirng-draw\SpringDraw-portable-stage\SpirngDraw.exe',
  [string]$BrowserArgs = '',
  [string]$ArgsFile = '',
  [int]$WaitSeconds = 8,
  [switch]$KeepRunning,
  [switch]$ShowCmd
)

if ($ArgsFile) {
  $BrowserArgs = (Get-Content -Path $ArgsFile -Raw).Trim()
}

if ($BrowserArgs) {
  $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $BrowserArgs
} else {
  Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
}

$p = Start-Process -FilePath $Exe -PassThru
Start-Sleep -Seconds $WaitSeconds

$all = Get-CimInstance Win32_Process
$byParent = @{}
foreach ($q in $all) {
  $k = [int]$q.ParentProcessId
  if (-not $byParent.ContainsKey($k)) { $byParent[$k] = New-Object System.Collections.ArrayList }
  [void]$byParent[$k].Add($q)
}

$queue = New-Object System.Collections.Queue
$queue.Enqueue([int]$p.Id)
$seen = @{}
$rows = @()
while ($queue.Count -gt 0) {
  $id = [int]$queue.Dequeue()
  if ($seen.ContainsKey($id)) { continue }
  $seen[$id] = $true
  $spec = $all | Where-Object { $_.ProcessId -eq $id } | Select-Object -First 1
  if ($spec) {
    $gp = Get-Process -Id $id -ErrorAction SilentlyContinue
    $ws = if ($gp) { [math]::Round($gp.WorkingSet64 / 1MB, 1) } else { 0 }
    $priv = if ($gp) { [math]::Round($gp.PrivateMemorySize64 / 1MB, 1) } else { 0 }
    $rows += [pscustomobject]@{ Id = $id; Name = $spec.Name; WS_MB = $ws; Priv_MB = $priv }
  }
  if ($byParent.ContainsKey($id)) {
    foreach ($c in $byParent[$id]) { $queue.Enqueue([int]$c.ProcessId) }
  }
}

$rows | Sort-Object WS_MB -Descending | Format-Table -AutoSize | Out-String
"TOTAL WS MB: " + [math]::Round(($rows | Measure-Object WS_MB -Sum).Sum, 1)
"TOTAL Private MB: " + [math]::Round(($rows | Measure-Object Priv_MB -Sum).Sum, 1)
"Count: " + $rows.Count

if ($ShowCmd) {
  $ours = @($all | Where-Object { $seen.ContainsKey([int]$_.ProcessId) -and $_.Name -eq 'msedgewebview2.exe' })
  $browser = $ours | Where-Object { $_.CommandLine -match '--user-data-dir' } | Select-Object -First 1
  $cmdAll = ($ours | ForEach-Object { $_.CommandLine }) -join ' '
  "OURS_PROCS: " + $ours.Count
  "HAS_JS_FLAGS: " + ($cmdAll -match 'js-flags')
  "HAS_DISABLE_FEATURES: " + ($cmdAll -match 'msSmartScreenProtection')
  if ($browser) {
    $m = [regex]::Match([string]$browser.CommandLine, '--user-data-dir=("[^"]*"|\S+)')
    "USERDATA: " + $m.Value
    $j = [regex]::Match([string]$browser.CommandLine, '--js-flags=\S+')
    "JSFLAGS: " + $j.Value
  }
}

if (-not $KeepRunning) {
  Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 800
}
