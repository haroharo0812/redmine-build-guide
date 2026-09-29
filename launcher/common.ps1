# Redmine 学習環境（WSL）起動スクリプトの共通処理

[Console]::OutputEncoding = [Text.Encoding]::UTF8
$env:WSL_UTF8 = 1
$ErrorActionPreference = 'Continue'

. (Join-Path $PSScriptRoot 'config.ps1')

function Write-Step([string]$Text) { Write-Host "`n== $Text" -ForegroundColor Cyan }
function Write-Ok  ([string]$Text) { Write-Host "   OK  $Text" -ForegroundColor Green }
function Write-Ng  ([string]$Text) { Write-Host "   NG  $Text" -ForegroundColor Red }
function Write-Info([string]$Text) { Write-Host "       $Text" -ForegroundColor DarkGray }

function Pause-Window([string]$Text = '閉じるには Enter キーを押してください。') {
    Write-Host ''
    Read-Host $Text | Out-Null
}

# 導入済みディストリビューションの一覧
function Get-WslDistros {
    (wsl.exe -l -q) -split "`r?`n" |
        ForEach-Object { $_.Trim([char]0, ' ', "`t") } |
        Where-Object { $_ -ne '' }
}

# Redmine が入っているディストリビューションを決める
#   1) config.ps1 の Distro が存在すればそれを使う
#   2) 無ければ /opt/redmine を持つディストリビューションを探す
function Resolve-RedmineDistro {
    $all = @(Get-WslDistros)
    if ($all.Count -eq 0) {
        Write-Ng 'WSL のディストリビューションが 1 つもありません。'
        Write-Info '第II編 第5章「ディストリビューションの導入」を実施してください。'
        return $null
    }

    if ($all -contains $Cfg.Distro) { return $Cfg.Distro }

    Write-Info ("設定値のディストリビューション '{0}' は未導入です。Redmine の導入先を探します。" -f $Cfg.Distro)
    foreach ($d in ($all | Where-Object { $_ -ne 'docker-desktop' })) {
        $r = wsl.exe -d $d -u root -e /bin/sh -c "test -d $($Cfg.RedmineRoot) && echo yes || echo no" 2>$null
        if (("$r").Trim() -eq 'yes') {
            Write-Info ("'{0}' に {1} を見つけました。" -f $d, $Cfg.RedmineRoot)
            return $d
        }
    }

    Write-Ng ('Redmine（{0}）が見つかりません。' -f $Cfg.RedmineRoot)
    Write-Info '第II編 第10章「Redmine の導入（WSL 上）」までを実施してから、もう一度実行してください。'
    Write-Info ('導入済みディストリビューション: {0}' -f ($all -join ', '))
    return $null
}

# ディストリビューションを起動する（すでに起動していれば何もしない）
function Start-RedmineDistro([string]$Distro) {
    wsl.exe -d $Distro -u root -e /bin/true 2>$null | Out-Null
    $running = (wsl.exe -l --running -q) -split "`r?`n" |
        ForEach-Object { $_.Trim([char]0, ' ', "`t") }
    return ($running -contains $Distro)
}

# PostgreSQL と Redmine を起動する
function Start-RedmineServices([string]$Distro) {
    # 注意: wsl.exe へ複数行の文字列を渡すと引数が分割されるため、必ず 1 行で組み立てる
    $sh = 'if [ -d /run/systemd/system ]; then systemctl start postgresql 2>/dev/null; systemctl start redmine 2>/dev/null; echo mode=systemd; for s in postgresql redmine; do st=$(systemctl is-active $s 2>/dev/null); echo $s=${st:-unknown}; done; else service postgresql start >/dev/null 2>&1; service redmine start >/dev/null 2>&1; echo mode=service; fi'
    $out = wsl.exe -d $Distro -u root -e /bin/sh -c $sh 2>&1
    return ($out -join "`n")
}

# 指定ポートが応答するまで待つ
function Wait-RedminePort([int]$Port, [int]$TimeoutSec) {
    $sw = [Diagnostics.Stopwatch]::StartNew()
    while ($sw.Elapsed.TotalSeconds -lt $TimeoutSec) {
        $c = New-Object Net.Sockets.TcpClient
        try {
            $c.Connect('127.0.0.1', $Port)
            if ($c.Connected) { $c.Close(); return $true }
        } catch { }
        finally { $c.Dispose() }
        Start-Sleep -Seconds 2
        Write-Host '.' -NoNewline
    }
    return $false
}

# WSL 側でポートを待ち受けているプロセスを表示する（切り分け用）
function Show-RedmineListen([string]$Distro) {
    $out = wsl.exe -d $Distro -u root -e /bin/sh -c "ss -lntp 2>/dev/null | grep -E ':(3000|8080|80)\b' || echo '(待ち受けているプロセスなし)'" 2>&1
    Write-Info ($out -join "`n       ")
}
