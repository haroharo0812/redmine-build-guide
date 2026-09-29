# ③ 既定の Web ブラウザで Redmine を開く
. (Join-Path $PSScriptRoot 'common.ps1')

Write-Host '=== ③ ブラウザで Redmine を開く ===' -ForegroundColor White

Write-Step ("ポート {0} の応答を確認" -f $Cfg.Port)
if (-not (Wait-RedminePort $Cfg.Port 5)) {
    Write-Host ''
    Write-Ng ("ポート {0} が応答しません。先に「② Redmine起動」を実行してください。" -f $Cfg.Port)
    Pause-Window
    exit 1
}
Write-Host ''
Write-Ok '応答あり'

Write-Step ("{0} を開きます" -f $Cfg.Url)
Start-Process $Cfg.Url
Write-Ok '初期アカウントは admin（第II編 15.1 節でパスワードを変更すること）'
Start-Sleep -Seconds 2
