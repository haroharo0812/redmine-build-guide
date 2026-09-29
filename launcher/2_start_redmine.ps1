# ② PostgreSQL と Redmine（Puma）を起動する
. (Join-Path $PSScriptRoot 'common.ps1')

Write-Host '=== ② Redmine の起動 ===' -ForegroundColor White

$distro = Resolve-RedmineDistro
if (-not $distro) { Pause-Window; exit 1 }

Write-Step ("'{0}' を起動" -f $distro)
if (-not (Start-RedmineDistro $distro)) {
    Write-Ng 'ディストリビューションを起動できませんでした。'
    Pause-Window
    exit 1
}
Write-Ok '起動済み'

Write-Step 'PostgreSQL と Redmine のサービスを開始'
$result = Start-RedmineServices $distro
Write-Info $result

Write-Step ("ポート {0} の応答を待機（最大 {1} 秒）" -f $Cfg.Port, $Cfg.WaitSeconds)
if (Wait-RedminePort $Cfg.Port $Cfg.WaitSeconds) {
    Write-Host ''
    Write-Ok ("http://localhost:{0}/ が応答しました。" -f $Cfg.Port)
} else {
    Write-Host ''
    Write-Ng ("ポート {0} が応答しません。" -f $Cfg.Port)
    Write-Step '待ち受け状況'
    Show-RedmineListen $distro
    Write-Step 'Redmine のログ（末尾 20 行）'
    $log = wsl.exe -d $distro -u root -e /bin/sh -c "tail -20 $($Cfg.RedmineRoot)/log/production.log 2>/dev/null; journalctl -u redmine -n 20 --no-pager 2>/dev/null" 2>&1
    Write-Info ($log -join "`n       ")
    Write-Info '切り分けは第II編 第12.5節・第19章を参照してください。'
    Pause-Window
    exit 1
}

Pause-Window
