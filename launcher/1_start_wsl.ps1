# ① WSL（Redmine 学習環境のディストリビューション）を起動する
. (Join-Path $PSScriptRoot 'common.ps1')

Write-Host '=== ① WSL の起動 ===' -ForegroundColor White

Write-Step 'WSL の状態'
wsl.exe --status
Write-Host ''
wsl.exe -l -v

$distro = Resolve-RedmineDistro
if (-not $distro) { Pause-Window; exit 1 }

Write-Step ("ディストリビューション '{0}' を起動" -f $distro)
if (Start-RedmineDistro $distro) {
    Write-Ok ("'{0}' は起動しています。" -f $distro)
    $uname = wsl.exe -d $distro -e /bin/sh -c 'uname -sr; cat /etc/os-release 2>/dev/null | grep ^PRETTY_NAME=' 2>&1
    Write-Info ($uname -join "`n       ")
} else {
    Write-Ng ("'{0}' を起動できませんでした。" -f $distro)
    Pause-Window
    exit 1
}

Write-Step 'systemd の状態'
$sysd = wsl.exe -d $distro -u root -e /bin/sh -c "if [ -d /run/systemd/system ]; then systemctl is-system-running 2>/dev/null; else echo '(systemd 無効)'; fi" 2>&1
Write-Info ($sysd -join ' ')
if (("$sysd") -match 'systemd 無効') {
    Write-Info '/etc/wsl.conf の [boot] systemd=true を設定し、wsl --shutdown 後に起動し直してください（第II編 6.3 節）。'
}

Pause-Window
