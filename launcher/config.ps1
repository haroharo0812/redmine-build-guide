# Redmine 学習環境（WSL）起動スクリプトの設定
# 第II編 RM-WSL-2026-01 の構成に合わせてある。構成を変えた場合はここを書き換える。

$Script:Cfg = [ordered]@{
    # 第II編で導入するディストリビューション名。
    # ここに無い場合は、/opt/redmine を持つディストリビューションを自動検出する。
    Distro      = 'Ubuntu-26.04'

    # Redmine の配置先（RAILS_ROOT）
    RedmineRoot = '/opt/redmine'

    # 待ち受けポート。Puma に直接つなぐ構成は 3000、
    # 第13章のように nginx を前段に置く構成にした場合は 8080 に変更する。
    Port        = 3000

    # ブラウザで開く URL
    Url         = 'http://localhost:3000/'

    # 起動を待つ最大秒数（bundle の初回起動は時間がかかる）
    WaitSeconds = 120
}
