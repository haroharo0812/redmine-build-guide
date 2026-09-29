# Redmine 学習環境の状態を確認する（変更は行わない）
. (Join-Path $PSScriptRoot 'common.ps1')

Write-Host '=== Redmine 学習環境の状態確認 ===' -ForegroundColor White

Write-Step 'WSL'
wsl.exe --version
Write-Host ''
wsl.exe -l -v

Write-Step '設定（launcher\config.ps1）'
Write-Info ('Distro={0}  RedmineRoot={1}  Port={2}  Url={3}' -f $Cfg.Distro, $Cfg.RedmineRoot, $Cfg.Port, $Cfg.Url)

$distro = Resolve-RedmineDistro
if (-not $distro) { Pause-Window; exit 1 }

$running = (wsl.exe -l --running -q) -split "`r?`n" | ForEach-Object { $_.Trim([char]0, ' ', "`t") }
$isRunning = $running -contains $distro
Write-Step ("ディストリビューション '{0}'" -f $distro)
if ($isRunning) { Write-Ok '実行中' } else { Write-Info '停止中（以下の確認のため一時的に起動します）' }

Write-Step 'OS / systemd'
$osinfo = wsl.exe -d $distro -u root -e /bin/sh -c "grep ^PRETTY_NAME= /etc/os-release 2>/dev/null | cut -d= -f2-; uname -sr; if [ -d /run/systemd/system ]; then systemctl is-system-running 2>/dev/null; else echo '(systemd 無効)'; fi" 2>&1
Write-Info ($osinfo -join "`n       ")

Write-Step 'Redmine の版数'
$shVer = 'f={0}/lib/redmine/version.rb; if [ -f $f ]; then grep -E ''^ *(MAJOR|MINOR|TINY|BRANCH) *='' $f | tr -d '' ''; else echo ''(version.rb が見つかりません)''; fi' -f $Cfg.RedmineRoot
$ver = wsl.exe -d $distro -u root -e /bin/sh -c $shVer 2>&1
Write-Info ($ver -join "`n       ")

Write-Step 'サービスの状態'
$shSvc = 'if [ -d /run/systemd/system ]; then for s in postgresql redmine nginx; do st=$(systemctl is-active $s 2>/dev/null); echo $s=${st:-unknown}; done; else echo ''(systemd 無効のため service コマンドで確認してください)''; fi'
$svc = wsl.exe -d $distro -u root -e /bin/sh -c $shSvc 2>&1
Write-Info ($svc -join "`n       ")

Write-Step '待ち受けポート（WSL 側）'
Show-RedmineListen $distro

Write-Step 'プロセス'
$procs = wsl.exe -d $distro -u root -e /bin/sh -c "ps -eo user,pid,rss,comm 2>/dev/null | grep -E 'puma|ruby|postgres|nginx' | grep -v grep | head -10 || echo '(該当なし)'" 2>&1
Write-Info ($procs -join "`n       ")

Write-Step 'ディスク使用量'
$disk = wsl.exe -d $distro -u root -e /bin/sh -c "df -h / | tail -1; du -sh $($Cfg.RedmineRoot) 2>/dev/null; du -sh $($Cfg.RedmineRoot)/files 2>/dev/null" 2>&1
Write-Info ($disk -join "`n       ")

Write-Step ("Windows 側からの疎通（localhost:{0}）" -f $Cfg.Port)
if (Wait-RedminePort $Cfg.Port 3) {
    Write-Host ''
    Write-Ok ('{0} は応答しています。' -f $Cfg.Url)
} else {
    Write-Host ''
    Write-Ng ('ポート {0} は応答していません。' -f $Cfg.Port)
}

Write-Step 'WSL の IP アドレス'
$ip = wsl.exe -d $distro -e /bin/sh -c 'hostname -I' 2>&1
Write-Info ($ip -join ' ')

if (-not $isRunning) {
    Write-Info '※ 確認のために起動したため、このディストリビューションは実行中になっています。'
    Write-Info '   停止する場合は「Redmine 停止」ショートカットを使ってください。'
}

Pause-Window
