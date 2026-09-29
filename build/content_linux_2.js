/* 第I編 第9章〜第16章 */
const { h2, h3, h4, p, ul, ol, pre, note, warn, table } = require("./dsl");

module.exports = [
  /* ================= 第9章 ================= */
  h2("アプリケーションサーバー（Puma）と systemd"),
  h3("9.1 Puma の設定ファイル"),
  p("`/opt/redmine/config/puma.rb` を作成する。Redmine のアーカイブには本番向けの puma.rb は同梱されないため、新規に作成する。"),
  pre(`# /opt/redmine/config/puma.rb
directory "/opt/redmine"
environment "production"

# nginx からのみ接続させるため、ループバックにバインドする
bind "tcp://127.0.0.1:3000"
# UNIX ソケットを使う場合は上を消して以下を使う
# bind "unix:///opt/redmine/tmp/sockets/puma.sock"

workers 2                 # プロセス数（CPU コア数を上限の目安にする）
threads 2, 8              # 1 プロセスあたりのスレッド数（最小, 最大）

pidfile   "/opt/redmine/tmp/pids/puma.pid"
state_path "/opt/redmine/tmp/pids/puma.state"

preload_app!              # worker 起動を速くし、メモリ使用量を抑える

on_worker_boot do
  ActiveRecord::Base.establish_connection if defined?(ActiveRecord)
end

stdout_redirect "/opt/redmine/log/puma_access.log",
                "/opt/redmine/log/puma_error.log", true`),
  table({
    cols: [22, 78],
    head: ["設定", "説明"],
    rows: [
      ["`workers`", "fork するワーカープロセス数。0 にするとシングルプロセス（クラスタモードを使わない）になる"],
      ["`threads`", "1 プロセスあたりのスレッド数。最大値は `config/database.yml` の `pool` 以下にする"],
      ["`preload_app!`", "アプリケーションを master で読み込んでから fork する。メモリ共有が効くが、DB 接続は worker 起動時に張り直す必要がある"],
      ["`bind`", "待ち受け先。TCP かつ 127.0.0.1 に限定するか、UNIX ソケットを使う"],
    ],
  }),
  warn(
    "`bind` を `0.0.0.0` にしてはならない。Puma が直接外部公開され、nginx の TLS・アクセス制御を迂回されうる。",
  ),

  h3("9.2 systemd ユニットの作成"),
  pre(`# /etc/systemd/system/redmine.service
[Unit]
Description=Redmine (Puma)
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
Type=simple
User=redmine
Group=redmine
WorkingDirectory=/opt/redmine
Environment=RAILS_ENV=production
Environment=LANG=ja_JP.UTF-8
ExecStart=/usr/bin/bundle exec puma -C /opt/redmine/config/puma.rb
ExecReload=/bin/kill -USR2 $MAINPID
Restart=on-failure
RestartSec=10
TimeoutStopSec=30
StandardOutput=journal
StandardError=journal

# ---- 最低限のサンドボックス設定 ----
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=false
ReadWritePaths=/opt/redmine

[Install]
WantedBy=multi-user.target`),
  table({
    cols: [24, 76],
    head: ["ディレクティブ", "意味"],
    rows: [
      ["`After=` / `Wants=`", "PostgreSQL とネットワークの起動後に開始する"],
      ["`User=` / `Group=`", "redmine ユーザーで実行する。root では動かさない"],
      ["`ExecReload=kill -USR2`", "Puma のフェーズドリスタート（無停止再起動）を行う"],
      ["`Restart=on-failure`", "異常終了時に自動再起動する"],
      ["`ProtectSystem=full`", "`/usr` `/boot` `/etc` を読み取り専用にする"],
      ["`ReadWritePaths=`", "`ProtectSystem` 下でも書き込みを許可するパス"],
    ],
  }),
  warn(
    "`ExecStart` の `bundle` は**必ず command -v bundle の実測値に合わせる**こと。ディストリビューションのパッケージで入れた場合は `/usr/bin/bundle`、`gem install bundler` で入れた場合は **/usr/local/bin/bundle** になる【実測：Ubuntu 26.04 では後者だった】。パスが違うと `status=203/EXEC` で起動に失敗する。rbenv の場合は `/home/redmine/.rbenv/shims/bundle` のような shim の絶対パスを指定する。",
  ),
  pre(`# 実測値の確認と反映
$ command -v bundle
/usr/local/bin/bundle
# sed -i "s#ExecStart=/usr/bin/bundle#ExecStart=/usr/local/bin/bundle#" /etc/systemd/system/redmine.service
# systemctl daemon-reload`),

  h3("9.3 起動と自動起動の設定"),
  pre(`# systemctl daemon-reload
# systemctl enable --now redmine
# systemctl status redmine --no-pager
# journalctl -u redmine -n 50 --no-pager

$ curl -I http://127.0.0.1:3000/`),

  h3("9.4 運用でよく使う操作"),
  table({
    cols: [40, 60],
    head: ["操作", "コマンド"],
    rows: [
      ["状態確認", "`systemctl status redmine`"],
      ["起動 / 停止", "`systemctl start redmine` / `systemctl stop redmine`"],
      ["無停止での再読み込み（設定・コード反映）", "`systemctl reload redmine`"],
      ["完全な再起動", "`systemctl restart redmine`"],
      ["直近のログ", "`journalctl -u redmine -n 200 --no-pager`"],
      ["追尾表示", "`journalctl -u redmine -f`"],
    ],
  }),
  warn(
    "プラグインの追加・削除、`configuration.yml` の変更、gem の追加を行った場合は `reload` ではなく `restart` を実行すること。`reload`（USR2）でもコードは読み直されるが、確実を期すなら restart を選ぶ【推奨】。",
  ),

  h3("9.5 UNIX ソケット構成にする場合"),
  pre(`redmine$ mkdir -p /opt/redmine/tmp/sockets

# config/puma.rb
bind "unix:///opt/redmine/tmp/sockets/puma.sock"

# nginx 側
upstream redmine_puma {
    server unix:/opt/redmine/tmp/sockets/puma.sock;
}`),
  p("nginx の実行ユーザー（`www-data` / `nginx`）がソケットに接続できるよう、`/opt/redmine/tmp/sockets` のパーミッションを調整する。nginx ユーザーを `redmine` グループに追加する方法が簡潔である。"),
  pre(`# usermod -aG redmine www-data        # Ubuntu
# usermod -aG redmine nginx            # AlmaLinux
# chmod 750 /opt/redmine/tmp/sockets`),

  /* ================= 第10章 ================= */
  h2("Web サーバー（nginx）と TLS"),
  h3("10.1 サーバーブロックの作成"),
  pre(`# Ubuntu: /etc/nginx/sites-available/redmine.conf
# AlmaLinux: /etc/nginx/conf.d/redmine.conf

upstream redmine_puma {
    server 127.0.0.1:3000 fail_timeout=0;
}

server {
    listen 80;
    listen [::]:80;
    server_name redmine.example.local;
    # HTTPS へ恒久的にリダイレクトする
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    http2 on;
    server_name redmine.example.local;

    ssl_certificate     /etc/ssl/certs/redmine.crt;
    ssl_certificate_key /etc/ssl/private/redmine.key;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_session_cache   shared:SSL:10m;
    ssl_session_timeout 1d;

    root /opt/redmine/public;
    client_max_body_size 100m;      # Redmine 側の添付上限より大きくする
    keepalive_timeout 65;

    access_log /var/log/nginx/redmine_access.log;
    error_log  /var/log/nginx/redmine_error.log;

    # 静的ファイルは nginx が直接返す
    location ^~ /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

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
        proxy_read_timeout 300s;
    }
}`),
  pre(`# Ubuntu のみ（有効化）
# ln -s /etc/nginx/sites-available/redmine.conf /etc/nginx/sites-enabled/redmine.conf
# rm -f /etc/nginx/sites-enabled/default

# nginx -t
# systemctl enable --now nginx
# systemctl reload nginx`),
  table({
    cols: [30, 70],
    head: ["設定", "理由"],
    rows: [
      ["`client_max_body_size`", "既定（1MB）のままだと大きな添付のアップロードが nginx 側で 413 になる。Redmine の「添付ファイルの最大サイズ」より大きい値にする"],
      ["`X-Forwarded-Proto`", "Redmine が HTTPS 配下であることを認識し、生成する URL を https にするために必要"],
      ["`proxy_read_timeout`", "リポジトリの初回取り込みや大量チケットの CSV 出力で時間がかかる場合に備える"],
      ["`try_files $uri @redmine`", "public 配下に実ファイルがあれば nginx が返し、無ければ Puma に転送する"],
    ],
  }),

  h3("10.2 TLS 証明書"),
  h4("社内 CA・持ち込み証明書の場合"),
  pre(`# install -m 644 redmine.crt /etc/ssl/certs/redmine.crt
# install -m 600 redmine.key /etc/ssl/private/redmine.key
# 中間 CA がある場合はサーバー証明書と中間証明書を連結して配置する
# cat server.crt intermediate.crt > /etc/ssl/certs/redmine.crt
# nginx -t && systemctl reload nginx`),
  h4("Let's Encrypt（インターネット公開時）"),
  pre(`# Ubuntu
# apt install -y certbot python3-certbot-nginx
# AlmaLinux（EPEL が必要）
# dnf install -y certbot python3-certbot-nginx

# certbot --nginx -d redmine.example.com
# systemctl list-timers | grep certbot      # 自動更新タイマーの確認`),
  warn(
    "Let's Encrypt は外部から 80/443 に到達できる必要がある。社内限定のサーバーでは使えないため、社内 CA で発行した証明書を使用する。",
  ),

  h3("10.3 セキュリティ関連ヘッダー"),
  pre(`# server ブロック内に追加する例
add_header Strict-Transport-Security "max-age=31536000" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;`),
  note(
    "HSTS（Strict-Transport-Security）は、一度適用するとブラウザが指定期間 HTTP へのアクセスを拒否する。HTTPS の運用が安定してから適用すること。",
  ),

  h3("10.4 サブディレクトリで公開する場合"),
  p("`https://example.local/redmine/` のようにサブディレクトリで公開する場合は、nginx 側のパス設定に加え、Redmine 側にもルートパスを伝える必要がある。"),
  pre(`# systemd ユニットに追記
Environment=RAILS_RELATIVE_URL_ROOT=/redmine

# nginx
location /redmine/ {
    proxy_pass http://redmine_puma;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
}`),
  p("加えて、管理画面の［設定］→［全般］の「ホスト名とパス」を `example.local/redmine` に設定する。メール本文中のリンクがこの値から生成される。"),

  h3("10.5 動作確認"),
  pre(`$ curl -I https://redmine.example.local/
$ curl -sI https://redmine.example.local/ | grep -i location   # リダイレクトの確認
$ openssl s_client -connect redmine.example.local:443 -servername redmine.example.local </dev/null 2>/dev/null | openssl x509 -noout -dates -subject`),

  h3("10.6 方式B：Apache＋Passenger の設定例"),
  p("Apache を使う場合の設定例を示す。Passenger の導入方法（APT/YUM リポジトリ、RubyGems、ソース）は公式の手順に従う。"),
  pre(`# /etc/httpd/conf.d/redmine.conf（AlmaLinux の例）
LoadModule passenger_module /usr/lib64/httpd/modules/mod_passenger.so
<IfModule mod_passenger.c>
  PassengerRoot /usr/share/ruby/vendor_ruby/phusion_passenger/locations.ini
  PassengerDefaultRuby /usr/bin/ruby
</IfModule>

<VirtualHost *:443>
  ServerName redmine.example.local
  DocumentRoot /opt/redmine/public

  SSLEngine on
  SSLCertificateFile    /etc/pki/tls/certs/redmine.crt
  SSLCertificateKeyFile /etc/pki/tls/private/redmine.key

  PassengerAppEnv production
  PassengerUser redmine
  PassengerGroup redmine
  PassengerMinInstances 2

  <Directory /opt/redmine/public>
    Require all granted
    Options -MultiViews
    AllowOverride None
  </Directory>

  LimitRequestBody 104857600
</VirtualHost>`),
  note(
    "方式Bを採る場合、第9章の Puma／systemd 設定は不要である（Passenger が Apache の子プロセスとして Redmine を起動する）。代わりに `systemctl restart httpd` がアプリケーションの再起動手段となる。アプリのみ再起動したい場合は `passenger-config restart-app /opt/redmine` を使う。",
  ),

  /* ================= 第11章 ================= */
  h2("configuration.yml による設定"),
  h3("11.1 位置づけ"),
  p("`config/configuration.yml` は、管理画面からは設定できない、アプリケーション基盤に近い項目を定義するファイルである。環境（default／production／development）ごとにブロックを分け、環境別の記述が default を上書きする【実測】[15]。"),
  pre(`redmine$ cp config/configuration.yml.example config/configuration.yml
# chmod 600 /opt/redmine/config/configuration.yml
# chown redmine:redmine /opt/redmine/config/configuration.yml`),
  warn(
    "このファイルは YAML であり、タブ文字を使うと読み込みに失敗する。インデントは半角スペース 2 個で統一すること【公式】[15]。変更後は Redmine の再起動が必要である。",
  ),

  h3("11.2 設定項目一覧"),
  p("Redmine 7.0-stable の `configuration.yml.example` に記載されている全項目を示す【実測】[15]。"),
  table({
    cols: [26, 16, 58],
    head: ["項目", "既定値", "内容"],
    rows: [
      [{ t: "**メール送信**", span: 3 }],
      ["`email_delivery`", "（未設定）", "送信方式の定義。配下に `delivery_method` と `smtp_settings` を記述する"],
      ["`delivery_method`", "—", "`:smtp` または `:sendmail`"],
      ["`smtp_settings`", "—", "`address` `port` `domain` `authentication` `user_name` `password` `enable_starttls_auto` 等"],
      [{ t: "**添付ファイル**", span: 3 }],
      ["`attachments_storage_path`", "`files`（相対）", "添付ファイルの保存先の絶対パス。Redmine が書き込める必要がある"],
      [{ t: "**自動ログイン Cookie**", span: 3 }],
      ["`autologin_cookie_name`", "`autologin`", "Cookie 名"],
      ["`autologin_cookie_path`", "`/`", "Cookie のパス"],
      ["`autologin_cookie_secure`", "`false`", "true で secure フラグを付与。HTTPS 運用では true にする【推奨】"],
      [{ t: "**バージョン管理システム**", span: 3 }],
      ["`scm_subversion_command`", "`svn`", "svn の実行パス"],
      ["`scm_mercurial_command`", "`hg`", "hg の実行パス"],
      ["`scm_git_command`", "`git`", "git の実行パス"],
      ["`scm_cvs_command`", "`cvs`", "cvs の実行パス"],
      ["`scm_bazaar_command`", "`bzr`", "bzr の実行パス"],
      ["`scm_*_path_regexp`", "（未設定）", "登録できるリポジトリパスを正規表現で制限する。`%project%` でプロジェクト識別子に展開される"],
      ["`scm_filesystem_path_regexp`", "（未設定）", "ファイルシステム型リポジトリのパス制限"],
      ["`scm_stderr_log_file`", "`log/` 配下", "SCM コマンドの標準エラー出力の記録先"],
      [{ t: "**暗号化・セッション**", span: 3 }],
      ["`database_cipher_key`", "（空＝暗号化しない）", "SCM パスワード・LDAP パスワード・TOTP 秘密鍵を DB 内で暗号化する鍵"],
      ["`secret_token`", "（未設定）", "セッション Cookie の署名鍵。30 文字以上のランダム文字列。複数台構成では全台で同一にする"],
      ["`sudo_mode`", "`true`", "重要操作時にパスワードの再入力を求める"],
      ["`sudo_mode_timeout`", "`15`（分）", "再入力が免除される時間"],
      [{ t: "**画像・サムネイル**", span: 3 }],
      ["`imagemagick_convert_command`", "（PATH 上の convert）", "ImageMagick の convert の絶対パス"],
      ["`gs_command`", "（PATH 上の gs）", "Ghostscript の絶対パス（PDF サムネイル用）"],
      ["`thumbnails_generation_timeout`", "`10`（秒）", "サムネイル生成のタイムアウト"],
      ["`minimagick_font_path`", "（未設定）", "ガント PNG 出力時のフォント。日本語表示に必須。4.1.0 より前の `rmagick_font_path` の後継"],
      [{ t: "**その他**", span: 3 }],
      ["`max_concurrent_ajax_uploads`", "`2`", "同時アップロード数の上限"],
      ["`avatar_server_url`", "`https://www.gravatar.com`", "アバター画像の取得先。社内環境では Libravatar 等に変更、または機能自体を無効化する"],
      ["`common_mark_enable_hardbreaks`", "`true`", "Markdown で改行をそのまま `<br>` にするか"],
      ["`webhook_blocklist`", "（未設定）", "Webhook の送信先として禁止するホスト・IP・ネットワーク。SSRF 対策"],
      [{ t: "**Office 文書プレビュー（7.0）**", span: 3 }],
      ["`pandoc_command`", "（未設定）", "Pandoc の絶対パス。設定すると Office／LibreOffice 文書のプレビューが有効になる"],
      ["`markdownized_preview_generation_timeout`", "`10`（秒）", "変換のタイムアウト"],
      ["`markdownized_preview_max_source_size`", "`10485760`（10MB）", "変換対象の元ファイルサイズ上限"],
      ["`markdownized_preview_max_output_size`", "`102400`（100KB）", "変換結果の保存サイズ上限"],
    ],
  }),

  h3("11.3 本書の推奨設定例"),
  pre(`# /opt/redmine/config/configuration.yml
default:
  email_delivery:
    delivery_method: :smtp
    smtp_settings:
      address: "smtp.example.local"
      port: 587
      domain: "example.local"
      authentication: :login
      user_name: "redmine@example.local"
      password: "<smtp_password>"
      enable_starttls_auto: true

  attachments_storage_path: /opt/redmine/files

  autologin_cookie_secure: true

  database_cipher_key: "<32文字以上のランダム文字列>"

  imagemagick_convert_command: /usr/bin/convert
  gs_command: /usr/bin/gs
  minimagick_font_path: /usr/share/fonts/ipa-gothic/ipag.ttf

  avatar_server_url: ""

  webhook_blocklist:
    - 10.0.0.0/8
    - 172.16.0.0/12
    - 192.168.0.0/16
    - fc00::/7

production:
  # 本番環境のみの上書きがあればここに書く`),
  warn(
    "`database_cipher_key` は**後から変更できない**。変更・紛失すると暗号化済みデータ（SCM パスワード・LDAP のバインドパスワード・二要素認証の秘密鍵）が復号できなくなる。既存データを暗号化する場合は、鍵を設定したうえで `rake db:encrypt RAILS_ENV=production` を実行する。鍵を変えたい場合は、先に `rake db:decrypt` で復号してから変更し、再度 `db:encrypt` を実行する【公式】[15]。",
  ),
  note(
    "インターネットに接続しない社内環境では、`avatar_server_url` を空にするか、管理画面の［表示］→「Gravatar を使用する」を無効にする。外部への画像取得が行われ、表示が遅くなるのを防ぐ【推奨】。",
  ),

  h3("11.4 メール送信の確認"),
  pre(`# 設定を反映
# systemctl restart redmine

# 管理画面 → 設定 → メール通知 → 画面下部の「テストメールを送信」
# 失敗した場合はログを確認する
$ tail -f /opt/redmine/log/production.log`),
  table({
    cols: [34, 66],
    head: ["症状", "確認点"],
    rows: [
      ["認証エラー（535 等）", "`user_name` / `password`、`authentication` の種別（`:login` `:plain` `:cram_md5`）"],
      ["接続できない", "ファイアウォールの外向き許可、`address` `port`、SMTP サーバー側の接続元制限"],
      ["TLS のエラー", "`enable_starttls_auto: true` の有無、サーバー証明書の検証（社内 CA を OS の信頼ストアに登録する）"],
      ["送信元が拒否される", "管理画面の［メール通知］→「送信元メールアドレス」が SMTP サーバーで許可された値か"],
    ],
  }),

  /* ================= 第12章 ================= */
  h2("管理画面からの初期設定"),
  h3("12.1 初回ログイン"),
  ol(
    "ブラウザで `https://redmine.example.local/` を開く。",
    "初期の管理者アカウント `admin` / `admin` でログインする。",
    "パスワードの変更を求められるので、パスワードポリシーに沿った値へ変更する。",
    "［個人設定］でメールアドレスを実在のアドレスに変更する。Redmine 7.0 の初期値は `admin@dummy.invalid` である【公式】[3]。",
    "言語を「日本語」に設定する。",
  ),
  warn(
    "admin アカウントを共用しないこと。構築担当者・運用担当者それぞれに個別のアカウントを作成し、必要な者のみ「システム管理者」権限を付与する。admin は非常用として残し、通常運用では使わない【推奨】。",
  ),

  h3("12.2 設定画面の構成"),
  p("［管理］→［設定］は次のタブで構成される【公式】[6]。"),
  table({
    cols: [22, 78],
    head: ["タブ", "主な設定対象"],
    rows: [
      ["全般", "アプリケーションのタイトル、ようこそメッセージ、ホスト名とパス、プロトコル、テキスト書式、1 ページあたりの表示件数"],
      ["表示", "テーマ、既定の言語、週の開始日、日付・時刻の書式、ユーザー名の表示形式、Gravatar、添付のサムネイル"],
      ["認証", "認証の要求、自動ログイン、ユーザーの自己登録、パスワードの最小長・有効期間、セッション有効期限、二要素認証"],
      ["API", "REST API の有効化、JSONP の許可"],
      ["プロジェクト", "新規プロジェクトの公開既定値、既定で有効にするモジュール・トラッカー、識別子の自動採番"],
      ["チケットトラッキング", "プロジェクト間の関連・子チケット、グループへの割り当て、進捗率の算出方法、エクスポート件数上限、一覧の既定カラム"],
      ["作業時間管理", "作業時間の記録で必須とする項目"],
      ["ファイル", "添付の最大サイズ、許可・禁止する拡張子、テキストのインライン表示サイズ、差分の表示行数、リポジトリのエンコーディング"],
      ["メール通知", "送信元アドレス、BCC での送信、平文メール、既定の通知対象イベント、ヘッダー・フッター"],
      ["受信メール", "引用部の切り詰め、除外する添付名、Web サービスでのメール取り込みの有効化と API キー"],
      ["リポジトリ", "使用する SCM、リビジョンの自動取得、リポジトリ管理 WS、コミットメッセージでのチケット参照・修正キーワード、作業時間の記録"],
    ],
  }),

  h3("12.3 初期設定の推奨値"),
  table({
    cols: [16, 30, 20, 34],
    head: ["タブ", "項目", "推奨値", "理由"],
    rows: [
      ["全般", "ホスト名とパス", "`redmine.example.local`", "通知メール内のリンク生成に使われる。誤っているとリンクが機能しない"],
      ["全般", "プロトコル", "HTTPS", "同上。HTTPS 運用なら必ず変更する"],
      ["全般", "テキストの書式", "Markdown（CommonMark）", "新規構築では Markdown を選ぶ。Textile からの変更は既存記事の表示に影響するため運用開始後の変更は避ける"],
      ["表示", "既定の言語", "日本語", "—"],
      ["表示", "Gravatar を使用する", "無効", "社内環境から外部サービスへの通信を避ける"],
      ["認証", "認証が必要", "はい", "匿名アクセスを禁止する"],
      ["認証", "ユーザーによるアカウント登録", "無効", "管理者または LDAP 連携で登録する運用にする"],
      ["認証", "パスワードの最小長", "12 以上", "既定は 8"],
      ["認証", "セッション最大時間・無操作タイムアウト", "業務実態に合わせて設定", "共用端末での放置対策"],
      ["API", "REST による Web サービスを有効にする", "連携が必要な場合のみ有効", "不要なら無効のままにする"],
      ["チケット", "チケットのエクスポート上限", "500（既定）〜必要件数", "大きすぎると CSV 出力でタイムアウトする"],
      ["ファイル", "添付ファイルの最大サイズ", "業務要件に合わせる", "nginx の `client_max_body_size` を必ず上回らないようにする"],
      ["メール通知", "送信元メールアドレス", "運用アドレス", "SMTP サーバーが許可するアドレスにする"],
      ["メール通知", "BCC でメールを送信", "有効（既定）", "受信者のアドレスが他者に見えないようにする"],
    ],
  }),
  note(
    "「テキストの書式」を運用開始後に変更すると、既存の Wiki・チケット本文の記法が崩れる。構築段階で決めること。",
  ),

  /* ================= 第13章 ================= */
  h2("ユーザー・グループ・認証"),
  h3("13.1 ユーザーの登録"),
  p("［管理］→［ユーザー］→［新しいユーザー］で作成する。主な項目は次のとおり。"),
  table({
    cols: [26, 74],
    head: ["項目", "説明"],
    rows: [
      ["ログイン ID", "作成後の変更は可能だが、履歴の表示に影響するため原則変更しない"],
      ["メールアドレス", "通知先。既存ユーザーと重複するアドレスは登録できない"],
      ["システム管理者", "全プロジェクト・全設定にアクセスできる。付与は最小限にする"],
      ["認証方式", "Redmine 内部のパスワード、または登録済みの LDAP 認証方式から選択"],
      ["パスワードの変更を要求", "初回ログイン時に変更を強制する"],
      ["メール通知", "既定の通知範囲（担当・ウォッチ中のみ、参加プロジェクトすべて など）"],
    ],
  }),
  p("退職者の扱いは、削除ではなく**ロック**を用いる。削除するとそのユーザーが作成したチケットの作成者情報が失われるためである【推奨】。"),

  h3("13.2 グループ"),
  ul(
    "複数ユーザーをまとめてプロジェクトに追加できる。組織の部・課と対応させると、異動時の権限付け替えが容易になる",
    "「チケットをグループに割り当て可能にする」設定を有効にすると、グループを担当者にできる",
    "グループ単位で二要素認証を必須にできる（Redmine 5.0 以降）[28]",
  ),

  h3("13.3 LDAP／Active Directory 連携"),
  p("［管理］→［LDAP 認証］→［新しい認証方式］で設定する。設定項目と Active Directory での例は公式 Wiki に記載がある【公式】[8]。"),
  table({
    cols: [24, 76],
    head: ["項目", "説明／AD での例"],
    rows: [
      ["名称", "画面上の識別名（例: 社内 AD）"],
      ["ホスト", "ドメインコントローラーの FQDN（例: `dc01.example.local`）"],
      ["ポート", "389（LDAP）または 636（LDAPS）"],
      ["LDAPS", "暗号化する場合に有効化。社内 CA 証明書の信頼設定が必要"],
      ["アカウント", "検索用のバインドアカウント。AD では `EXAMPLE\\svc_redmine` の形式、または DN 形式"],
      ["パスワード", "バインドアカウントのパスワード（`database_cipher_key` 設定時は DB 内で暗号化される）"],
      ["検索範囲（Base DN）", "例: `OU=Users,DC=example,DC=local`"],
      ["ログイン名属性", "AD では `sAMAccountName`"],
      ["名前の属性", "`givenName`"],
      ["苗字の属性", "`sN`"],
      ["メールの属性", "`mail`"],
      ["オンザフライ ユーザー作成", "有効にすると、初回ログイン時に Redmine のアカウントが自動作成される"],
      ["フィルター", "LDAP 検索フィルタで対象ユーザーを絞り込む"],
    ],
  }),
  warn(
    "オンザフライ作成を使う場合、LDAP 側に有効なメールアドレスが登録されていないとユーザー作成に失敗する。また、ユーザーのカスタムフィールドを「必須」にしていると同様に失敗する【公式】[8]。",
  ),
  p("接続確認には `ldapsearch` を使うと切り分けが速い【公式】[8]。"),
  pre(`$ ldapsearch -x -H ldap://dc01.example.local -D 'EXAMPLE\\svc_redmine' -W \\
    -b 'OU=Users,DC=example,DC=local' '(sAMAccountName=testuser)' sAMAccountName mail givenName sn`),

  h3("13.4 二要素認証（TOTP）"),
  ol(
    "［管理］→［設定］→［認証］で二要素認証の使用可否を設定する。",
    "利用者は［個人設定］→［二要素認証］から認証アプリを登録する。",
    "特定のグループにのみ必須化する場合は、［管理］→［グループ］で対象グループを開き、「二要素認証必須」を有効にする [28]。",
    "システム管理者のみ必須にする設定も用意されている。",
  ),
  note(
    "二要素認証の秘密鍵は DB に保存される。`database_cipher_key` を設定しておくと、この値が暗号化される【公式】[15]。",
  ),

  h3("13.5 API キー"),
  ul(
    "利用者ごとに［個人設定］画面（`/my/account`）の右側で確認・再生成できる【公式】[9]",
    "REST API の利用にはヘッダー `X-Redmine-API-Key` での送出が推奨される",
    "連携用途では、専用のユーザーを作成し、そのユーザーに必要最小限のロールを付与して API キーを発行する【推奨】",
  ),

  h3("13.6 OAuth2 アプリケーション"),
  p("Redmine 7.0 は Doorkeeper を同梱しており【実測】[14]、OAuth2 のプロバイダとして外部アプリケーションに認可を与えることができる。［管理］→［アプリケーション］から登録する。API キーを直接配布せずに外部連携を行いたい場合に使用する。"),

  h3("13.7 アカウント運用のルール"),
  table({
    cols: [26, 74],
    head: ["場面", "運用"],
    rows: [
      ["入社・参画", "LDAP 連携の場合はオンザフライ作成に任せ、プロジェクトへの追加のみ実施"],
      ["異動", "グループの所属を変更する。プロジェクトのメンバー設定は原則グループ単位で行う"],
      ["退職・離任", "ユーザーを**ロック**する。削除しない"],
      ["権限の棚卸し", "四半期ごとに、システム管理者権限の保持者とプロジェクト管理者を確認する"],
      ["パスワード", "内部認証を使う場合は最小長と有効期間を設定する。LDAP 連携時はドメイン側のポリシーに従う"],
    ],
  }),

  /* ================= 第14章 ================= */
  h2("プロジェクトと権限の設計"),
  h3("14.1 プロジェクトの作成"),
  table({
    cols: [24, 76],
    head: ["項目", "説明"],
    rows: [
      ["名称", "画面表示に使う名前"],
      ["識別子", "URL に使われる文字列。**作成後の変更は推奨されない**ため、命名規則を決めてから作成する"],
      ["説明", "プロジェクトの概要"],
      ["公開", "有効にすると、ログイン済みの全ユーザー（および設定によっては匿名ユーザー）が閲覧できる"],
      ["親プロジェクト", "階層化する場合に指定する"],
      ["モジュール", "そのプロジェクトで使用する機能（チケット追跡・作業時間・文書・Wiki・リポジトリ 等）"],
    ],
  }),
  p("プロジェクト階層は、組織（部門）で切る方法と、案件・製品で切る方法がある。チケットの串刺し集計やロールの付与範囲は親子関係に影響されるため、運用開始前に方針を決めること。"),

  h3("14.2 ロールと権限"),
  p("ロールは「どの操作ができるか」に加えて、次の可視範囲を持つ【公式】[13]。"),
  table({
    cols: [26, 74],
    head: ["設定", "選択肢"],
    rows: [
      ["チケットの可視範囲", "すべてのチケット／プライベートチケットを除く／自分が作成したチケットと自分が担当のチケットのみ"],
      ["作業時間の可視範囲", "すべての作業時間／自分が記録した作業時間のみ"],
      ["ユーザーの可視範囲", "すべての有効なユーザー／表示可能なプロジェクトのメンバーのみ"],
      ["チケットをこのロールに割り当て可能", "このロールのメンバーを担当者に指定できるかどうか"],
    ],
  }),
  p("権限はカテゴリ別に整理されている（プロジェクト／チケットトラッキング／作業時間管理／フォーラム／文書／ファイル／ニュース／リポジトリ／Wiki）【公式】[13]。"),
  p("「非メンバー」「匿名ユーザー」は削除できない組み込みロールで、**公開プロジェクトにのみ**適用される。個々のユーザーやグループに割り当てることはできず、設定はインストール全体で共通である【公式】[13]。"),

  h3("14.3 ロール設計の例"),
  table({
    cols: [18, 20, 20, 20, 22],
    head: ["権限（抜粋）", "PM", "メンバー", "参照者", "外部協力者"],
    rows: [
      ["プロジェクトの編集", "○", "—", "—", "—"],
      ["メンバーの管理", "○", "—", "—", "—"],
      ["バージョンの管理", "○", "—", "—", "—"],
      ["チケットの閲覧", "○", "○", "○", "○（自分の担当のみ）"],
      ["チケットの追加", "○", "○", "—", "○"],
      ["チケットの編集", "○", "○", "—", "自分が作成したもののみ"],
      ["チケットの削除", "○", "—", "—", "—"],
      ["作業時間の記録", "○", "○", "—", "○"],
      ["Wiki の編集", "○", "○", "—", "—"],
      ["リポジトリの閲覧", "○", "○", "○", "—"],
      ["チケットの可視範囲", "すべて", "すべて", "プライベートを除く", "自分が作成・担当のみ"],
    ],
  }),
  note(
    "外部協力者が参加するプロジェクトでは、「チケットの可視範囲」を「自分が作成したチケットと自分が担当のチケット」に設定し、プライベートチケットを併用することで、他社に見せたくない情報を分離できる【推奨】。",
  ),

  h3("14.4 トラッカー"),
  p("［管理］→［トラッカー］で定義する。トラッカーごとに、使用する標準フィールド・カスタムフィールド・既定のステータス・ワークフローを変えられる。"),
  ul(
    "既定データ投入時は「バグ」「機能」「サポート」の 3 種類が作成される",
    "トラッカーを増やしすぎると、ワークフロー定義（ロール×トラッカーの組み合わせ）の保守量が増える。3〜5 種類程度に抑えるのが扱いやすい【推奨】",
    "新規トラッカーを追加したら、必ずすべてのロールについてワークフローを設定すること。未設定だとステータスを変更できない",
  ),

  h3("14.5 チケットのステータスとワークフロー"),
  ol(
    "［管理］→［チケットのステータス］でステータスを定義する。「チケットを終了したものとして扱う」フラグを付けたステータスは、完了扱いとして集計される。",
    "［管理］→［ワークフロー］→［ステータスの遷移］で、ロールとトラッカーの組み合わせごとに、現在のステータスから遷移可能なステータスを指定する。",
    "同画面の［フィールドに対する権限］で、ステータスごとにフィールドを「読み取り専用」「必須」に設定できる。",
    "既存のワークフローは［コピー］機能で他のロール・トラッカーに複製できる。",
  ),
  table({
    cols: [22, 78],
    head: ["ステータス例", "意味"],
    rows: [
      ["新規", "登録直後。担当者未定でも可"],
      ["進行中", "着手済み"],
      ["解決", "作業は完了し、確認待ち"],
      ["フィードバック", "確認者から差し戻し、または問い合わせ中"],
      ["終了", "確認完了（終了フラグあり）"],
      ["却下", "対応しないと判断（終了フラグあり）"],
    ],
  }),

  h3("14.6 カスタムフィールド"),
  p("［管理］→［カスタムフィールド］で、チケット・プロジェクト・ユーザー・作業時間などに独自の項目を追加できる。"),
  table({
    cols: [24, 76],
    head: ["設定", "説明"],
    rows: [
      ["形式", "テキスト／長いテキスト／整数／小数／日付／真偽値／リスト／ユーザー／バージョン／キー・バリューリスト／リンク／ファイル"],
      ["必須", "入力を必須にする。LDAP のオンザフライ作成を使う場合、ユーザーのカスタムフィールドを必須にすると作成に失敗する点に注意【公式】[8]"],
      ["フィルタとして使用", "チケット一覧の絞り込み条件に出す"],
      ["検索対象", "全文検索の対象に含める"],
      ["トラッカー・プロジェクト", "使用するトラッカーとプロジェクトを限定できる"],
    ],
  }),

  h3("14.7 バージョンとカテゴリ"),
  ul(
    "**バージョン**（マイルストーン）: プロジェクト設定で作成する。チケットに「対象バージョン」を設定すると、ロードマップとガントに反映される",
    "**チケットのカテゴリ**: 機能分類・担当分類として使う。既定の担当者を紐付けられる",
    "バージョンは「共有」設定により、サブプロジェクトや同一階層のプロジェクトからも選択可能にできる",
  ),

  h3("14.8 プロジェクト設計チェックリスト"),
  table({
    cols: [8, 48, 44],
    head: ["#", "項目", "決めておくこと"],
    rows: [
      ["1", "プロジェクトの粒度", "組織で切るか、案件で切るか"],
      ["2", "識別子の命名規則", "英小文字・数字・ハイフンの組み合わせ規則"],
      ["3", "ロール構成", "何種類のロールを用意し、それぞれの可視範囲をどうするか"],
      ["4", "トラッカー構成", "種別を何にするか（3〜5 種類）"],
      ["5", "ステータス遷移", "誰がどのステータスへ動かせるか"],
      ["6", "必須項目", "登録時・完了時に必須とする項目"],
      ["7", "カスタムフィールド", "本当に必要か。フィルタ・検索の対象にするか"],
      ["8", "公開範囲", "公開プロジェクトを作るか、すべて非公開にするか"],
      ["9", "テンプレート", "新規プロジェクト作成時にコピー元にする雛形プロジェクトを用意するか"],
    ],
  }),

  /* ================= 第15章 ================= */
  h2("メール連携"),
  h3("15.1 送信（通知メール）"),
  p("送信設定は第11章の `configuration.yml` で行い、通知の内容・対象は［管理］→［設定］→［メール通知］で設定する。"),
  table({
    cols: [30, 70],
    head: ["設定", "説明"],
    rows: [
      ["送信元メールアドレス", "通知メールの From。SMTP サーバー側で許可されたアドレスにする"],
      ["BCC でメールを送信", "既定は有効。受信者同士でアドレスが見えないようにする"],
      ["平文メール", "HTML メールを送らず、テキストのみにする"],
      ["通知する操作の選択", "チケットの追加・更新・メモの追加・文書の追加など、通知対象イベントを選ぶ"],
      ["メールのヘッダ・フッタ", "全通知メールの前後に付与する定型文（注意書きや問い合わせ先）"],
    ],
  }),

  h3("15.2 受信（メールによるチケット登録）"),
  p("Redmine は受信メールからチケットを作成・更新できる。方式は 3 つある【公式】[11]。"),
  table({
    cols: [26, 74],
    head: ["方式", "rake タスク"],
    rows: [
      ["IMAP から取得", "`redmine:email:receive_imap`"],
      ["POP3 から取得", "`redmine:email:receive_pop3`"],
      ["標準入力から読み込む", "`redmine:email:read`（MTA の alias から呼び出す）"],
    ],
  }),
  h4("IMAP の主なオプション"),
  table({
    cols: [28, 72],
    head: ["オプション", "内容"],
    rows: [
      ["`host=` / `port=`", "IMAP サーバー（既定: 127.0.0.1 / 143）"],
      ["`ssl=` / `starttls=`", "暗号化の指定（既定: いずれも false）"],
      ["`username=` / `password=`", "認証情報"],
      ["`folder=`", "対象フォルダ（既定: INBOX）"],
      ["`move_on_success=` / `move_on_failure=`", "処理成功・失敗時の移動先メールボックス"],
      ["`unknown_user=`", "送信者が未登録の場合の動作（`ignore` / `accept` / `create`）"],
      ["`no_permission_check=1`", "権限チェックを行わない"],
      ["`project=`", "取り込み先プロジェクトの識別子"],
      ["`project_from_subaddress=`", "サブアドレス（`redmine+projectid@...`）から対象プロジェクトを決める"],
      ["`tracker=`", "既定のトラッカー"],
      ["`allow_override=`", "メール本文中のキーワードで上書きを許可する属性名"],
    ],
  }),
  h4("cron の設定例"),
  pre(`# 公式 Wiki の例に準じた設定（30 分ごと）
*/30 * * * * redmine cd /opt/redmine && bundle exec rake redmine:email:receive_imap \\
  RAILS_ENV=production host=imap.example.local username=redmine@example.local \\
  password=<password> ssl=1 project=support tracker=Support \\
  unknown_user=accept no_permission_check=1 \\
  move_on_success=processed move_on_failure=failed >> /var/log/redmine/email.log 2>&1`),
  warn(
    "cron の行にパスワードを直接書くと `ps` や crontab の参照で漏れる。実運用では、パスワードを 600 のファイルに置いてラッパースクリプトから読み込む方式にする【推奨】。",
  ),
  note(
    "`unknown_user=create` は、メール送信者に対して Redmine アカウントを自動作成する。社外からのメールを受け付けるアドレスでこれを有効にすると、アカウントが際限なく作られるため、`accept` または `ignore` を基本とすること。",
  ),

  h3("15.3 受信メールに関する設定"),
  p("［管理］→［設定］→［受信メール］では、引用行の切り詰め位置、除外する添付ファイル名、Web サービス経由でのメール取り込みの有効化と API キーを設定する【公式】[6]。"),

  /* ================= 第16章 ================= */
  h2("リポジトリ連携"),
  h3("16.1 対応 SCM と有効化"),
  p("［管理］→［設定］→［リポジトリ］で、使用する SCM にチェックを入れる。Subversion・Git・Mercurial・CVS・Bazaar・ファイルシステムに対応する。実行コマンドのパスは `configuration.yml` の `scm_*_command` で指定できる【実測】[15]。"),

  h3("16.2 Git の連携"),
  p("Redmine は Git リポジトリを**サーバー上のローカルパス**として参照する。リモートリポジトリの URL を直接指定することはできないため、サーバー上に bare クローンを置き、定期的に更新する【公式】[12]。"),
  pre(`# mkdir -p /srv/repos/git
# chown redmine:redmine /srv/repos/git
redmine$ cd /srv/repos/git
redmine$ git clone --bare https://git.example.local/myapp.git myapp.git`),
  p("プロジェクト設定の［リポジトリ］タブで、SCM に Git、パスに `/srv/repos/git/myapp.git` を指定する。"),
  note(
    "bare リポジトリは、Redmine の実行ユーザー（redmine）が**所有**する状態にしておくこと。別のユーザーが所有するリポジトリを Redmine から読ませようとすると、Git の dubious ownership 検査で停止する。所有者を揃えられない場合は、Redmine の実行ユーザーで `git config --global --add safe.directory <リポジトリのパス>` を設定する【実測】。開発者が同じサーバーへ push する運用にする場合は、該当ユーザーを redmine グループに加え、`chmod -R g+w` と setgid（`chmod g+s`）、`core.sharedRepository=group` を設定する。",
  ),
  h4("リモートの変更を取り込む cron"),
  pre(`# 公式 Wiki が示す設定例（10 分ごと）
*/10 * * * * redmine cd /srv/repos/git/myapp.git && \\
  git fetch origin +refs/heads/*:refs/heads/* && git reset --soft`),

  h3("16.3 Subversion の連携"),
  p("Subversion は `http://`・`svn://`・`file://` などのプロトコルで直接指定できる。認証が必要な場合はプロジェクト設定でユーザー名とパスワードを指定する（`database_cipher_key` を設定していれば DB 内で暗号化される）【公式】[12][15]。"),

  h3("16.4 リビジョンの取り込み"),
  p("既定では、リポジトリ画面を開いたときにリビジョンを取得する。履歴が長いリポジトリでは初回表示がタイムアウトすることがあるため、事前にコマンドで取り込む【公式】[12]。"),
  pre(`redmine$ cd /opt/redmine
redmine$ ./bin/rails runner "Repository.fetch_changesets" -e production`),
  p("cron で定期実行する場合は、上記を 1 日 1 回〜数回程度で実行する。あわせて、［設定］→［リポジトリ］の「リビジョンを自動取得する」を無効にすると、画面表示時の待ち時間をなくせる。"),
  h4("Web サービス経由での取り込み"),
  pre(`# 設定 → リポジトリ で「リポジトリ管理用 WS」を有効にし、APIキーを設定したうえで
$ curl "https://redmine.example.local/sys/fetch_changesets?key=<WS_KEY>&id=<project>"`),
  p("この URL を SCM サーバー側のフックから呼び出せば、コミットと同時に Redmine へ反映できる【公式】[12]。"),

  h3("16.5 コミットメッセージによるチケット操作"),
  p("［設定］→［リポジトリ］で、参照用キーワード（既定: `refs` `references` `IssueID`）と修正用キーワードを定義する。修正用キーワードには、適用するステータスと進捗率を割り当てられる。"),
  pre(`# コミットメッセージの例
fixes #1234 ログイン画面のエラーメッセージを修正

refs #1234 @2h        # 作業時間の記録を許可している場合`),
  table({
    cols: [26, 74],
    head: ["設定", "内容"],
    rows: [
      ["参照用キーワード", "チケットとコミットを関連付けるだけ"],
      ["修正用キーワード", "関連付けに加え、指定したステータス・進捗率に更新する"],
      ["コミット時に作業時間を記録", "`@2h` のような記法で作業時間を登録できるようにする"],
      ["作業時間の作業分類", "コミットから記録された作業時間に付与される分類"],
    ],
  }),

  h3("16.6 コミッターと Redmine ユーザーの対応付け"),
  p("プロジェクト設定→［リポジトリ］タブの「ユーザー」リンクから、リポジトリ上のコミッター名を Redmine ユーザーに対応付ける。これを行わないと、コミットからの作業時間記録や作業者の集計が機能しない【公式】[12]。"),
];
