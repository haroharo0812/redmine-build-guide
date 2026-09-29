/* 第II編 第11章〜第20章 */
const { h2, h3, h4, p, ul, ol, pre, note, warn, table } = require("./dsl");

module.exports = [
  /* ================= 第11章 ================= */
  h2("Puma と systemd による常駐化"),
  h3("11.1 puma.rb の作成"),
  pre(`redmine$ vi /opt/redmine/config/puma.rb`),
  pre(`directory "/opt/redmine"
environment "production"

# 学習環境では Windows 側のブラウザから直接つなぐため 0.0.0.0 で待ち受ける
bind "tcp://0.0.0.0:3000"

workers 1                 # 学習用途では 1 で十分
threads 2, 8

pidfile    "/opt/redmine/tmp/pids/puma.pid"
state_path "/opt/redmine/tmp/pids/puma.state"

stdout_redirect "/opt/redmine/log/puma_access.log",
                "/opt/redmine/log/puma_error.log", true`),
  note(
    "第I編（業務サーバー）では、nginx を前段に置いて Puma は `127.0.0.1` のみで待ち受ける構成にしている。本書は学習用のため、nginx を置かずに直接接続する構成から始める。nginx を試す場合は第13章を参照すること。",
  ),

  h3("11.2 systemd ユニット"),
  pre(`$ sudo vi /etc/systemd/system/redmine.service`),
  pre(`[Unit]
Description=Redmine (Puma) for WSL learning environment
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
Type=simple
User=redmine
Group=redmine
WorkingDirectory=/opt/redmine
Environment=RAILS_ENV=production
ExecStart=/usr/bin/bundle exec puma -C /opt/redmine/config/puma.rb
Restart=on-failure
RestartSec=10
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target`),
  pre(`$ sudo systemctl daemon-reload
$ sudo systemctl enable --now redmine
$ sudo systemctl status redmine --no-pager
$ curl -I http://127.0.0.1:3000/`),
  warn(
    "`ExecStart` のパスは `command -v bundle` の実測値に合わせること。**本書の手順（apt の Ruby ＋ gem install bundler）では /usr/local/bin/bundle になる**【実測】。`/usr/bin/bundle` のままだと `status=203/EXEC` で起動に失敗する。rbenv の場合は `/home/<ユーザー>/.rbenv/shims/bundle` を指定する（systemd からは `.bashrc` が読み込まれないため、必ず絶対パスで書く）。",
  ),
  pre(`$ command -v bundle
/usr/local/bin/bundle
$ sudo sed -i "s#ExecStart=/usr/bin/bundle#ExecStart=/usr/local/bin/bundle#" \\
    /etc/systemd/system/redmine.service
$ sudo systemctl daemon-reload`),

  h3("11.3 WSL 起動時の自動起動"),
  p("`systemctl enable` により、そのディストリビューションが起動したときに Redmine も起動する。ただし WSL のディストリビューションは、シェルを開く・`wsl` コマンドを実行するなどの契機がないと起動しない点に注意する。"),
  table({
    cols: [36, 64],
    head: ["やりたいこと", "方法"],
    rows: [
      ["ディストリビューション起動時に Redmine も起動", "`systemctl enable redmine`（本節の手順）"],
      ["Windows にログオンしたら自動で立ち上げる", "タスクスケジューラに「ログオン時」トリガーで `wsl.exe -d Ubuntu-26.04 -u root -e /bin/true` を登録する【推奨】"],
      ["アイドルで落ちないようにする", "`.wslconfig` の `[wsl2] vmIdleTimeout` と `[general] instanceIdleTimeout` を調整する（第18章）"],
    ],
  }),
  pre(`# タスクスケジューラへ登録する例（管理者の PowerShell）
PS> $action  = New-ScheduledTaskAction -Execute "wsl.exe" -Argument "-d Ubuntu-26.04 -u root -e /bin/true"
PS> $trigger = New-ScheduledTaskTrigger -AtLogOn
PS> Register-ScheduledTask -TaskName "Start-WSL-Redmine" -Action $action -Trigger $trigger -RunLevel Limited`),
  note(
    "上記はログオン時にディストリビューションを起動するだけのタスクである。起動さえすれば systemd が Redmine と PostgreSQL を立ち上げる。",
  ),

  /* ================= 第12章 ================= */
  h2("Windows からのアクセスとネットワーク"),
  h3("12.1 既定（NAT モード）での接続"),
  p("WSL 2 の既定のネットワーク方式は NAT である。`localhostForwarding`（既定 `true`）により、WSL 内でワイルドカードまたは localhost にバインドされたポートへ、Windows 側から `localhost:ポート` で接続できる【公式】[20]。"),
  pre(`# Windows 側のブラウザ
http://localhost:3000/

# PowerShell からの確認
PS> curl.exe -I http://localhost:3000/
PS> Test-NetConnection -ComputerName localhost -Port 3000`),

  h3("12.2 IP アドレスの確認"),
  pre(`# WSL 側の IP アドレス（Windows から見た WSL 2 の VM のアドレス）
PS> wsl hostname -I

# WSL から見た Windows のアドレス
$ ip route show | grep -i default | awk '{ print $3}'`),
  p("上記は Microsoft Learn が示す確認方法である【公式】[19]。NAT モードでは WSL の IP アドレスは起動のたびに変わりうるため、固定値として扱わないこと。"),

  h3("12.3 ミラーモード"),
  p("`networkingMode=mirrored` にすると、WSL は Windows のネットワークインターフェイスを写した構成になり、`localhost` の扱いが単純になる。Windows 11 22H2 以降で利用できる【公式】[20]。"),
  pre(`# %UserProfile%\\.wslconfig
[wsl2]
networkingMode=mirrored

[experimental]
hostAddressLoopback=true
ignoredPorts=3000`),
  table({
    cols: [26, 74],
    head: ["設定", "内容"],
    rows: [
      ["`networkingMode=mirrored`", "Windows のネットワークをミラーする。`localhostForwarding` は無視される"],
      ["`hostAddressLoopback=true`", "ホストに割り当てられた IP アドレスでコンテナ⇔ホスト間の通信を許可する（127.0.0.1 は常に使用可能）"],
      ["`ignoredPorts`", "Windows 側で使用中のポートでも Linux 側でのバインドを許可する。カンマ区切りで指定"],
      ["`firewall=true`（既定）", "Windows ファイアウォールの規則を WSL の通信にも適用する"],
    ],
  }),
  warn(
    "ミラーモードは、Docker Desktop や VPN クライアントなど、ネットワークに関わる他のソフトウェアの挙動に影響することがある。本端末には Docker Desktop が導入されているため、切り替える場合は動作を確認すること【推奨】。",
  ),

  h3("12.4 同一 LAN 上の別 PC からアクセスする場合"),
  p("学習の一環として、別の端末から接続して動作を確かめたい場合がある。NAT モードでは、Windows 側でポートの転送とファイアウォールの許可が必要になる。"),
  pre(`# 管理者の PowerShell
PS> $wslIp = (wsl hostname -I).Trim().Split(" ")[0]
PS> netsh interface portproxy add v4tov4 listenport=3000 listenaddress=0.0.0.0 connectport=3000 connectaddress=$wslIp
PS> New-NetFirewallRule -DisplayName "WSL Redmine 3000" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000

# 設定の確認・削除
PS> netsh interface portproxy show v4tov4
PS> netsh interface portproxy delete v4tov4 listenport=3000 listenaddress=0.0.0.0`),
  warn(
    "WSL の IP アドレスは再起動で変わるため、`portproxy` の設定はその都度やり直しが必要になる。また、学習用の環境を LAN に公開することは、初期パスワードのまま運用するなどの危険を伴う。**必要な場合に限り、確認後すぐに設定を削除すること**【推奨】。",
  ),

  h3("12.5 接続できないときの確認順序"),
  ol(
    "WSL 側でプロセスが待ち受けているか: `ss -lntp | grep 3000`",
    "WSL 側から接続できるか: `curl -I http://127.0.0.1:3000/`",
    "Windows 側から接続できるか: `curl.exe -I http://localhost:3000/`",
    "バインドアドレスが `127.0.0.1` のみになっていないか（Windows から接続する場合は `0.0.0.0` にする）",
    "`.wslconfig` の `localhostForwarding` が `false` になっていないか",
    "Windows ファイアウォールが該当ポートを遮断していないか（`firewall=true` の場合）",
    "`wsl --shutdown` 後に再起動して再確認する",
  ),

  /* ================= 第13章 ================= */
  h2("nginx を前段に置く（任意）"),
  h3("13.1 目的"),
  p("第I編の構成（nginx がリバースプロキシとして前段に立つ）を学習環境でも再現したい場合の手順である。静的ファイルの配信、`client_max_body_size`、プロキシヘッダーの挙動を確認できる。"),

  h3("13.2 設定"),
  pre(`$ sudo apt install -y nginx
$ sudo vi /etc/nginx/sites-available/redmine.conf`),
  pre(`upstream redmine_puma {
    server 127.0.0.1:3000 fail_timeout=0;
}

server {
    listen 8080;
    server_name localhost;

    root /opt/redmine/public;
    client_max_body_size 100m;

    location / {
        try_files $uri @redmine;
    }

    location @redmine {
        proxy_pass http://redmine_puma;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_redirect off;
    }
}`),
  pre(`$ sudo ln -s /etc/nginx/sites-available/redmine.conf /etc/nginx/sites-enabled/redmine.conf
$ sudo rm -f /etc/nginx/sites-enabled/default
$ sudo nginx -t
$ sudo systemctl enable --now nginx

# puma.rb の bind を 127.0.0.1 に戻してから
$ sudo systemctl restart redmine
# Windows 側のブラウザで http://localhost:8080/ を開く`),
  note(
    "80 番ポートは Windows 側の他のソフトウェアが使用している場合があるため、学習環境では 8080 を使っている。HTTPS を試す場合は、自己署名証明書を作成して第I編 10.1 節の設定を移植する。ブラウザには証明書の警告が出る。",
  ),

  /* ================= 第14章 ================= */
  h2("メール送信の確認環境"),
  h3("14.1 学習環境での方針"),
  p("Redmine の通知メールの挙動を確認したいが、学習用の端末から実際の SMTP サーバーへ送信するのは適切でない。次のいずれかを選ぶ。"),
  table({
    cols: [26, 74],
    head: ["方針", "内容"],
    rows: [
      ["通知を使わない", "`configuration.yml` の送信設定を行わない。メール送信を伴う操作でエラーになるが、それ以外の機能は学習できる"],
      ["ダミーの SMTP 受信ツールを使う", "端末内に SMTP を待ち受けるツールを起動し、送信されたメールを画面で確認する（本章の方法）"],
      ["社内の検証用 SMTP を使う", "許可が得られる場合。第I編 11.3 節と同じ設定を行う"],
    ],
  }),

  h3("14.2 ダミー SMTP を使う構成"),
  p("開発用のメール受信ツール（Mailpit、MailHog など）を WSL 内で起動し、Redmine の送信先をそこに向ける。多くのツールは SMTP を 1025 番、確認用の Web 画面を 8025 番で待ち受ける構成を既定としている。導入方法とポート番号は、使用するツールの公式の案内で確認すること【推奨：要確認】。"),
  pre(`# Redmine 側の設定（/opt/redmine/config/configuration.yml）
default:
  email_delivery:
    delivery_method: :smtp
    smtp_settings:
      address: "127.0.0.1"
      port: 1025
      domain: "localhost"`),
  pre(`$ sudo systemctl restart redmine
# 管理 → 設定 → メール通知 → 「テストメールを送信」
# ダミー SMTP の Web 画面（例: http://localhost:8025/）で受信を確認する`),
  note(
    "この構成では、メールは端末の外へ出ない。通知の本文・件名・宛先の組み立てや、［メール通知］設定の効果を安全に確認できる。",
  ),

  /* ================= 第15章 ================= */
  h2("Redmine の初期設定と学習用データ"),
  h3("15.1 最初に行う設定"),
  ol(
    "`admin` / `admin` でログインし、パスワードを変更する。",
    "［個人設定］で言語を日本語にし、メールアドレスを設定する（7.0 の初期値は `admin@dummy.invalid`）【公式】[3]。",
    "［管理］→［設定］→［全般］で「ホスト名とパス」を `localhost:3000`（nginx 経由なら `localhost:8080`）にする。",
    "［表示］で既定の言語を日本語、日付形式を `yyyy/mm/dd` などに設定する。",
    "［認証］で「認証が必要」を有効にする（学習でも、業務環境と同じ挙動を確認するため）。",
  ),
  note(
    "各設定項目の意味は第I編 第12章にまとめている。本書ではどれを触るかだけを示す。",
  ),

  h3("15.2 学習用プロジェクトの作成"),
  ol(
    "［プロジェクト］→［新しいプロジェクト］で、名称「学習用プロジェクト」、識別子 `training` を作成する。",
    "モジュールは、チケットトラッキング・作業時間管理・Wiki・文書・ガントチャート・カレンダーを有効にする。",
    "［設定］→［バージョン］で `v1.0`・`v1.1` を作成する。",
    "［設定］→［チケットのカテゴリ］で「設計」「実装」「テスト」を作成する。",
  ),

  h3("15.3 ユーザーとロールの練習"),
  ol(
    "［管理］→［ユーザー］で `user01`（メンバー役）と `user02`（参照者役）を作成する。",
    "［管理］→［ロールと権限］で、第I編 14.3 節のロール設計例（PM／メンバー／参照者／外部協力者）を再現する。",
    "プロジェクトの［設定］→［メンバー］で、各ユーザーにロールを割り当てる。",
    "`user01`・`user02` でログインし直し、見え方と操作可否の違いを確認する。",
  ),
  note(
    "同時に複数ユーザーで試すときは、ブラウザのプライベートウィンドウや別のブラウザを使うと、ログインし直す手間が省ける。",
  ),

  h3("15.4 サンプルデータの投入"),
  p("チケットを手作業で大量に作るのは手間がかかる。REST API を使えば学習用データを短時間で作成できる（第I編 第18章）。"),
  pre(`# 管理 → 設定 → API で REST API を有効にし、個人設定画面で API キーを取得する
$ KEY=<API_KEY>
$ for i in $(seq 1 30); do
    curl -s -o /dev/null -X POST \\
      -H "X-Redmine-API-Key: $KEY" -H "Content-Type: application/json" \\
      -d "{\\"issue\\":{\\"project_id\\":\\"training\\",\\"tracker_id\\":1,\\"subject\\":\\"学習用チケット $i\\"}}" \\
      http://localhost:3000/issues.json
  done
$ curl -s -H "X-Redmine-API-Key: $KEY" "http://localhost:3000/issues.json?limit=1" | head -c 300`),
  warn(
    "この手順は学習環境に限る。業務環境で同様のスクリプトを実行すると、不要なチケットが大量に作られ、通知メールも大量に送信される。",
  ),

  /* ================= 第16章 ================= */
  h2("学習シナリオ集"),
  h3("16.1 シナリオの一覧"),
  p("第I編の内容を、WSL 上の環境で順に確認していくための課題である。上から順に実施すると、構築・設定・運用の各段階を一通り経験できる。"),
  table({
    cols: [8, 30, 42, 20],
    head: ["#", "シナリオ", "内容", "第I編の該当章"],
    rows: [
      ["1", "チケットの基本操作", "チケットの作成・更新・担当者変更・進捗率の更新・終了", "第2章"],
      ["2", "トラッカーとワークフロー", "新しいトラッカーを追加し、ロールごとのステータス遷移を設定して挙動を確認する", "14.4〜14.5"],
      ["3", "フィールド権限", "特定ステータスでフィールドを読み取り専用・必須にする", "14.5"],
      ["4", "カスタムフィールド", "リスト型のカスタムフィールドを追加し、フィルタと検索に出す", "14.6"],
      ["5", "権限の違いの体験", "参照者ロールでログインし、できない操作を確認する", "14.2〜14.3"],
      ["6", "可視範囲の設定", "「自分が作成・担当のチケットのみ」の設定で、他者のチケットが見えなくなることを確認する", "14.2"],
      ["7", "メール通知", "ダミー SMTP を使い、更新時に誰に通知が飛ぶかを確認する", "15.1"],
      ["8", "Git 連携", "ローカルに bare リポジトリを作り、`refs #1` `fixes #1` の効果を確認する", "16.2・16.5"],
      ["9", "REST API", "チケットの取得・作成・更新・添付アップロードを curl で行う", "第18章"],
      ["10", "プラグイン", "任意のプラグインを導入し、`redmine:plugins:migrate` と削除手順を試す", "第17章"],
      ["11", "バックアップとリストア", "DB をダンプし、チケットを削除してから復旧する", "第19章"],
      ["12", "バージョンアップ", "1 つ前のバージョンを入れてから最新へ上げる手順を通す", "第21章"],
      ["13", "障害対応", "Puma を停止する・DB を止める・設定を誤らせるなどして、エラーの出方とログの読み方を確認する", "第24章"],
      ["14", "性能の観察", "API で大量にチケットを作り、一覧表示の応答時間の変化を測る", "第22章"],
    ],
  }),

  h3("16.2 シナリオ 8（Git 連携）の実施例【実機検証済み】"),
  p("以下は対象端末で実際に通した手順である【実測：2026-09-22】。素朴に書くと権限で 2 回つまずくため、その対処も含めて示す。"),
  h4("(1) 事前準備（Redmine 側）"),
  ol(
    "［管理］→［設定］→［リポジトリ］で「使用するバージョン管理システム」の **Git** を有効にする。",
    "同じ画面の「参照用キーワード」（既定は `refs,references,IssueID`）を確認する。",
    "同じ画面の「修正用キーワード」に `fixes,fixed,closes` を追加し、適用するステータスを「終了」、進捗率を 100% に設定する。**既定では修正用キーワードは未設定のため、設定しないと fixes を書いてもステータスは変わらない**【実測】。",
    "学習用プロジェクト（識別子 `training`）で「リポジトリ」モジュールを有効にし、チケットを 1 件作成しておく。",
  ),
  h4("(2) 作業用リポジトリと bare リポジトリを作る"),
  pre(`# 開発者（devuser）の作業用リポジトリ
$ mkdir -p ~/work && cd ~/work
$ git init sample && cd sample
$ git config user.email "devuser@example.local" && git config user.name "devuser"
$ echo "# sample" > README.md && git add . && git commit -m "初回コミット"

# Redmine が参照する bare リポジトリ（root で作成して redmine へ渡す）
$ sudo mkdir -p /srv/repos/git
$ sudo git -c safe.directory=* clone --bare ~/work/sample /srv/repos/git/sample.git
$ sudo chown -R redmine:redmine /srv/repos/git/sample.git`),
  warn(
    "`/srv/repos/git` を先に redmine 所有にしてから devuser で `git clone --bare` すると、**書き込めずに失敗する**【実測】。上記のように root で clone してから所有者を redmine に変えるか、いったん devuser 所有で作成してから `chown` する。",
  ),
  h4("(3) devuser が push できるようにする"),
  p("bare リポジトリは redmine 所有のため、そのままでは devuser から push できない。グループ書き込みを許可する【実測】。"),
  pre(`$ sudo usermod -aG redmine devuser
$ sudo chmod -R g+w /srv/repos/git/sample.git
$ sudo find /srv/repos/git/sample.git -type d -exec chmod g+s {} +
$ sudo git --git-dir=/srv/repos/git/sample.git config core.sharedRepository group
$ id devuser        # groups に redmine が含まれることを確認`),
  warn(
    "これだけではまだ push できない。所有者が自分でないリポジトリに対して Git が **dubious ownership** の検査で停止するためである。Git 自身が案内する次の設定を入れると通る【実測】。",
  ),
  pre(`$ git config --global --add safe.directory /srv/repos/git/sample.git`),
  h4("(4) Redmine にリポジトリを登録する"),
  p("プロジェクト設定→［リポジトリ］で、SCM に **Git**、パスに `/srv/repos/git/sample.git` を指定して保存する。"),
  h4("(5) キーワード付きコミットと取り込み"),
  pre(`# 参照だけするコミット
$ cd ~/work/sample
$ echo "change" >> README.md
$ git commit -am "refs #1 README を更新"
$ git push /srv/repos/git/sample.git master

# ステータスまで変えるコミット
$ echo "fixed" >> README.md
$ git commit -am "fixes #1 README の更新を完了"
$ git push /srv/repos/git/sample.git master

# Redmine に取り込む
$ sudo -u redmine -H sh -c "cd /opt/redmine && ./bin/rails runner 'Repository.fetch_changesets' -e production"`),
  h4("(6) 確認できること"),
  table({
    cols: [30, 70],
    head: ["確認場所", "実際の表示【実測】"],
    rows: [
      ["チケット #1 の「関係しているリビジョン」タブ", "2 件のリビジョン（`refs #1 …` と `fixes #1 …`）が、コミッター名・差分リンク付きで一覧表示される"],
      ["チケット #1 のヘッダー", "ステータスが「終了」、進捗率が 100% に変わる"],
      ["チケット #1 の履歴", "「ステータスを 新規 から 終了 に変更」「進捗率を 0 から 100 に変更」という更新履歴と、`Applied in changeset sample|<リビジョン>` の記載が残る"],
      ["プロジェクトの［リポジトリ］タブ", "`sample @ master` としてファイル一覧と最新リビジョン 3 件（作成者 devuser）が表示される"],
    ],
  }),
  note(
    "コミッター（`devuser <devuser@example.local>`）を Redmine ユーザーに対応付けていない状態でも、`fixes` によるステータス変更は適用された。ただしその場合、更新履歴の実行者は「匿名ユーザー」になる【実測】。作業時間の記録や作業者の集計を行うには、16.6 節（第I編）のコミッター対応付けが必要である。",
  ),

  h3("16.3 シナリオ 9（REST API）の実施例【実機検証済み】"),
  p("第I編 第18章の操作を、学習環境で実際に通した結果である【実測：2026-09-22】。"),
  h4("(1) 準備"),
  ol(
    "［管理］→［設定］→［API］で「REST による Web サービスを有効にする」にチェックを入れる。",
    "連携用の専用ユーザーを作成し、学習用プロジェクトのメンバーに追加する（第I編 18.7 節の推奨）。",
    "そのユーザーで［個人設定］を開き、右側の API アクセスキーを控える。",
  ),
  h4("(2) 実行した操作と結果"),
  table({
    cols: [34, 22, 44],
    head: ["操作", "応答", "確認できたこと"],
    rows: [
      ["`GET /users/current.json`（キー有り）", "200", "キーの持ち主（apiuser）として認識される"],
      ["`GET /users/current.json`（キー無し）", "401", "このエンドポイントは常に認証が必要"],
      ["`GET /issues.json?limit=2&offset=0`", "200", "ページングが効く。**既定では未完了のチケットしか返らない**"],
      ["`GET /issues.json?status_id=*`", "200", "終了済みを含む全件が返る"],
      ["`GET /issues/1.json?include=journals,changesets,attachments`", "200", "履歴・関連リビジョン・添付をまとめて取得できる"],
      ["`POST /issues.json`", "201（本文に issue）", "作成されたチケット番号が返る。作成者は API キーの持ち主"],
      ["`PUT /issues/<id>.json`", "**204（本文なし）**", "ステータス・進捗率・メモを更新できる"],
      ["`POST /uploads.json` → `PUT /issues/<id>.json`", "200 → 204", "2 段階で添付できる。画面の「ファイル」欄に表示される"],
      ["`GET /projects.json`", "200", "`total_count` と識別子の一覧"],
      ["`GET /issues.json?key=<キー>`", "200", "クエリパラメータ方式でも通る（ログに残るため非推奨）"],
    ],
  }),
  warn(
    "**不正な API キーを付けても HTTP 200 が返る場合がある。** ［設定］→［認証］の「認証が必要」が無効で、対象が公開プロジェクトのときは、キーの検証に失敗しても匿名ユーザーとして読めてしまうためである【実測】。同じ設定を有効にしたうえで再試行すると、キー無し・不正キーはいずれも 401 になった。**API を使う環境では「認証が必要」を有効にすること。**",
  ),
  pre(`# 実測した挙動
「認証が必要」= 無効 のとき   キー無し: 200 / 不正キー: 200 / 正しいキー: 200
「認証が必要」= 有効 のとき   キー無し: 401 / 不正キー: 401 / 正しいキー: 200`),
  h4("(3) 実行例"),
  pre(`KEY=<APIアクセスキー>
B=http://localhost:3000

# 認証確認
curl -s -H "X-Redmine-API-Key: $KEY" "$B/users/current.json"

# 作成
curl -s -X POST -H "X-Redmine-API-Key: $KEY" -H "Content-Type: application/json" \\
  -d '{"issue":{"project_id":"training","tracker_id":3,
       "subject":"REST API から作成したチケット","priority_id":2}}' \\
  "$B/issues.json"

# 更新（応答は 204。本文は返らない）
curl -s -o /dev/null -w "%{http_code}\\n" -X PUT \\
  -H "X-Redmine-API-Key: $KEY" -H "Content-Type: application/json" \\
  -d '{"issue":{"status_id":2,"done_ratio":30,"notes":"REST API から更新した"}}' \\
  "$B/issues/2.json"

# 添付（1 段目でトークンを得て、2 段目で参照する）
TOKEN=$(curl -s -X POST -H "X-Redmine-API-Key: $KEY" \\
  -H "Content-Type: application/octet-stream" --data-binary @sample.txt \\
  "$B/uploads.json?filename=sample.txt" | python3 -c "import sys,json;print(json.load(sys.stdin)['upload']['token'])")
curl -s -o /dev/null -w "%{http_code}\\n" -X PUT \\
  -H "X-Redmine-API-Key: $KEY" -H "Content-Type: application/json" \\
  -d "{\\"issue\\":{\\"uploads\\":[{\\"token\\":\\"$TOKEN\\",\\"filename\\":\\"sample.txt\\",\\"content_type\\":\\"text/plain\\"}]}}" \\
  "$B/issues/2.json"`),
  note(
    "作成・更新の実行者は API キーの持ち主になる。画面のチケットには、作成者・更新者としてそのユーザー名が表示され、履歴にも残る【実測】。",
  ),

  h3("16.4 シナリオ 11（バックアップとリストア）の実施例【実機検証済み】"),
  p("対象端末で実際に「バックアップ → チケットと添付の削除 → リストア → 復旧確認」まで通した手順である【実測：2026-09-22】。"),
  h4("(1) バックアップ"),
  pre(`# DB（ポートを必ず指定する。8.2 節で確認した値）
$ mkdir -p ~/backup
$ PGPASSWORD=redminepass pg_dump -U redmine -h 127.0.0.1 -p 5433 -Fc \\
    --file=$HOME/backup/redmine.dump redmine

# 添付ファイル（root で実行する）
$ sudo rsync -a /opt/redmine/files/ ~/backup/files/
$ sudo chown -R devuser:devuser ~/backup/files`),
  warn(
    "**-p を省略してはならない。** 省略すると既定の 5432 に接続するが、WSL2 は全ディストリビューションでネットワーク名前空間を共有するため、**別のディストリビューションで動いている PostgreSQL につながってしまう**。実際に `pg_dump: error: connection to server at \"127.0.0.1\", port 5432 failed: FATAL: Ident authentication failed for user \"redmine\"` という、一見すると認証設定の誤りに見えるエラーになった【実測】。エラーメッセージのポート番号を必ず確認すること。",
  ),
  h4("(2) 障害の模擬"),
  pre(`# チケットを 1 件削除し、添付の実体も消す
$ sudo -u redmine -H sh -c "cd /opt/redmine && RAILS_ENV=production ./bin/rails runner \\
    'User.current = User.find_by(login: %(admin)); Issue.find(2).destroy'"
$ sudo find /opt/redmine/files -name "*api_upload_sample.txt" -delete
$ curl -s -o /dev/null -w "%{http_code}\\n" http://localhost:3000/issues/2
404`),
  h4("(3) リストア"),
  pre(`$ sudo systemctl stop redmine

$ PGPASSWORD=redminepass dropdb   -U redmine -h 127.0.0.1 -p 5433 redmine
$ sudo -u postgres createdb -O redmine -E UTF8 -T template0 \\
    --lc-collate=C --lc-ctype=C redmine
$ PGPASSWORD=redminepass pg_restore -U redmine -h 127.0.0.1 -p 5433 \\
    -d redmine $HOME/backup/redmine.dump

$ sudo rsync -a ~/backup/files/ /opt/redmine/files/
$ sudo chown -R redmine:redmine /opt/redmine/files
$ sudo systemctl start redmine`),
  warn(
    "**createdb は redmine ロールでは実行できない。** 8.3 節で作成した `redmine` ロールには CREATEDB 権限がないため、`ERROR: permission denied to create database` になる【実測】。上記のように **postgres ユーザーで所有者を指定して作成**するか、あらかじめ `ALTER ROLE redmine CREATEDB;` を実行しておく。なお `dropdb` は所有者であれば実行できる。",
  ),
  note(
    "作成時の文字セット・照合順序は、元のデータベースと揃えること（本書では `UTF8` ／ `LC_COLLATE=C` ／ `LC_CTYPE=C`）。揃えないとリストアは通っても並び順が変わる。",
  ),
  h4("(4) 復旧の確認"),
  table({
    cols: [34, 66],
    head: ["確認項目", "実測結果"],
    rows: [
      ["削除したチケット", "`/issues/2` が 404 から復活し、ステータス・進捗率・説明・履歴まで元どおり表示された"],
      ["添付ファイル", "ファイル欄に `api_upload_sample.txt`（49 Bytes）が戻り、ダウンロードして内容も一致した（HTTP 200）"],
      ["件数", "issues=2 / attachments=1 / changesets=3 / journals=3 / users=3（削除前と一致）"],
      ["リポジトリ連携", "取り込み済みリビジョン 3 件も DB 側に含まれるため、そのまま復旧した"],
    ],
  }),
  note(
    "リストア後に `rake db:migrate` を実行する必要はない（同一バージョンへの復旧のため）。バックアップ取得時より新しい Redmine に戻す場合のみ実行する（第I編 19.5 節）。",
  ),

  /* ================= 第17章 ================= */
  h2("スナップショットとバックアップ"),
  h3("17.1 WSL ならではの利点"),
  p("WSL では、ディストリビューション全体を 1 つのファイルとしてエクスポートできる。学習で環境を壊す前にスナップショットを取り、失敗したら戻すという進め方ができる。"),

  h3("17.2 エクスポート"),
  pre(`# 事前に停止しておく
PS> wsl -t Ubuntu-26.04

# tar 形式（既定）
PS> wsl --export Ubuntu-26.04 D:\\wsl-backup\\ubuntu2604_20260922.tar

# tar.gz 形式（圧縮）※本端末の wsl --help で確認
PS> wsl --export Ubuntu-26.04 D:\\wsl-backup\\ubuntu2604_20260922.tar.gz --format tar.gz

# VHD 形式
PS> wsl --export Ubuntu-26.04 D:\\wsl-backup\\ubuntu2604_20260922.vhdx --format vhd`),
  table({
    cols: [24, 76],
    head: ["形式", "特徴"],
    rows: [
      ["tar", "既定。他の環境へ持ち込みやすい"],
      ["tar.gz", "圧縮される。容量は小さいがエクスポート・インポートに時間がかかる"],
      ["vhd", "仮想ディスクそのもの。`--import --vhd` や `--import-in-place` で戻せる"],
    ],
  }),
  note(
    "`--format` オプションは対象端末の `wsl --help` で確認した内容である【実測】。Microsoft Learn には `--vhd` オプションの記載があり【公式】[19]、WSL のバージョンによって指定方法が異なる。使用する端末の `wsl --help` を確認すること。",
  ),

  h3("17.3 インポート（復元・複製）"),
  pre(`# 別名で復元する（元の環境を残したまま比較できる）
PS> wsl --import Ubuntu-Redmine-Restore D:\\wsl\\restore D:\\wsl-backup\\ubuntu2604_20260922.tar

# VHD から復元する
PS> wsl --import Ubuntu-Redmine-Restore D:\\wsl\\restore D:\\wsl-backup\\ubuntu2604_20260922.vhdx --vhd

# VHD をその場で使う（コピーを作らない）
PS> wsl --import-in-place Ubuntu-Redmine-InPlace D:\\wsl\\ext4.vhdx

# 復元した環境の既定ユーザーを設定する
PS> wsl --manage Ubuntu-Redmine-Restore --set-default-user devuser`),
  warn(
    "インポートしたディストリビューションでは、`<配布名> config --default-user` 形式のコマンドが使えない【公式】[19]。`wsl --manage ... --set-default-user` か `/etc/wsl.conf` の `[user] default` を使うこと。",
  ),

  h3("17.4 環境を作り直す"),
  pre(`# 登録解除（ファイルシステムごと削除される。取り消せない）
PS> wsl --unregister Ubuntu-26.04

# 再度インストール
PS> wsl --install -d Ubuntu-26.04`),
  warn(
    "`wsl --unregister` は、そのディストリビューションのデータ・設定・導入済みソフトウェアをすべて削除する【公式】[19]。実行前にエクスポートを取ること。また、本端末の `docker-desktop` や既存の OracleLinux_9_1・AlmaLinux-9 を誤って対象にしないよう、名前をよく確認すること。",
  ),

  h3("17.5 学習用のバックアップ方針"),
  table({
    cols: [26, 74],
    head: ["タイミング", "取得するもの"],
    rows: [
      ["Redmine の導入が完了した時点", "ディストリビューション全体をエクスポート（以後の学習の基準点）"],
      ["設定の演習を始める前", "DB のダンプのみ（短時間で戻せる）"],
      ["バージョンアップ演習の前", "ディストリビューション全体＋DB ダンプ"],
      ["壊れて戻せなくなったとき", "`--unregister` して再構築。手順を繰り返すこと自体が学習になる"],
    ],
  }),

  /* ================= 第18章 ================= */
  h2("起動・停止とディスク容量の管理"),
  h3("18.1 起動・停止の操作"),
  table({
    cols: [40, 60],
    head: ["操作", "コマンド"],
    rows: [
      ["特定のディストリビューションを停止", "`PS> wsl -t Ubuntu-26.04`"],
      ["すべて停止（仮想マシンごと）", "`PS> wsl --shutdown`"],
      ["実行中の一覧", "`PS> wsl -l --running`"],
      ["状態の確認", "`PS> wsl --status`"],
      ["Linux 側のサービス停止", "`$ sudo systemctl stop redmine`"],
    ],
  }),

  h3("18.2 アイドルによる自動停止"),
  p("WSL は、一定時間使用されないと仮想マシンやディストリビューションを停止する。既定値は `vmIdleTimeout` が 60000 ミリ秒、`instanceIdleTimeout` が 15000 ミリ秒である【公式】[20]。"),
  pre(`# %UserProfile%\\.wslconfig
[wsl2]
vmIdleTimeout=-1          # 自動停止させたくない場合（学習中のみ）

[general]
instanceIdleTimeout=-1`),
  warn(
    "自動停止を無効にすると、使っていない間もメモリを保持し続ける。学習が終わったら既定に戻すか、`wsl --shutdown` で明示的に停止すること【推奨】。",
  ),

  h3("18.3 ディスク使用量の確認"),
  pre(`# Linux 側の使用量
$ df -h
$ sudo du -sh /opt/redmine /var/lib/postgresql

# Windows 側の VHDX の実サイズ
PS> Get-ChildItem -Recurse "$env:LOCALAPPDATA\\wsl" -Filter ext4.vhdx |
      Select-Object FullName,@{n='GB';e={[math]::Round($_.Length/1GB,2)}}`),

  h3("18.4 VHDX が肥大化したときの対処"),
  p("Linux 側でファイルを削除しても、VHDX のサイズは自動では縮まない。次のいずれかで解放する。"),
  h4("(1) スパース化する"),
  pre(`PS> wsl --shutdown
PS> wsl --manage Ubuntu-26.04 --set-sparse true`),
  p("スパース VHD にすると、未使用領域が自動で解放されるようになる【実測：本端末の `wsl --help`】。新規作成する VHD すべてに適用する場合は `.wslconfig` の `[experimental] sparseVhd=true` を使う【公式】[20]。"),
  h4("(2) 不要データを削除してから圧縮する"),
  pre(`# Linux 側で不要なファイルを削除
$ sudo apt clean
$ sudo journalctl --vacuum-time=7d
$ sudo rm -rf /opt/redmine/tmp/cache/*

# Windows 側で VHDX を圧縮（diskpart を使う方法）
PS> wsl --shutdown
PS> diskpart
DISKPART> select vdisk file="C:\\Users\\<ユーザー>\\AppData\\Local\\wsl\\<GUID>\\ext4.vhdx"
DISKPART> attach vdisk readonly
DISKPART> compact vdisk
DISKPART> detach vdisk
DISKPART> exit`),
  warn(
    "`diskpart` の操作は、対象のファイルを誤ると他の仮想ディスクに影響する。必ず `wsl --shutdown` を実行し、対象パスを確認してから実行すること。不安がある場合は (1) のスパース化のみを行う【推奨】。",
  ),

  h3("18.5 ディストリビューションを別ドライブへ移動する"),
  pre(`PS> wsl --shutdown
PS> wsl --manage Ubuntu-26.04 --move D:\\wsl\\ubuntu-2604`),
  p("C: ドライブの空きが不足してきた場合に使う【実測：本端末の `wsl --help`】。移動中は電源を切らないこと。"),

  /* ================= 第19章 ================= */
  h2("トラブルシューティング（WSL 環境）"),
  h3("19.1 WSL 固有の事象"),
  table({
    cols: [26, 30, 44],
    head: ["症状", "主な原因", "対処"],
    rows: [
      ["`systemctl` が使えない", "`[boot] systemd=true` が未設定または未反映", "`/etc/wsl.conf` を確認し、`wsl --shutdown` 後に再起動する"],
      ["設定を変えても反映されない", "8 秒ルール（サブシステムが停止していない）", "`wsl --shutdown` を実行してから起動し直す【公式】[20]"],
      ["`localhost:3000` につながらない", "バインドアドレス／`localhostForwarding`／ファイアウォール", "第12.5節の順序で切り分ける"],
      ["しばらく放置したら落ちている", "アイドルタイムアウト", "`vmIdleTimeout`・`instanceIdleTimeout` を調整する（18.2 節）"],
      ["ディスクの空きが減り続ける", "VHDX が自動縮小しない", "スパース化または圧縮（18.4 節）"],
      ["ファイル操作が極端に遅い", "`/mnt/c` 配下で作業している", "Linux 側のファイルシステムへ移す（7.4 節）"],
      ["時刻がずれている", "スリープ復帰後の時刻同期", "`sudo hwclock -s`、または `wsl --shutdown` 後に再起動"],
      ["文字化けする（PowerShell）", "出力エンコーディング", "`$env:WSL_UTF8=1` と `[Console]::OutputEncoding` の設定【実測】"],
      ["apt が名前解決できない", "`/etc/resolv.conf` の自動生成／DNS トンネリング", "`[network] generateResolvConf` の設定、`.wslconfig` の `dnsTunneling` を確認する"],
      ["Docker Desktop が動かなくなった", "`.wslconfig` の変更、`wsl --shutdown`", "Docker Desktop を再起動する。`docker-desktop` を登録解除しない"],
      ["ディストリビューションが起動しない（`Wsl/Service/E_UNEXPECTED`）", "WSL 本体が古く、新しいイメージ形式に未対応", "`wsl --update` → `wsl --shutdown`（4.3 節）【実測】"],
      ["PostgreSQL のクラスタが 5433 になる", "他ディストリビューションが 5432 を占有（ネットワーク名前空間を共有）", "割り当てられたポートを `database.yml` に設定する（8.2 節）【実測】"],
      ["`bundle install` が `Bundler::PermissionError`", "gem の既定の書き込み先が root 所有", "`bundle config set --local path vendor/bundle`（10.4 節）【実測】"],
      ["`redmine.service` が `status=203/EXEC`", "`ExecStart` の bundle のパス誤り", "`command -v bundle` の値に直す（11.2 節）【実測】"],
      ["起動時に `Failed to start the systemd user session for 'redmine'`", "redmine がシステムアカウントのため user session を持たない", "サービスの動作には影響しない。無視してよい【実測】"],
    ],
  }),

  h3("19.2 Redmine 側の事象"),
  p("Redmine そのものの障害（502、500、メールが届かない、サムネイルが出ない など）は、第I編 第24章の表に従って切り分ける。WSL 環境でも原因と対処は同じである。"),
  pre(`# 状態の確認
$ systemctl status redmine postgresql nginx --no-pager
$ ss -lntp
$ tail -100 /opt/redmine/log/production.log
$ journalctl -u redmine -n 100 --no-pager`),

  h3("19.3 復旧の最終手段"),
  ol(
    "エクスポートしたバックアップからインポートし直す（17.3 節）。",
    "それも無い場合は `wsl --unregister` してから再構築する（17.4 節）。",
    "再構築の際は、本書の手順のどこで詰まったかを記録しておくと、次回の所要時間が短くなる。",
  ),

  /* ================= 第20章 ================= */
  h2("付録と出典"),
  h3("20.1 WSL コマンド早見表"),
  table({
    cols: [40, 60],
    head: ["目的", "コマンド"],
    rows: [
      ["WSL の導入", "`wsl --install`（管理者の PowerShell）"],
      ["導入可能な一覧", "`wsl -l -o`"],
      ["ディストリビューションの追加", "`wsl --install -d Ubuntu-26.04`"],
      ["導入済みの一覧（詳細）", "`wsl -l -v`"],
      ["実行中の一覧", "`wsl -l --running`"],
      ["起動", "`wsl -d Ubuntu-26.04`（`~` でホームから）"],
      ["ユーザーを指定して起動", "`wsl -d Ubuntu-26.04 -u root`"],
      ["既定に設定", "`wsl --set-default Ubuntu-26.04`"],
      ["既定バージョンの設定", "`wsl --set-default-version 2`"],
      ["バージョンの変更", "`wsl --set-version <名前> 2`"],
      ["停止（個別／全体）", "`wsl -t <名前>` ／ `wsl --shutdown`"],
      ["状態・バージョン確認", "`wsl --status` ／ `wsl --version`"],
      ["WSL の更新", "`wsl --update`"],
      ["エクスポート", "`wsl --export <名前> <ファイル> [--format tar|tar.gz|vhd]`"],
      ["インポート", "`wsl --import <名前> <配置先> <ファイル> [--vhd]`"],
      ["VHD をその場でインポート", "`wsl --import-in-place <名前> <vhdx>`"],
      ["既定ユーザーの変更", "`wsl --manage <名前> --set-default-user <ユーザー>`"],
      ["スパース化", "`wsl --manage <名前> --set-sparse true`"],
      ["別の場所へ移動", "`wsl --manage <名前> --move <パス>`"],
      ["登録解除（削除）", "`wsl --unregister <名前>`"],
      ["WSL の IP アドレス", "`wsl hostname -I`"],
      ["ディスクのマウント", "`wsl --mount <ディスク>`（`--vhd` `--bare` `--partition` 等）"],
      ["ヘルプ", "`wsl --help`"],
    ],
  }),

  h3("20.2 設定ファイルの置き場所"),
  table({
    cols: [30, 34, 36],
    head: ["ファイル", "場所", "反映方法"],
    rows: [
      ["`.wslconfig`", "`%UserProfile%\\.wslconfig`", "`wsl --shutdown` 後に起動"],
      ["`wsl.conf`", "`/etc/wsl.conf`（各ディストリビューション内）", "同上（8 秒ルール）"],
      ["`redmine.service`", "`/etc/systemd/system/`", "`systemctl daemon-reload` → `restart`"],
      ["`puma.rb`", "`/opt/redmine/config/`", "`systemctl restart redmine`"],
      ["`database.yml` / `configuration.yml`", "`/opt/redmine/config/`", "`systemctl restart redmine`"],
      ["nginx 設定", "`/etc/nginx/sites-available/`", "`nginx -t` → `systemctl reload nginx`"],
    ],
  }),

  h3("20.3 学習環境 構築チェックシート"),
  table({
    cols: [8, 56, 36],
    head: ["#", "確認項目", "該当章"],
    rows: [
      ["1", "WSL を最新版に更新した", "4.3"],
      ["2", "Ubuntu-26.04 を導入し、起動できる", "5.2"],
      ["3", "`.wslconfig` を作成し、メモリ・CPU を設定した", "6.5"],
      ["4", "`wsl.conf` で systemd を有効にした", "6.3"],
      ["5", "`systemctl is-system-running` が `running` を返す", "7.3"],
      ["6", "PostgreSQL に redmine ユーザーで接続できる", "8.4"],
      ["7", "Ruby のバージョンが 3.2〜4.0 の範囲にある", "9.1"],
      ["8", "`bundle install` が完了した", "10.4"],
      ["9", "`http://localhost:3000/` が表示される", "10.5"],
      ["10", "systemd で自動起動する", "11.2"],
      ["11", "admin のパスワードを変更した", "15.1"],
      ["12", "学習用プロジェクトとユーザーを作成した", "15.2〜15.3"],
      ["13", "ディストリビューションのエクスポートを取得した", "17.2"],
      ["14", "エクスポートからインポートして復元できることを確認した", "17.3"],
    ],
  }),

  h3("20.4 構築実績（本書の手順を実行した結果）"),
  p("本書の手順を対象端末で実際に通して構築した結果を示す【実測：2026-09-22】。手順の再現性を確認済みであり、バージョンはこの日時点で導入されたものである。"),
  table({
    cols: [30, 34, 36],
    head: ["項目", "実測値", "備考"],
    rows: [
      ["WSL", "2.7.14.0", "2.4.11.0 から更新。更新しないと Ubuntu 26.04 が起動しない"],
      ["カーネル", "6.18.33.2-microsoft-standard-WSL2", "WSL 更新に伴い 5.15.167.4 から更新"],
      ["ディストリビューション", "Ubuntu 26.04.1 LTS", "`wsl --install -d Ubuntu-26.04 --no-launch`"],
      ["ホスト名／既定ユーザー", "redmine-lab ／ devuser", "`/etc/wsl.conf` で設定"],
      ["systemd", "running", "`[boot] systemd=true`"],
      ["Ruby", "3.3.8", "apt の `ruby` / `ruby-dev`"],
      ["Bundler", "4.0.21", "`gem install bundler`。実体は `/usr/local/bin/bundle`"],
      ["PostgreSQL", "18.6", "クラスタは **5433**（5432 は他ディストリビューションが占有）"],
      ["ImageMagick", "7.1.2-18", "`convert` コマンドも利用可能"],
      ["Ghostscript", "10.06.0", "—"],
      ["Redmine", "7.0.1", "`MAJOR=7 MINOR=0 TINY=1 BRANCH='stable'`"],
      ["gem の配置", "`/opt/redmine/vendor/bundle`", "`bundle config set --local path vendor/bundle`"],
      ["アセット", "public/assets に 167 ファイル", "`rails assets:precompile`"],
      ["Redmine の占有容量", "約 212 MB", "`du -sh /opt/redmine`"],
      ["動作確認", "`http://localhost:3000/` が HTTP 200", "Windows 側のブラウザで日本語のログイン画面を表示、admin でログインできることまで確認"],
    ],
  }),
  p("所要時間の目安は、パッケージ導入と `bundle install` が大半を占める。本端末（Intel N95）では全体で概ね 1 時間程度であった【実測】。"),

  h3("20.5 出典一覧"),
  p("本書の記述の根拠とした情報源を示す。すべて 2026-09-22 に参照した。番号は第I編と共通である。"),
  table({
    cols: [8, 30, 62],
    head: ["#", "出典", "URL・参照内容"],
    rows: [
      ["1", "Redmine 公式 Wiki: Download", "https://www.redmine.org/projects/redmine/wiki/Download ／最新安定版 7.0.1（2026-08-26）"],
      ["2", "Redmine 公式 Wiki: RedmineInstall", "https://www.redmine.org/projects/redmine/wiki/RedmineInstall ／Ruby・DB の対応表"],
      ["3", "Redmine 公式 Wiki: Changelog 7.0", "https://www.redmine.org/projects/redmine/wiki/Changelog_7_0 ／7.0 の変更点（既定の管理者メールアドレス等）"],
      ["14", "Redmine 7.0-stable Gemfile", "https://raw.githubusercontent.com/redmine/redmine/7.0-stable/Gemfile ／puma が test グループにあること、Gemfile.local の読み込み"],
      ["18", "Microsoft Learn: Install WSL", "https://learn.microsoft.com/en-us/windows/wsl/install ／前提条件、`wsl --install` とそのオプション"],
      ["19", "Microsoft Learn: Basic commands for WSL", "https://learn.microsoft.com/en-us/windows/wsl/basic-commands ／WSL コマンドの一覧、export／import、unregister、IP アドレスの確認"],
      ["20", "Microsoft Learn: Advanced settings configuration in WSL", "https://learn.microsoft.com/en-us/windows/wsl/wsl-config ／`wsl.conf` と `.wslconfig` の全設定項目、8 秒ルール、ミラーモード"],
      ["21", "microsoft/WSL リリース（GitHub API）", "https://api.github.com/repos/microsoft/WSL/releases/latest ／最新版 2.7.14（2026-09-11）"],
      ["22", "Ubuntu パッケージ検索", "https://packages.ubuntu.com/ ／resolute（26.04 LTS）の ruby-full 1:3.3build1、postgresql 18+290ubuntu1"],
      ["—", "対象端末での実測", "`wsl --version` `wsl --status` `wsl -l -v` `wsl -l -o` `wsl --help` ほか（2026-09-22 実施）"],
    ],
  }),
  p("第I編の出典一覧（全 28 件）は、RM-LNX-2026-01 第26章に収録している。"),
];
