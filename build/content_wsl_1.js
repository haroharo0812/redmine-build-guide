/* 第II編 第1章〜第10章 */
const { h2, h3, h4, p, ul, ol, pre, note, warn, table } = require("./dsl");

module.exports = [
  /* ================= 第1章 ================= */
  h2("本書の目的と使い方"),
  h3("1.1 目的"),
  p("本書は、**学習用**として、Windows 端末 1 台の中に WSL（Windows Subsystem for Linux）による Linux 環境を構築し、その上に Redmine を導入・設定・運用する手順をまとめたものである。サーバー機材を用意せずに、第I編「Linux サーバー／Redmine 構築・設定・運用手順書」の内容を実際に手を動かして確認することを目的とする。"),
  p("本書の手順で作る環境は、Windows 端末上の仮想環境であり、そのまま業務で使用することは想定していない。業務用のサーバーを構築する場合は第I編を参照すること。"),

  h3("1.2 本書と第I編の関係"),
  table({
    cols: [22, 39, 39],
    head: ["項目", "第I編（Linux サーバー）", "第II編（本書・WSL 学習環境）"],
    rows: [
      ["用途", "業務利用のサーバー構築", "学習・検証"],
      ["OS", "Ubuntu 26.04 LTS／AlmaLinux 10（実機・仮想マシン）", "WSL 2 上の Ubuntu 26.04 LTS"],
      ["公開範囲", "社内ネットワーク（HTTPS）", "原則として端末内（localhost）のみ"],
      ["TLS", "必須", "任意（本書では扱いを簡略化）"],
      ["バックアップ", "DB ダンプ＋添付の同期", "ディストリビューション全体のエクスポート"],
      ["Redmine の手順", "第8章〜第18章", "本書第10章〜第15章（第I編を参照しつつ実施）"],
    ],
  }),
  p("Redmine そのものの設定・運用（管理画面の設定、ロール設計、メール、リポジトリ連携、REST API、バックアップ、バージョンアップ）は第I編に詳述している。本書では、WSL 環境固有の事項と、学習を進めるうえで必要な最小限の手順を扱う。"),

  h3("1.3 表記規則"),
  table({
    cols: [26, 74],
    head: ["表記", "意味"],
    rows: [
      ["`PS>`", "Windows の PowerShell で実行するコマンド"],
      ["`$`", "WSL（Linux）側で一般ユーザーとして実行するコマンド"],
      ["`#`", "WSL（Linux）側で root（sudo 付き）として実行するコマンド"],
      ["【公式】", "Microsoft Learn・Redmine 公式 Wiki 等の一次情報に記載がある内容"],
      ["【実測】", "本書作成時（2026-09-22）に対象端末で実際に確認した内容"],
      ["【推奨】", "一次情報に明示がなく、本書が学習用として推奨する内容"],
    ],
  }),

  /* ================= 第2章 ================= */
  h2("WSL の基礎知識"),
  h3("2.1 WSL とは"),
  p("WSL は、Windows 上で Linux のディストリビューションを実行する仕組みである。WSL 2 では、軽量なユーティリティ仮想マシンの中で実際の Linux カーネルが動作する。従来の仮想マシン（Hyper-V の完全な VM）と比べて起動が速く、Windows のファイルシステムやコマンドと相互に行き来できる点が特徴である【公式】[18]。"),

  h3("2.2 WSL 1 と WSL 2"),
  table({
    cols: [26, 37, 37],
    head: ["観点", "WSL 1", "WSL 2"],
    rows: [
      ["実装", "Linux システムコールを Windows へ変換", "実際の Linux カーネルを軽量 VM で実行"],
      ["systemd", "非対応", "対応（`wsl.conf` で有効化）"],
      ["Linux ファイルシステムの性能", "低い", "高い"],
      ["Windows 側ファイル（/mnt/c）の性能", "高い", "低い"],
      ["ネットワーク", "Windows と同一", "既定では NAT（別アドレス）。ミラーモードも選択可"],
      ["Redmine の学習用途", "不向き（systemd が使えない）", "**こちらを使う**"],
    ],
  }),
  p("本書は WSL 2 を前提とする。systemd による常駐サービスの起動を学習内容に含めるためである。"),

  h3("2.3 WSL のアーキテクチャ上の注意点"),
  ul(
    "**すべてのディストリビューションが 1 つの仮想マシンを共有する**。`.wslconfig` のメモリ・CPU 設定は、この仮想マシン全体に対する設定である【公式】[20]",
    "ディストリビューションの実体は仮想ハードディスク（`ext4.vhdx`）である。既定の最大サイズは 1 TB（`defaultVhdSize`）【公式】[20]",
    "VHDX は一度拡張されると、Linux 側でファイルを削除しても自動では縮まない。スパース化またはコンパクション操作が必要である（第18章）",
    "Windows のファイル（`/mnt/c/...`）へのアクセスは WSL 2 では遅い。Redmine や DB のデータは Linux 側のファイルシステム（`/opt`、`/var`）に置く【推奨】",
    "既定では、一定時間アイドル状態が続くと仮想マシンが停止する（`vmIdleTimeout` の既定は 60000 ミリ秒）【公式】[20]",
  ),
  warn(
    "アイドルで仮想マシンが停止すると、systemd で起動したサービスも停止する。学習中に「しばらく放置したら Redmine につながらなくなった」という事象はこれが原因であることが多い。対処は第18章で扱う。",
  ),

  /* ================= 第3章 ================= */
  h2("対象端末の現状確認"),
  h3("3.1 確認した内容（2026-09-22 実測）"),
  p("本書の手順は、次の状態の端末で確認している【実測】。"),
  table({
    cols: [30, 70],
    head: ["項目", "値"],
    rows: [
      ["OS", "Windows 11 Pro（OS ビルド 10.0.26300.9457）"],
      ["CPU", "Intel(R) N95（4 コア）"],
      ["メモリ", "16,946,987,008 バイト（約 15.8 GB）"],
      ["C: ドライブの空き", "約 111 GB"],
      ["WSL バージョン", "2.4.11.0"],
      ["カーネル", "5.15.167.4-1"],
      ["WSLg", "1.0.65"],
      ["既定のディストリビューション", "OracleLinux_9_1（WSL 2・停止中）"],
      ["導入済みディストリビューション", "OracleLinux_9_1／AlmaLinux-9／docker-desktop（いずれも WSL 2）"],
    ],
  }),
  p("確認に使用したコマンド："),
  pre(`PS> wsl --version
PS> wsl --status
PS> wsl -l -v
PS> (Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory
PS> (Get-CimInstance Win32_Processor).Name
PS> Get-PSDrive C | Select-Object Used,Free`),
  note(
    "PowerShell で `wsl` の出力が文字化けする場合は、先に `$env:WSL_UTF8=1` と `[Console]::OutputEncoding=[Text.Encoding]::UTF8` を実行する。WSL の出力は UTF-16 系で返るため、コンソールの既定コードページでは読めないことがある【実測】。",
  ),

  h3("3.2 現状から見た留意点"),
  table({
    cols: [30, 70],
    head: ["観点", "内容"],
    rows: [
      ["WSL のバージョン", "導入済みは 2.4.11.0。2026-09-22 時点の最新は 2.7.14（2026-09-11 リリース）【実測】[21]。第4章で更新する"],
      ["既存ディストリビューション", "OracleLinux_9_1 と AlmaLinux-9 が既に存在する。学習用は**新しく Ubuntu-26.04 を追加**し、既存環境に影響を与えない"],
      ["docker-desktop", "Docker Desktop が使用するディストリビューション。**登録解除してはならない**"],
      ["既定ディストリビューション", "現在は OracleLinux_9_1。`wsl` を引数なしで起動するとこちらが立ち上がる。学習中は `-d Ubuntu-26.04` を明示するか、既定を切り替える"],
      ["メモリ", "約 16 GB。WSL 2 は既定で物理メモリの 50%（約 8 GB）まで使う。`.wslconfig` で上限を設定する（第6章）"],
      ["CPU", "4 コア。既定では全論理プロセッサが割り当てられる"],
      ["ディスク", "空き 111 GB。Redmine と PostgreSQL の学習用途であれば十分だが、VHDX の肥大化に注意（第18章）"],
    ],
  }),

  h3("3.3 事前に決めておくこと"),
  table({
    cols: [26, 74],
    head: ["項目", "本書での値"],
    rows: [
      ["ディストリビューション名", "`Ubuntu-26.04`（既定名のまま使用）"],
      ["Linux の一般ユーザー", "`devuser`（任意の名前でよい）"],
      ["Redmine の配置先", "`/opt/redmine`"],
      ["Redmine の実行ユーザー", "`redmine`"],
      ["DB", "PostgreSQL（WSL 内に同居）"],
      ["アクセス URL", "`http://localhost:3000/`（nginx を置く場合は `http://localhost:8080/`）"],
    ],
  }),

  /* ================= 第4章 ================= */
  h2("WSL の導入と更新"),
  h3("4.1 前提条件"),
  p("`wsl --install` コマンドが使えるのは、Windows 10 バージョン 2004（ビルド 19041）以降、または Windows 11 である【公式】[18]。対象端末は Windows 11 のため条件を満たす。"),

  h3("4.2 WSL が未導入の場合"),
  pre(`# 管理者として PowerShell を起動して実行する
PS> wsl --install`),
  p("このコマンドは、必要な Windows のオプション機能を有効化し、既定のディストリビューション（Ubuntu）を導入する。実行後に Windows を再起動する【公式】[18]。"),
  table({
    cols: [28, 72],
    head: ["オプション", "内容"],
    rows: [
      ["`--no-distribution`", "ディストリビューションを入れず、必要なコンポーネントのみ導入する"],
      ["`--distribution <名前>` / `-d`", "導入するディストリビューションを指定する"],
      ["`--no-launch` / `-n`", "導入後に自動起動しない"],
      ["`--web-download`", "Microsoft Store ではなくインターネットから取得する"],
      ["`--location <パス>`", "インストール先のフォルダーを指定する"],
      ["`--name <名前>`", "登録名を指定する【実測：本端末の `wsl --help`】"],
      ["`--version <1|2>`", "使用する WSL のバージョンを指定する【実測】"],
      ["`--from-file <パス>`", "ローカルのファイルからインストールする【実測】"],
      ["`--inbox`", "Microsoft Store 版ではなく Windows コンポーネントとして導入する（WSL 未導入時のみ）"],
      ["`--enable-wsl1`", "WSL 1 のサポートを有効にする（WSL 未導入時のみ）"],
    ],
  }),
  note(
    "オプションの一覧は、対象端末で `wsl --help` を実行して確認した内容と Microsoft Learn の記載を突き合わせている【実測】【公式】[19]。WSL のバージョンによって使えるオプションが異なるため、実際の端末での `wsl --help` を正とすること。",
  ),

  h3("4.3 WSL の更新（本端末で実施する作業）"),
  pre(`PS> wsl --version          # 現在: 2.4.11.0
PS> wsl --update             # 最新版へ更新
PS> wsl --shutdown           # 実行中の環境をすべて停止して反映
PS> wsl --version            # 更新後のバージョンを確認`),
  table({
    cols: [28, 72],
    head: ["コマンド", "内容"],
    rows: [
      ["`wsl --update`", "WSL 本体を最新版へ更新する"],
      ["`wsl --update --web-download`", "Microsoft Store ではなく GitHub から取得する"],
      ["`wsl --update --pre-release`", "プレリリース版を取得する（学習用でも通常は使わない）"],
      ["`wsl --status`", "既定のディストリビューション、既定のバージョン、カーネルバージョンを表示する"],
    ],
  }),
  warn(
    "`wsl --shutdown` は、**すべての**ディストリビューションと WSL の仮想マシンを即座に停止する【公式】[19]。本端末では Docker Desktop も WSL 上で動作しているため、作業中のコンテナがあれば停止することになる。実行前に他の利用状況を確認すること。",
  ),
  warn(
    "**この更新は省略できない。** WSL 2.4.11.0 のまま Ubuntu 26.04 を導入すると、ディストリビューションの導入自体は成功するが、起動時に `致命的なエラーです。 エラー コード: Wsl/Service/E_UNEXPECTED` となって一切起動しない【実測】。同じ端末で 2.7.14 へ更新し `wsl --shutdown` を実行したところ、同じイメージがそのまま起動した（カーネルも 5.15.167.4 から 6.18.33.2 へ更新される）。**Ubuntu 26.04 を使う場合は、導入前に WSL を更新すること。**",
  ),

  h3("4.4 既定のバージョンの確認"),
  pre(`PS> wsl --set-default-version 2
PS> wsl -l -v`),
  p("新規に導入するディストリビューションが WSL 2 になるよう、既定バージョンを 2 に設定しておく。既存のディストリビューションのバージョンを変更する場合は `wsl --set-version <名前> 2` を使うが、変換には時間がかかり失敗することもあるため、事前にバックアップを取ること【公式】[19]。"),

  /* ================= 第5章 ================= */
  h2("ディストリビューションの導入"),
  h3("5.1 導入可能な一覧の確認"),
  pre(`PS> wsl -l -o`),
  p("対象端末で実行した結果、Ubuntu-26.04（Ubuntu 26.04 LTS）を含む一覧が表示されることを確認している【実測】。主なものを抜粋する。"),
  table({
    cols: [34, 66],
    head: ["NAME", "FRIENDLY NAME"],
    rows: [
      ["`Ubuntu-26.04`", "Ubuntu 26.04 LTS"],
      ["`Ubuntu-24.04`", "Ubuntu 24.04 LTS"],
      ["`Ubuntu-22.04`", "Ubuntu 22.04 LTS"],
      ["`Debian`", "Debian GNU/Linux"],
      ["`AlmaLinux-10` / `AlmaLinux-9`", "AlmaLinux OS 10 / 9"],
      ["`OracleLinux_9_5` / `OracleLinux_8_10`", "Oracle Linux 9.5 / 8.10"],
      ["`FedoraLinux-44` / `FedoraLinux-43`", "Fedora Linux 44 / 43"],
      ["`SUSE-Linux-Enterprise-16.0`", "SUSE Linux Enterprise 16.0"],
      ["`openSUSE-Leap-16.0` / `openSUSE-Tumbleweed`", "openSUSE"],
      ["`archlinux` / `kali-linux`", "Arch Linux / Kali Linux"],
    ],
  }),
  note(
    "第I編では Ubuntu 26.04 LTS と AlmaLinux 10 の両方を扱ったが、本書は学習用として **Ubuntu 26.04 LTS** を使用する。RHEL 系の手順を試したい場合は `AlmaLinux-10` を導入し、第I編の AlmaLinux 側のコマンドを使用すればよい。",
  ),

  h3("5.2 Ubuntu 26.04 LTS の導入"),
  pre(`PS> wsl --install -d Ubuntu-26.04

# 途中でユーザー名とパスワードの入力を求められる
Enter new UNIX username: devuser
New password: ********
Retype new password: ********`),
  p("ここで作成するユーザーが、そのディストリビューションの既定ユーザーになる。パスワードは `sudo` の実行時に必要となるため、忘れないこと。"),
  note(
    "対話入力を避けたい場合（スクリプトから構築する場合など）は、`--no-launch` を付けて導入し、root でユーザーを作成してから `/etc/wsl.conf` の `[user] default` で既定ユーザーを指定する方法もある【実測：本書の検証環境はこの方法で構築した】。",
  ),
  pre(`PS> wsl --install -d Ubuntu-26.04 --no-launch
PS> wsl -d Ubuntu-26.04 -u root -e /bin/sh -c "useradd -m -s /bin/bash -G sudo devuser && echo devuser:<password> | chpasswd"
# このあと /etc/wsl.conf に [user] default=devuser を記述する（6.3 節）`),
  pre(`PS> wsl -l -v
  NAME               STATE           VERSION
* OracleLinux_9_1    Stopped         2
  AlmaLinux-9        Stopped         2
  docker-desktop     Stopped         2
  Ubuntu-26.04       Running         2`),

  h3("5.3 起動と既定の切り替え"),
  table({
    cols: [40, 60],
    head: ["操作", "コマンド"],
    rows: [
      ["Ubuntu-26.04 を起動する", "`PS> wsl -d Ubuntu-26.04`"],
      ["ホームディレクトリで起動する", "`PS> wsl -d Ubuntu-26.04 ~`"],
      ["既定のディストリビューションにする", "`PS> wsl --set-default Ubuntu-26.04`"],
      ["特定のユーザーで起動する", "`PS> wsl -d Ubuntu-26.04 -u root`"],
      ["1 つのコマンドだけ実行する", "`PS> wsl -d Ubuntu-26.04 -- uname -a`"],
      ["停止する", "`PS> wsl -t Ubuntu-26.04`"],
    ],
  }),
  warn(
    "既定を切り替えると、他の作業で `wsl` を引数なしで使っている場合に起動するディストリビューションが変わる。本端末では既定が OracleLinux_9_1 であるため、切り替える場合は影響を確認すること。",
  ),

  h3("5.4 導入先を指定する場合"),
  p("既定では `%LocalAppData%\\wsl` 配下に配置される（`.wslconfig` の `distributionInstallPath` で変更可能）【公式】[20]。C: ドライブの空きが少ない場合は、導入時に場所を指定する。"),
  pre(`PS> wsl --install -d Ubuntu-26.04 --name Ubuntu-Redmine --location D:\\wsl\\ubuntu-redmine`),

  h3("5.5 既定ユーザーの変更"),
  pre(`# インポートしたディストリビューションでも使える方法
PS> wsl --manage Ubuntu-26.04 --set-default-user devuser

# または /etc/wsl.conf に記述（第6章）
[user]
default=devuser`),
  note(
    "`<配布名> config --default-user <ユーザー>` という形式（例: `ubuntu config --default-user devuser`）もあるが、**インポートしたディストリビューションでは使えない**【公式】[19]。`wsl --manage` か `wsl.conf` を使うほうが確実である。",
  ),

  /* ================= 第6章 ================= */
  h2("WSL の設定"),
  h3("6.1 2 つの設定ファイル"),
  table({
    cols: [20, 40, 40],
    head: ["観点", "`.wslconfig`", "`wsl.conf`"],
    rows: [
      ["適用範囲", "WSL 全体（仮想マシン）", "ディストリビューション単位"],
      ["場所", "`%UserProfile%\\.wslconfig`（Windows 側）", "`/etc/wsl.conf`（Linux 側）"],
      ["設定対象", "メモリ、CPU、ネットワーク方式、カーネル 等", "systemd、マウント、ホスト名、既定ユーザー 等"],
      ["対象バージョン", "WSL 2 のみ", "WSL 1／WSL 2 の両方"],
    ],
  }),
  p("上記は Microsoft Learn の記載による【公式】[20]。"),
  warn(
    "**8 秒ルール**：設定を変更しても、対象のディストリビューションが完全に停止してから再起動しないと反映されない。シェルを閉じてから概ね 8 秒待つ必要がある。確実に反映するには `wsl --shutdown` を実行してから起動し直す【公式】[20]。",
  ),

  h3("6.2 wsl.conf の設定項目"),
  h4("[boot] セクション（Windows 11／Server 2022 以降）"),
  table({
    cols: [22, 14, 14, 50],
    head: ["キー", "型", "既定", "内容"],
    rows: [
      ["`systemd`", "真偽値", "`false`", "systemd を init プロセスとして使う。WSL 2 のみ"],
      ["`command`", "文字列", "なし", "起動時に root で実行するコマンド"],
      ["`initTimeout`", "数値", "`10000`", "systemd の初期化を待つミリ秒"],
      ["`protectBinfmt`", "真偽値", "`true`", "systemd 有効時に WSL が systemd ユニットを生成しないようにする"],
    ],
  }),
  h4("[automount] セクション"),
  table({
    cols: [22, 14, 14, 50],
    head: ["キー", "型", "既定", "内容"],
    rows: [
      ["`enabled`", "真偽値", "`true`", "Windows の固定ドライブを `/mnt` 配下に自動マウントする"],
      ["`mountFsTab`", "真偽値", "`true`", "起動時に `/etc/fstab` を処理する"],
      ["`root`", "文字列", "`/mnt/`", "自動マウント先のディレクトリ"],
      ["`options`", "文字列", "なし", "DrvFs のマウントオプション（`uid` `gid` `umask` `fmask` `dmask` `metadata` `case`）"],
      ["`ldconfig`", "真偽値", "`true`", "Windows 提供の GPU ライブラリをリンカの検索パスに加える"],
      ["`cgroups`", "文字列", "`v2`", "マウントする cgroup 階層（`v1`／`v2`）"],
    ],
  }),
  h4("[network] セクション"),
  table({
    cols: [22, 14, 14, 50],
    head: ["キー", "型", "既定", "内容"],
    rows: [
      ["`generateHosts`", "真偽値", "`true`", "`/etc/hosts` を自動生成する"],
      ["`generateResolvConf`", "真偽値", "`true`", "`/etc/resolv.conf` を自動生成する"],
      ["`hostname`", "文字列", "Windows のホスト名", "ディストリビューションのホスト名"],
    ],
  }),
  h4("[interop]／[user]／[gpu]／[time] セクション"),
  table({
    cols: [22, 14, 14, 50],
    head: ["キー", "型", "既定", "内容"],
    rows: [
      ["`interop.enabled`", "真偽値", "`true`", "Windows の実行ファイルを起動できるようにする"],
      ["`interop.appendWindowsPath`", "真偽値", "`true`", "Windows の PATH を `$PATH` に追加する"],
      ["`user.default`", "文字列", "初回作成ユーザー", "既定のログインユーザー"],
      ["`gpu.enabled`", "真偽値", "`true`", "GPU へのアクセスを許可する"],
      ["`gpu.appendLibPath`", "真偽値", "`true`", "`/usr/lib/wsl/lib` を `$PATH` に追加する"],
      ["`time.useWindowsTimezone`", "真偽値", "`true`", "Windows のタイムゾーンに同期する"],
    ],
  }),

  h3("6.3 本書で使用する wsl.conf"),
  pre(`# WSL 側で編集する: sudo vi /etc/wsl.conf
[boot]
systemd=true

[network]
hostname=redmine-lab
generateResolvConf=true

[user]
default=devuser

[interop]
enabled=true
appendWindowsPath=true

[automount]
enabled=true
options="metadata"`),
  pre(`PS> wsl --shutdown
PS> wsl -d Ubuntu-26.04
$ systemctl list-unit-files --type=service | head     # systemd が動いていることの確認
$ hostname`),
  note(
    "`options=\"metadata\"` を付けると、`/mnt/c` 配下の Windows ファイルに Linux のパーミッション情報を保持できる。学習中に Windows 側のファイルを `chmod` したい場面で有効である【公式】[20]。",
  ),

  h3("6.4 .wslconfig の主な設定項目"),
  p("`[wsl2]` セクションの主な項目を示す（Microsoft Learn の一覧から、学習環境で使用頻度が高いものを抜粋）【公式】[20]。"),
  table({
    cols: [24, 20, 56],
    head: ["キー", "既定", "内容"],
    rows: [
      ["`memory`", "物理メモリの 50%", "仮想マシンに割り当てるメモリの上限。`8GB` のように単位付きで書く"],
      ["`processors`", "論理プロセッサ数と同じ", "割り当てる論理プロセッサ数"],
      ["`swap`", "メモリの 25%", "スワップ領域のサイズ。`0` で無効"],
      ["`swapFile`", "`%Temp%\\swap.vhdx`", "スワップ用 VHD のパス"],
      ["`localhostForwarding`", "`true`", "WSL 内でリッスンしているポートを Windows 側の `localhost:ポート` で接続できるようにする（`networkingMode=mirrored` では無視される）"],
      ["`networkingMode`", "`NAT`", "`none`／`nat`／`mirrored`／`consomme`／`bridged`（非推奨）"],
      ["`firewall`", "`true`", "Windows ファイアウォールの規則を WSL の通信にも適用する"],
      ["`dnsTunneling`", "`true`", "DNS 要求の Windows 側への委譲方式"],
      ["`autoProxy`", "`true`", "Windows の HTTP プロキシ設定を WSL に適用する"],
      ["`vmIdleTimeout`", "`60000`", "仮想マシンがアイドル状態のまま停止するまでのミリ秒（Windows 11 のみ）"],
      ["`defaultVhdSize`", "1 TB", "新規ディストリビューションの VHD の最大サイズ"],
      ["`nestedVirtualization`", "`true`", "WSL 内でのネスト仮想化（Windows 11 のみ）"],
      ["`guiApplications`", "`true`", "GUI アプリケーション（WSLg）の使用可否"],
      ["`debugConsole`", "`false`", "起動時に dmesg を表示するコンソールを開く（Windows 11 のみ）"],
      ["`gpuSupport`", "`true`", "GPU サポート"],
      ["`kernel` / `kernelModules`", "同梱のもの", "カスタムカーネル・モジュール VHD の絶対パス"],
      ["`kernelCommandLine`", "なし", "カーネルへ渡す追加パラメータ"],
      ["`safeMode`", "`false`", "多くの機能を無効にした復旧用モード（Windows 11・WSL 0.66.2 以降）"],
    ],
  }),
  h4("[general] セクション"),
  table({
    cols: [26, 20, 54],
    head: ["キー", "既定", "内容"],
    rows: [
      ["`instanceIdleTimeout`", "`15000`", "ディストリビューションが停止するまでのアイドル時間（ミリ秒）。`-1` で自動停止を無効化"],
      ["`distributionInstallPath`", "`%LocalAppData%\\wsl`", "新規ディストリビューションの既定の配置先"],
    ],
  }),
  h4("[experimental] セクション"),
  table({
    cols: [26, 20, 54],
    head: ["キー", "既定", "内容"],
    rows: [
      ["`autoMemoryReclaim`", "`dropCache`", "キャッシュメモリの回収方式（`disabled`／`gradual`／`dropCache`）"],
      ["`sparseVhd`", "`false`", "新規作成する VHD をスパースにし、ディスク領域を自動で解放できるようにする"],
      ["`hostAddressLoopback`", "`false`", "ミラーモード時に、ホストに割り当てられた IP アドレスでコンテナ⇔ホスト間の通信を許可する"],
      ["`ignoredPorts`", "なし", "ミラーモード時に、Windows 側で使用中でも Linux 側でバインドを許可するポート"],
      ["`dnsTunnelingIpAddress`", "`10.255.255.254`", "DNS トンネリング時に `resolv.conf` に設定されるネームサーバー"],
      ["`bestEffortDnsParsing`", "`false`", "解釈できないレコードを無視して DNS を解決する"],
      ["`initialAutoProxyTimeout`", "`1000`", "プロキシ情報の取得を待つミリ秒"],
    ],
  }),

  h3("6.5 本端末向けの .wslconfig"),
  p("メモリ 16 GB・4 コアという実測値（第3章）に基づく設定例を示す【推奨】。"),
  pre(`# %UserProfile%\\.wslconfig （メモ帳などで新規作成）
[wsl2]
memory=8GB
processors=4
swap=2GB
localhostForwarding=true
nestedVirtualization=false

[experimental]
autoMemoryReclaim=gradual
sparseVhd=true`),
  pre(`PS> wsl --shutdown
PS> wsl -d Ubuntu-26.04
$ free -h
$ nproc`),
  table({
    cols: [24, 76],
    head: ["設定", "本端末での考え方"],
    rows: [
      ["`memory=8GB`", "既定でも約 8 GB（物理の 50%）だが、明示しておくと Windows 側の余裕を確保しやすい。Redmine＋PostgreSQL の学習には十分"],
      ["`processors=4`", "全コアを割り当てる。`bundle install` のビルドが速くなる。Windows 側の操作が重い場合は 2〜3 に下げる"],
      ["`swap=2GB`", "`bundle install` 時のメモリ不足に備える"],
      ["`nestedVirtualization=false`", "学習用途では不要。無効にして負荷を下げる。WSL 内で仮想化を使う場合は既定（true）のままにする"],
      ["`autoMemoryReclaim=gradual`", "使わなくなったキャッシュメモリを徐々に Windows へ返す"],
      ["`sparseVhd=true`", "以後に作成する VHD をスパースにし、ディスク使用量の増加を抑える"],
    ],
  }),
  warn(
    "`.wslconfig` はすべてのディストリビューションに影響する。本端末では Docker Desktop も WSL 上で動作しているため、`memory` や `processors` を絞りすぎるとコンテナの動作に影響する可能性がある。",
  ),
  note(
    "Microsoft Learn には、`.wslconfig` を直接編集するのではなく、スタートメニューの「WSL Settings」から設定することが推奨される旨の記載がある【公式】[20]。GUI で設定しても、結果は同じファイルに書き込まれる。",
  ),

  /* ================= 第7章 ================= */
  h2("Linux 側の初期設定"),
  h3("7.1 パッケージの更新"),
  pre(`$ sudo apt update
$ sudo apt -y upgrade
$ lsb_release -a`),

  h3("7.2 タイムゾーンとロケール"),
  pre(`$ sudo timedatectl set-timezone Asia/Tokyo    # systemd 有効時
$ date

$ sudo apt install -y language-pack-ja
$ sudo update-locale LANG=ja_JP.UTF-8
# 反映は再ログイン後（wsl -t Ubuntu-26.04 → 再起動）`),
  note(
    "`wsl.conf` の `[time] useWindowsTimezone=true`（既定）により、Windows のタイムゾーンが引き継がれる。Windows 側が日本時間であれば `timedatectl` の設定は不要な場合もある【公式】[20]。",
  ),

  h3("7.3 systemd の動作確認"),
  pre(`$ systemctl is-system-running
running

$ systemctl list-units --type=service --state=running`),
  warn(
    "`systemctl` が「System has not been booted with systemd」と返す場合は、`/etc/wsl.conf` の `[boot] systemd=true` が反映されていない。`wsl --shutdown` を実行してから再度起動すること（8 秒ルール）【公式】[20]。",
  ),

  h3("7.4 学習用のディレクトリ方針"),
  ul(
    "Redmine・PostgreSQL のデータは **Linux 側のファイルシステム**（`/opt`、`/var`）に置く。`/mnt/c` 配下に置くと性能が大きく低下する【公式：WSL 2 の既知の特性】",
    "Windows 側のエディタで Linux のファイルを編集する場合は、エクスプローラーで `\\\\wsl$\\Ubuntu-26.04\\opt\\redmine` のように開く（または VS Code の WSL 接続を使う）",
    "Linux から Windows のファイルを参照する場合は `/mnt/c/Users/<ユーザー名>/...`",
  ),

  h3("7.5 作業用ツールの導入"),
  pre(`$ sudo apt install -y vim git curl wget unzip tree net-tools`),

  /* ================= 第8章 ================= */
  h2("PostgreSQL の導入（WSL 上）"),
  h3("8.1 インストール"),
  pre(`$ sudo apt install -y postgresql postgresql-contrib
$ psql --version
$ sudo systemctl status postgresql`),
  p("Ubuntu 26.04 LTS の標準リポジトリでは PostgreSQL 18 が提供される【実測】[22]。Redmine 7.0 の要件は PostgreSQL 14 以上であり、条件を満たす【公式】[2]。"),

  h3("8.2 起動と自動起動"),
  pre(`$ sudo systemctl enable --now postgresql
$ sudo systemctl is-enabled postgresql
$ pg_lsclusters
Ver Cluster Port Status Owner    Data directory              Log file
18  main    5433 online postgres /var/lib/postgresql/18/main ...`),
  warn(
    "**ポート番号を必ず pg_lsclusters で確認すること。** WSL 2 は導入済みのすべてのディストリビューションで**1 つの仮想マシン・1 つのネットワーク名前空間を共有する**ため、他のディストリビューションで PostgreSQL が動いていると 5432 が使用済みとなり、新しいクラスタは **5433** で作成される【実測：本端末では起動中の別ディストリビューションの PostgreSQL が 5432 を占有していた】。この場合、`postgresql.conf` の `port` を 5432 に書き換えても `Address already in use` で起動できない。**割り当てられたポートをそのまま使い、database.yml の port をその値に合わせること。**",
  ),
  p("Windows 側から見ると、他ディストリビューションの待ち受けは `wslrelay` というプロセスが `127.0.0.1:5432` で中継している。次のコマンドで確認できる【実測】。"),
  pre(`PS> Get-NetTCPConnection -LocalPort 5432 -State Listen |
      Select-Object LocalAddress,LocalPort,OwningProcess
PS> wsl -l --running -v        # どのディストリビューションが動いているか`),
  note(
    "systemd を有効にしていない場合（`[boot] systemd=true` を設定していない場合）は、`sudo service postgresql start` で起動する。本書は systemd を有効にする前提で進める。",
  ),

  h3("8.3 データベースとロールの作成"),
  pre(`$ sudo -u postgres psql
postgres=# CREATE ROLE redmine LOGIN ENCRYPTED PASSWORD 'redminepass' NOINHERIT;
postgres=# CREATE DATABASE redmine WITH ENCODING='UTF8' OWNER=redmine
           LC_COLLATE='C' LC_CTYPE='C' TEMPLATE=template0;
postgres=# \\l
postgres=# \\q`),
  warn(
    "上記のパスワードは学習用の例である。学習環境であっても、端末を他者と共有する場合は推測しにくい値にすること。",
  ),

  h3("8.4 接続認証と確認"),
  pre(`$ sudo -u postgres psql -c "SHOW hba_file;"
 /etc/postgresql/18/main/pg_hba.conf

$ sudo vi /etc/postgresql/18/main/pg_hba.conf
# 以下を追加
host    redmine    redmine    127.0.0.1/32    scram-sha-256
host    redmine    redmine    ::1/128         scram-sha-256

$ sudo systemctl reload postgresql
$ PGPASSWORD=redminepass psql -h 127.0.0.1 -p 5433 -U redmine -d redmine \\
    -c "SELECT current_user, current_database();"`),

  /* ================= 第9章 ================= */
  h2("Ruby 実行環境の準備（WSL 上）"),
  h3("9.1 必要なパッケージ"),
  pre(`$ sudo apt install -y build-essential ruby ruby-dev libyaml-dev zlib1g-dev \\
    libxml2-dev libxslt1-dev libpq-dev libffi-dev pkg-config \\
    imagemagick libmagickwand-dev ghostscript fonts-ipafont
$ ruby -v
$ gem -v`),
  p("Ubuntu 26.04 LTS の `ruby-full` は Ruby 3.3 系である【実測】[22]。Redmine 7.0 の対応範囲（3.2〜4.0）に収まる【公式】[2]。"),

  h3("9.2 bundler"),
  pre(`$ sudo gem install bundler --no-document
$ bundler -v`),

  h3("9.3 学習の発展：rbenv を使う場合"),
  p("Ruby のバージョンを切り替えて試したい場合は、第I編 7.3 節と同じ手順で rbenv を導入できる。WSL でも手順に違いはない。"),
  pre(`$ git clone https://github.com/rbenv/rbenv.git ~/.rbenv
$ git clone https://github.com/rbenv/ruby-build.git ~/.rbenv/plugins/ruby-build
$ echo 'export PATH="$HOME/.rbenv/bin:$PATH"' >> ~/.bashrc
$ echo 'eval "$(rbenv init - bash)"' >> ~/.bashrc
$ exec $SHELL -l
$ rbenv install -l | tail
$ rbenv install 3.3.10 && rbenv global 3.3.10`),
  note(
    "rbenv のビルドは、本端末の CPU（Intel N95）では 10 分以上かかる場合がある。学習の本筋を先に進めたい場合は、まず apt の Ruby で Redmine を動かし、rbenv は後から試すとよい【推奨】。",
  ),

  /* ================= 第10章 ================= */
  h2("Redmine の導入（WSL 上）"),
  h3("10.1 実行ユーザーの作成と配置"),
  pre(`$ sudo useradd -r -m -d /opt/redmine -s /bin/bash redmine

$ cd /tmp
$ curl -LO https://www.redmine.org/releases/redmine-7.0.1.tar.gz
$ tar xzf redmine-7.0.1.tar.gz
$ sudo rsync -a /tmp/redmine-7.0.1/ /opt/redmine/
$ sudo chown -R redmine:redmine /opt/redmine`),
  note(
    "バージョン番号は導入時点の最新安定版に読み替えること。2026-09-22 時点の最新は 7.0.1（2026-08-26 リリース）である【公式】[1]。",
  ),

  h3("10.2 database.yml"),
  pre(`$ sudo -u redmine -H bash
redmine$ cd /opt/redmine
redmine$ cp config/database.yml.example config/database.yml
redmine$ vi config/database.yml`),
  pre(`production:
  adapter: postgresql
  database: redmine
  host: 127.0.0.1
  port: 5433          # ← 8.2 節の pg_lsclusters で確認した実際のポートを書く
  username: redmine
  password: "redminepass"
  encoding: utf8
  pool: 16`),
  note(
    "ポートは 8.2 節で確認した値に合わせる。他のディストリビューションが 5432 を使っていない環境であれば 5432 になる。",
  ),
  pre(`redmine$ chmod 600 config/database.yml`),

  h3("10.3 Gemfile.local（puma の追加）"),
  p("第I編 8.4 節と同じ理由で、本番モードで Puma を使うには `Gemfile.local` が必要である。Redmine 7.0 の Gemfile では `puma` が test グループにあるためである【実測】[14]。"),
  pre(`redmine$ cat > /opt/redmine/Gemfile.local <<'EOF'
gem "puma"
EOF`),
  warn(
    "バージョンは指定しないこと。本体 Gemfile の `gem 'puma'`（>= 0）と要求が食い違い、`You cannot specify the same gem twice with different version requirements` で Bundler が停止する。詳細と再現時のメッセージは第I編 8.4 節を参照【実測】。",
  ),

  h3("10.4 gem のインストールと初期化"),
  pre(`redmine$ cd /opt/redmine
redmine$ bundle config set --local without 'development test'
redmine$ bundle config set --local path vendor/bundle
redmine$ bundle install
redmine$ bundle exec rake generate_secret_token
redmine$ RAILS_ENV=production bundle exec rake db:migrate
redmine$ RAILS_ENV=production REDMINE_LANG=ja bundle exec rake redmine:load_default_data
redmine$ mkdir -p tmp/pdf tmp/pids public/plugin_assets
redmine$ RAILS_ENV=production bundle exec rails assets:precompile`),
  warn(
    "`bundle config set --local path vendor/bundle` は省略できない。省略すると gem がシステム共有の `/var/lib/gems/<ruby版数>` に入ろうとし、redmine ユーザーの権限では `Bundler::PermissionError` で失敗する【実測】。詳細は第I編 8.5 節を参照。",
  ),
  warn(
    "`bundle install` は本端末の CPU ではそれなりに時間がかかる。ネイティブ拡張のビルドでエラーが出た場合は、9.1 節の開発パッケージが不足していないか確認すること。",
  ),

  h3("10.5 起動確認"),
  pre(`redmine$ RAILS_ENV=production bundle exec rails server -b 0.0.0.0 -p 3000`),
  p("Windows 側のブラウザで `http://localhost:3000/` を開き、ログイン画面が表示されることを確認する。初期アカウントは `admin` / `admin` である。"),
  note(
    "WSL 2 の既定（NAT モード）では、`localhostForwarding=true`（既定）により、WSL 内で待ち受けているポートに Windows 側から `localhost` で接続できる【公式】[20]。接続できない場合は第12章を参照すること。",
  ),
  p("確認できたら Ctrl+C で停止する。第11章で常駐化する。"),
];
