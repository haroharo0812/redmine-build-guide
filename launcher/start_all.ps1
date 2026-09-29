# ①〜③ を続けて実行する（WSL 起動 → Redmine 起動 → ブラウザ表示）
. (Join-Path $PSScriptRoot 'common.ps1')

Write-Host '=== Redmine 学習環境 一括起動 ===' -ForegroundColor White

# --- ① WSL の起動 ---
$distro = Resolve-RedmineDistro
if (-not $distro) { Pause-Window; exit 1 }

Write-Step ("① ディストリビューション '{0}' を起動" -f $distro)
if (-not (Start-RedmineDistro $distro)) {
    Write-Ng 'ディストリビューションを起動できませんでした。'
    Pause-Window
    exit 1
}
Write-Ok '起動済み'

# --- ② サービスの起動 ---
Write-Step '② PostgreSQL と Redmine を起動'
$result = Start-RedmineServices $distro
Write-Info $result

Write-Step ("   ポート {0} の応答を待機（最大 {1} 秒）" -f $Cfg.Port, $Cfg.WaitSeconds)
if (-not (Wait-RedminePort $Cfg.Port $Cfg.WaitSeconds)) {
    Write-Host ''
    Write-Ng ("ポート {0} が応答しません。" -f $Cfg.Port)
    Show-RedmineListen $distro
    $log = wsl.exe -d $distro -u root -e /bin/sh -c "tail -20 $($Cfg.RedmineRoot)/log/production.log 2>/dev/null; journalctl -u redmine -n 20 --no-pager 2>/dev/null" 2>&1
    Write-Info ($log -join "`n       ")
    Write-Info '切り分けは第II編 第12.5節・第19章を参照してください。'
    Pause-Window
    exit 1
}
Write-Host ''
Write-Ok '応答あり'

# --- ③ ブラウザ表示 ---
Write-Step ("③ ブラウザで {0} を開く" -f $Cfg.Url)
Start-Process $Cfg.Url
Write-Ok '完了'
Start-Sleep -Seconds 3
