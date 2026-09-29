# Redmine と PostgreSQL を停止し、ディストリビューションを終了する
# 注意: wsl --shutdown は使わない（他のディストリビューションや Docker Desktop も止まるため）
. (Join-Path $PSScriptRoot 'common.ps1')

Write-Host '=== Redmine 学習環境の停止 ===' -ForegroundColor White

$distro = Resolve-RedmineDistro
if (-not $distro) { Pause-Window; exit 1 }

$running = (wsl.exe -l --running -q) -split "`r?`n" | ForEach-Object { $_.Trim([char]0, ' ', "`t") }
if ($running -notcontains $distro) {
    Write-Ok ("'{0}' はすでに停止しています。" -f $distro)
    Pause-Window
    exit 0
}

Write-Step 'Redmine と PostgreSQL を停止'
# 注意: wsl.exe へ複数行の文字列を渡すと引数が分割されるため、必ず 1 行で組み立てる
$sh = 'if [ -d /run/systemd/system ]; then systemctl stop redmine 2>/dev/null; systemctl stop postgresql 2>/dev/null; echo mode=systemd; for s in redmine postgresql; do st=$(systemctl is-active $s 2>/dev/null); echo $s=${st:-unknown}; done; else service redmine stop >/dev/null 2>&1; service postgresql stop >/dev/null 2>&1; echo mode=service; fi'
$out = wsl.exe -d $distro -u root -e /bin/sh -c $sh 2>&1
Write-Info ($out -join "`n       ")

Write-Step ("ディストリビューション '{0}' を終了（wsl -t）" -f $distro)
wsl.exe -t $distro
Start-Sleep -Seconds 2

$running = (wsl.exe -l --running -q) -split "`r?`n" | ForEach-Object { $_.Trim([char]0, ' ', "`t") }
if ($running -contains $distro) {
    Write-Ng ("'{0}' がまだ実行中です。" -f $distro)
} else {
    Write-Ok ("'{0}' を停止しました。" -f $distro)
}

Write-Step '現在の実行状況'
wsl.exe -l -v

Write-Info '他のディストリビューション（Docker Desktop を含む）には影響しません。'
Write-Info 'WSL の仮想マシンごと止める場合は wsl --shutdown を手動で実行してください（第II編 4.3 節の注意を参照）。'

Pause-Window
