/* 第I編 第17章〜第26章 */
const { h2, h3, h4, p, ul, ol, pre, note, warn, table } = require("./dsl");

module.exports = [
  /* ================= 第17章 ================= */
  h2("プラグインとテーマ"),
  h3("17.1 プラグインの導入"),
  p("プラグインは `RAILS_ROOT/plugins`（本書では `/opt/redmine/plugins`）に配置する【公式】[10]。"),
  pre(`redmine$ cd /opt/redmine/plugins
redmine$ git clone <plugin_repository_url> <plugin_name>

# プラグインが gem を要求する場合
redmine$ cd /opt/redmine
redmine$ bundle install

# マイグレーションが含まれる場合
redmine$ RAILS_ENV=production bundle exec rake redmine:plugins:migrate

# 反映
# systemctl restart redmine`),
  p("導入後、［管理］→［プラグイン］に一覧が表示される。設定項目を持つプラグインはここから設定する。"),

  h3("17.2 アンインストール"),
  pre(`# マイグレーションを持つプラグインは先に DB をロールバックする
redmine$ RAILS_ENV=production bundle exec rake redmine:plugins:migrate NAME=<plugin_name> VERSION=0

redmine$ rm -rf /opt/redmine/plugins/<plugin_name>
# systemctl restart redmine`),
  warn(
    "ロールバックを行わずにディレクトリを削除すると、プラグインが作成したテーブルと、他テーブルに追加された列が残る。後からロールバックしようとしてもマイグレーションファイルが存在せず、手作業での削除が必要になる。必ず削除前に VERSION=0 を実行すること【公式】[10]。",
  ),
  note("プラグインのマイグレーション実行前には DB のバックアップを取得すること【公式】[10]。"),

  h3("17.3 プラグイン採用時の判断"),
  table({
    cols: [26, 74],
    head: ["確認項目", "観点"],
    rows: [
      ["対応バージョン", "導入する Redmine のメジャー・マイナーバージョンに対応しているか。未対応のまま入れると起動しなくなることがある"],
      ["更新頻度", "最終更新日。Redmine のメジャーアップに追随しているか"],
      ["ライセンス", "社内利用の可否"],
      ["代替可能性", "標準機能やカスタムフィールドで代替できないか。プラグインはアップグレードの制約要因になる"],
      ["検証環境", "本番へ入れる前に、同一構成の検証環境で動作とアップグレードを確認したか"],
    ],
  }),
  p("Redmine 本体をアップグレードする際、プラグインが未対応だと起動しない・画面が壊れるといった障害になる。プラグインの数は必要最小限にとどめるのが運用上の原則である【推奨】。"),

  h3("17.4 テーマ"),
  p("テーマは `public/themes` に配置し、［管理］→［設定］→［表示］→「テーマ」で選択する。標準では default・alternate・classic が用意されている【公式】[6]。アップグレード時には、独自テーマが新バージョンの HTML 構造に追随しているか確認が必要である【公式】[4]。"),

  /* ================= 第18章 ================= */
  h2("REST API と Webhook"),
  h3("18.1 REST API の有効化"),
  ol(
    "［管理］→［設定］→［API］で「REST による Web サービスを有効にする」にチェックを入れる【公式】[9]。",
    "API を使用するユーザーの［個人設定］（`/my/account`）で API アクセスキーを確認する。",
    "連携先から、そのキーを使って呼び出す。",
  ),

  h3("18.2 認証方式"),
  table({
    cols: [30, 70],
    head: ["方式", "内容"],
    rows: [
      ["HTTP Basic 認証", "ログイン ID とパスワードを使用する"],
      ["クエリパラメータ", "`?key=<API_KEY>` を付与する。URL に鍵が残るためログに記録される点に注意"],
      ["HTTP ヘッダー", "`X-Redmine-API-Key: <API_KEY>`。Redmine 1.1.0 以降で推奨される方式【公式】[9]"],
    ],
  }),
  warn(
    "クエリパラメータ方式は、nginx のアクセスログやプロキシのログに API キーがそのまま残る。ヘッダー方式を使用すること【推奨】。",
  ),

  h3("18.3 主なリソース"),
  table({
    cols: [26, 20, 54],
    head: ["リソース", "安定度", "主なエンドポイント"],
    rows: [
      ["チケット", "Stable（1.0）", "`/issues.json`、`/issues/:id.json`"],
      ["プロジェクト", "Stable（1.0）", "`/projects.json`、`/projects/:id.json`"],
      ["ユーザー", "Stable（1.1）", "`/users.json`、`/users/current.json`"],
      ["作業時間", "Stable（1.1）", "`/time_entries.json`"],
      ["ニュース", "Stable（1.1）", "`/news.json`"],
      ["添付ファイル", "Beta（1.3）", "`/uploads.json`、`/attachments/:id.json`"],
      ["チケットの関連", "Alpha（1.3）", "`/issues/:id/relations.json`"],
      ["Wiki ページ", "Alpha（2.2）", "`/projects/:id/wiki/:title.json`"],
    ],
  }),
  p("安定度の区分は公式 Wiki の記載による【公式】[9]。Alpha／Beta のリソースは、バージョンアップで仕様が変わる可能性がある。"),

  h3("18.4 呼び出し例"),
  pre(`# 一覧の取得
$ curl -H "X-Redmine-API-Key: <API_KEY>" \\
    "https://redmine.example.local/issues.json?limit=100&offset=0&status_id=open"

# 単一チケットを関連情報付きで取得
$ curl -H "X-Redmine-API-Key: <API_KEY>" \\
    "https://redmine.example.local/issues/1234.json?include=journals,attachments,relations"

# チケットの作成
$ curl -X POST -H "X-Redmine-API-Key: <API_KEY>" -H "Content-Type: application/json" \\
    -d '{"issue":{"project_id":"support","tracker_id":3,"subject":"テスト起票","description":"本文"}}' \\
    https://redmine.example.local/issues.json

# チケットの更新
$ curl -X PUT -H "X-Redmine-API-Key: <API_KEY>" -H "Content-Type: application/json" \\
    -d '{"issue":{"status_id":5,"notes":"対応完了"}}' \\
    https://redmine.example.local/issues/1234.json`),
  table({
    cols: [24, 76],
    head: ["パラメータ", "内容"],
    rows: [
      ["`limit` / `offset` / `page`", "ページング。1 回の取得件数の上限は既定 100 件"],
      ["`include`", "関連情報の同時取得（`journals` `attachments` `relations` `children` など）"],
      ["`custom_fields`", "カスタムフィールドの値。`{\"id\":1,\"value\":\"...\"}` の配列で指定する"],
      ["`Content-Type`", "POST/PUT では `application/json` または `application/xml` を必ず指定する【公式】[9]"],
      ["`status_id`", "チケット一覧は**既定で未完了（open）のみ**を返す。終了済みを含める場合は `status_id=*`、特定状態は `status_id=<id>`【実測】"],
    ],
  }),
  note(
    "更新（PUT）が成功したときの応答は **HTTP 204（本文なし）** である。作成（POST）は本文に作成されたオブジェクトを返す。応答本文の有無で成否を判定しないこと【実測】。",
  ),
  warn(
    "**API キーが不正でも HTTP 200 が返る構成がある。** ［設定］→［認証］の「認証が必要」が無効で、対象が公開プロジェクトの場合、キーの検証に失敗しても匿名ユーザーとして読み取りが通るためである。同じ環境で「認証が必要」を有効にすると、キー無し・不正キーはいずれも 401 になることを確認している【実測】。API を利用する環境では 12.3 節の「認証が必要」を必ず有効にすること。",
  ),

  h3("18.5 添付ファイルのアップロード"),
  p("2 段階で行う。まず `/uploads.json` にバイナリを送り、返却された token を本体のリクエストで参照する【公式】[9]。"),
  pre(`# 1) アップロード
$ curl -X POST -H "X-Redmine-API-Key: <API_KEY>" \\
    -H "Content-Type: application/octet-stream" \\
    --data-binary @report.pdf \\
    "https://redmine.example.local/uploads.json?filename=report.pdf"
{"upload":{"token":"7167.ed1ccdb093229ca1bd0b043618d88743"}}

# 2) チケットに添付
$ curl -X POST -H "X-Redmine-API-Key: <API_KEY>" -H "Content-Type: application/json" \\
    -d '{"issue":{"project_id":"support","subject":"報告書",
         "uploads":[{"token":"7167.ed1ccdb093229ca1bd0b043618d88743",
                     "filename":"report.pdf","content_type":"application/pdf"}]}}' \\
    https://redmine.example.local/issues.json`),

  h3("18.6 Webhook（Redmine 7.0）"),
  p("Redmine 7.0 で Webhook のトリガー機構が追加された【公式】[3]。イベント発生時に指定 URL へ POST する。送信先として内部ネットワークを指定されることによる SSRF を防ぐため、`configuration.yml` の `webhook_blocklist` に内部 IP・ホスト名を列挙しておく【実測】[15]。"),
  pre(`webhook_blocklist:
  - 10.0.0.0/8
  - 172.16.0.0/12
  - 192.168.0.0/16
  - fc00::/7
  - "*.internal.example.local"`),

  h3("18.7 連携時の注意"),
  ul(
    "API 用のユーザーを専用に作成し、必要なプロジェクトに必要なロールだけを与える【推奨】",
    "大量取得はページングで分割し、`limit` を大きくしすぎない",
    "API キーが漏れた場合は、該当ユーザーの個人設定画面からキーを再生成する",
    "Redmine 7.0 では API キー・Atom キーの利用状況が記録される【公式】[3]。棚卸しに利用できる",
  ),

  /* ================= 第19章 ================= */
  h2("バックアップとリストア"),
  h3("19.1 バックアップ対象"),
  p("公式が挙げるバックアップ対象は、**データベース**と**添付ファイルのディレクトリ**である【公式】[5]。実運用では、これに設定ファイルとプラグインを加える。"),
  table({
    cols: [26, 34, 40],
    head: ["対象", "パス（本書の構成）", "備考"],
    rows: [
      ["データベース", "PostgreSQL の redmine DB", "最重要。チケット・ユーザー・設定のすべて"],
      ["添付ファイル", "`/opt/redmine/files`", "`configuration.yml` の `attachments_storage_path` の値を確認すること"],
      ["設定ファイル", "`/opt/redmine/config/database.yml`、`configuration.yml`", "秘密情報を含むため保管先の権限に注意"],
      ["プラグイン・テーマ", "`/opt/redmine/plugins`、`/opt/redmine/public/themes`", "再取得できるならバージョン情報の記録でも可"],
      ["systemd／nginx 設定", "`/etc/systemd/system/redmine.service`、nginx 設定", "再構築の短縮に有効"],
    ],
  }),
  warn(
    "添付ファイルの保存先は `configuration.yml` で変更できるため、既定の `files` とは限らない。バックアップ設計の前に必ず実際の設定値を確認すること【公式】[5]。",
  ),

  h3("19.2 データベースのバックアップ"),
  pre(`# PostgreSQL（カスタム形式。公式の例に準拠）
$ pg_dump -U redmine -h 127.0.0.1 -Fc --file=/var/backups/redmine/db/redmine_$(date +%Y%m%d).dump redmine

# MySQL の場合
$ mysqldump -u redmine -p<password> redmine | gzip > /var/backups/redmine/db/redmine_$(date +%Y%m%d).sql.gz

# SQLite の場合はファイルをコピーする（database.yml に記載のパス）`),

  h3("19.3 バックアップスクリプトの例"),
  pre(`#!/bin/bash
# /usr/local/sbin/redmine-backup.sh
set -euo pipefail

BACKUP_ROOT=/var/backups/redmine
REDMINE_ROOT=/opt/redmine
KEEP_DAYS=14
STAMP=$(date +%Y%m%d_%H%M%S)

mkdir -p "$BACKUP_ROOT/db" "$BACKUP_ROOT/files" "$BACKUP_ROOT/config"

# 1) データベース
export PGPASSWORD=$(cat /etc/redmine/pgpass)   # 600 で保管
pg_dump -U redmine -h 127.0.0.1 -Fc \\
        --file="$BACKUP_ROOT/db/redmine_$STAMP.dump" redmine
unset PGPASSWORD

# 2) 添付ファイル（差分同期）
rsync -a --delete "$REDMINE_ROOT/files/" "$BACKUP_ROOT/files/"

# 3) 設定ファイル
tar czf "$BACKUP_ROOT/config/config_$STAMP.tar.gz" \\
    -C "$REDMINE_ROOT" config/database.yml config/configuration.yml

# 4) 世代管理
find "$BACKUP_ROOT/db"     -name '*.dump'    -mtime +$KEEP_DAYS -delete
find "$BACKUP_ROOT/config" -name '*.tar.gz'  -mtime +$KEEP_DAYS -delete

echo "backup finished: $STAMP"`),
  pre(`# chmod 700 /usr/local/sbin/redmine-backup.sh
# crontab -e   （root）
0 2 * * * /usr/local/sbin/redmine-backup.sh >> /var/log/redmine/backup.log 2>&1`),
  note(
    "`rsync` による差分同期だけでは、誤って削除されたファイルも同期先から消える。世代を残したい場合は、日次で `rsync --link-dest` を使うか、週次でアーカイブを別途取得する【推奨】。",
  ),

  h3("19.4 バックアップ設計の指標"),
  table({
    cols: [22, 26, 52],
    head: ["項目", "例", "決め方"],
    rows: [
      ["RPO（目標復旧時点）", "24 時間", "日次バックアップなら最大 1 日分の更新が失われる。許容できない場合は取得頻度を上げる"],
      ["RTO（目標復旧時間）", "4 時間", "リストア手順の実測値に、切り分け・判断の時間を加えて設定する"],
      ["保存世代", "日次 14 世代＋月次 12 世代", "誤操作の発見が遅れる場合を考慮し、日次だけでなく長期保存も用意する"],
      ["保管場所", "別筐体・別拠点", "同一サーバー上だけに置かない"],
      ["暗号化", "必要に応じて", "バックアップには業務情報と接続情報が含まれる"],
    ],
  }),

  h3("19.5 リストア手順"),
  ol(
    "Redmine を停止する: `systemctl stop redmine`",
    "同一バージョンの Redmine を配置する（バックアップ時と異なるバージョンにリストアしてはならない）",
    "DB をリストアする",
    "添付ファイルを戻す",
    "設定ファイルを戻す",
    "起動して確認する: `systemctl start redmine`",
  ),
  pre(`# PostgreSQL（公式の例に準拠）
$ dropdb -U postgres redmine && createdb -U postgres -O redmine redmine
$ pg_restore -U redmine -h 127.0.0.1 -d redmine /var/backups/redmine/db/redmine_20260922.dump

# MySQL
$ gunzip -c redmine_20260922.sql.gz | mysql -u redmine -p redmine

# 添付ファイル
# rsync -a /var/backups/redmine/files/ /opt/redmine/files/
# chown -R redmine:redmine /opt/redmine/files`),
  warn(
    "リストア後に `rake db:migrate` を実行する必要があるのは、バックアップ取得時より新しいバージョンの Redmine に戻す場合のみである。同一バージョンへの復旧では実行しない。",
  ),
  warn(
    "**リストア先のデータベースを作り直す際、アプリケーション用ロールでは createdb できないことがある。** 本書の手順で作成した `redmine` ロールには CREATEDB 権限がないため、`ERROR: permission denied to create database` となる【実測】。`sudo -u postgres createdb -O redmine -E UTF8 -T template0 --lc-collate=C --lc-ctype=C redmine` のように管理ロールで作成するか、あらかじめ `ALTER ROLE redmine CREATEDB;` を付与しておく。復旧手順書には、この 1 行を明記しておくこと。",
  ),
  note(
    "接続先のポートを省略すると既定の 5432 が使われる。DB を分離した構成や、同一ホストで複数のクラスタが動いている環境では、**意図しないデータベースに接続して認証エラーになる**ことがある。バックアップ・リストアのコマンドには `-p` を明示すること【実測】。",
  ),

  h3("19.6 リストア訓練"),
  p("バックアップは取得できていても復旧できないことがある。年 1 回以上、検証環境で次を確認する【推奨】。"),
  table({
    cols: [8, 46, 46],
    head: ["#", "確認項目", "合格条件"],
    rows: [
      ["1", "最新のバックアップからリストアできる", "ログイン可能・チケット一覧が表示される"],
      ["2", "添付ファイルが開ける", "リストア前後でファイル数とサイズが一致する"],
      ["3", "所要時間", "RTO 以内に完了する"],
      ["4", "手順書どおりに実施できる", "手順書の記述だけで担当者が完遂できる"],
    ],
  }),

  /* ================= 第20章 ================= */
  h2("日常運用"),
  h3("20.1 運用タスク一覧"),
  table({
    cols: [14, 34, 52],
    head: ["周期", "作業", "内容・確認方法"],
    rows: [
      ["日次", "サービス稼働確認", "`systemctl status redmine nginx postgresql`、HTTP 応答の確認"],
      ["日次", "バックアップ結果の確認", "`/var/log/redmine/backup.log` の末尾とファイルの生成"],
      ["日次", "エラーログの確認", "`grep -i error /opt/redmine/log/production.log`"],
      ["日次", "ディスク使用率", "`df -h`。80% を超えたら対処"],
      ["週次", "OS のセキュリティ更新確認", "`apt list --upgradable` / `dnf check-update --security`"],
      ["週次", "Redmine の新バージョン確認", "公式のダウンロードページ [1]"],
      ["月次", "アカウントの棚卸し", "ロック漏れ、システム管理者権限の保持者"],
      ["月次", "性能の確認", "応答時間、Puma のプロセス状況、DB のスロークエリ"],
      ["四半期", "権限の棚卸し", "ロール設定、プロジェクトのメンバー"],
      ["年次", "リストア訓練", "第19.6節"],
      ["年次", "証明書の有効期限確認", "期限の 1 か月前までに更新"],
    ],
  }),

  h3("20.2 cron 設定の一覧"),
  table({
    cols: [24, 20, 56],
    head: ["用途", "実行ユーザー", "設定例"],
    rows: [
      ["バックアップ", "root", "`0 2 * * * /usr/local/sbin/redmine-backup.sh`"],
      ["メール受信", "redmine", "`*/30 * * * * ... rake redmine:email:receive_imap ...`"],
      ["リポジトリ取り込み", "redmine", "`*/10 * * * * cd <repo> && git fetch ...`"],
      ["リビジョン反映", "redmine", "`5 * * * * cd /opt/redmine && ./bin/rails runner \"Repository.fetch_changesets\" -e production`"],
      ["セッションの掃除", "redmine", "`30 3 * * 0 cd /opt/redmine && RAILS_ENV=production bundle exec rake db:sessions:clear`"],
      ["一時ファイルの掃除", "redmine", "`40 3 * * 0 find /opt/redmine/tmp -type f -mtime +30 -delete`"],
    ],
  }),

  h3("20.3 ログの管理"),
  pre(`# /etc/logrotate.d/redmine
/opt/redmine/log/*.log {
    daily
    rotate 30
    missingok
    notifempty
    compress
    delaycompress
    copytruncate
    su redmine redmine
}`),
  table({
    cols: [34, 66],
    head: ["ログ", "内容"],
    rows: [
      ["`/opt/redmine/log/production.log`", "Rails のアプリケーションログ。例外・SQL・処理時間"],
      ["`/opt/redmine/log/puma_error.log`", "Puma の標準エラー出力"],
      ["`/var/log/nginx/redmine_access.log`", "アクセスログ。応答時間の傾向把握に使う"],
      ["`/var/log/nginx/redmine_error.log`", "nginx のエラー（502・413 など）"],
      ["`journalctl -u redmine`", "systemd 経由の起動・停止・異常終了"],
      ["PostgreSQL のログ", "スロークエリ・接続エラー"],
    ],
  }),
  note(
    "`copytruncate` を使うのは、Puma がログファイルを開いたまま保持するためである。これを付けないと、ローテート後に旧ファイルへ書き続けてしまう。",
  ),

  h3("20.4 死活監視"),
  pre(`# 監視用の簡易チェック（HTTP 応答とプロセス）
$ curl -sf -o /dev/null -w '%{http_code} %{time_total}\\n' https://redmine.example.local/login
$ systemctl is-active redmine nginx postgresql`),
  table({
    cols: [26, 34, 40],
    head: ["監視項目", "しきい値の例", "異常時の一次対応"],
    rows: [
      ["HTTP 応答コード", "200 以外が 2 回連続", "第24章の切り分け手順"],
      ["応答時間", "3 秒超が継続", "Puma・DB の負荷確認"],
      ["プロセス", "redmine / nginx / postgresql のいずれかが inactive", "`systemctl start`、ログ確認"],
      ["ディスク使用率", "80%／90%", "ログ・添付・バックアップの整理"],
      ["メモリ", "swap の継続的な使用", "Puma の workers 数を見直す"],
      ["証明書有効期限", "残り 30 日", "更新手続き"],
    ],
  }),

  h3("20.5 よく使う保守コマンド"),
  table({
    cols: [40, 60],
    head: ["目的", "コマンド"],
    rows: [
      ["Redmine のバージョン確認", "`cd /opt/redmine && RAILS_ENV=production bundle exec rake about`"],
      ["マイグレーション状態", "`RAILS_ENV=production bundle exec rake db:migrate:status`"],
      ["キャッシュの削除", "`RAILS_ENV=production bundle exec rake tmp:cache:clear`"],
      ["セッションの削除", "`RAILS_ENV=production bundle exec rake db:sessions:clear`"],
      ["利用可能な rake タスク一覧", "`bundle exec rake -T redmine`"],
      ["コンソールでの調査", "`RAILS_ENV=production bundle exec rails console`（変更操作は慎重に）"],
    ],
  }),

  /* ================= 第21章 ================= */
  h2("バージョンアップ"),
  h3("21.1 方針"),
  ol(
    "パッチバージョン（例: 7.0.1 → 7.0.2）は、セキュリティ修正が含まれるため速やかに適用する。",
    "マイナーバージョン（例: 6.1 → 7.0）は、プラグイン・テーマの対応状況を確認してから計画的に実施する。",
    "本番適用の前に、同一構成の検証環境で必ず実施し、所要時間と問題点を把握する。",
  ),

  h3("21.2 事前確認"),
  table({
    cols: [8, 48, 44],
    head: ["#", "確認項目", "確認方法"],
    rows: [
      ["1", "対象バージョンの動作要件を満たしているか", "Ruby・DB のバージョン [2]"],
      ["2", "使用中のプラグインが対象バージョンに対応しているか", "各プラグインの配布元"],
      ["3", "独自テーマが新しい画面構造に追随しているか", "検証環境での表示確認 [4]"],
      ["4", "バックアップが取得できているか", "第19章"],
      ["5", "作業時間帯と利用者への周知", "停止時間の告知"],
      ["6", "切り戻し手順の準備", "旧ディレクトリと DB バックアップの保持"],
    ],
  }),

  h3("21.3 アップグレード手順"),
  p("公式の手順に沿い、新しいディレクトリへ展開して設定と資産を引き継ぐ方式で示す【公式】[4]。"),
  ol(
    "利用者へ停止を周知し、Redmine を停止する: `systemctl stop redmine`",
    "DB と添付ファイルのバックアップを取得する（第19章）",
    "新バージョンを別ディレクトリへ展開する",
    "旧環境から設定ファイル・添付・カスタムプラグイン・独自テーマを引き継ぐ",
    "gem を導入する",
    "秘密鍵を生成する",
    "DB をマイグレーションする",
    "プラグインをマイグレーションする",
    "キャッシュを削除する",
    "シンボリックリンクを切り替え、起動して確認する",
  ),
  pre(`# 3) 展開
$ cd /tmp && curl -LO https://www.redmine.org/releases/redmine-7.0.1.tar.gz
$ tar xzf redmine-7.0.1.tar.gz
# mv /tmp/redmine-7.0.1 /opt/redmine-7.0.1
# chown -R redmine:redmine /opt/redmine-7.0.1

# 4) 引き継ぎ（config/settings.yml は上書きしないこと）
# cp -p /opt/redmine/config/database.yml      /opt/redmine-7.0.1/config/
# cp -p /opt/redmine/config/configuration.yml /opt/redmine-7.0.1/config/
# cp -p /opt/redmine/Gemfile.local            /opt/redmine-7.0.1/
# rsync -a /opt/redmine/files/                /opt/redmine-7.0.1/files/
# rsync -a /opt/redmine/plugins/              /opt/redmine-7.0.1/plugins/   # 同梱プラグインは除く
# rsync -a /opt/redmine/public/themes/        /opt/redmine-7.0.1/public/themes/

# 5〜9)
redmine$ cd /opt/redmine-7.0.1
redmine$ rm -f config/initializers/secret_token.rb      # 存在する場合のみ
redmine$ bundle config set --local without 'development test'
redmine$ bundle install
redmine$ bundle exec rake generate_secret_token
redmine$ RAILS_ENV=production bundle exec rake db:migrate
redmine$ RAILS_ENV=production bundle exec rake redmine:plugins:migrate
redmine$ RAILS_ENV=production bundle exec rake tmp:cache:clear
redmine$ RAILS_ENV=production bundle exec rails assets:precompile

# 10) 切り替え
# systemctl stop redmine
# mv /opt/redmine /opt/redmine-old-$(date +%Y%m%d)   （シンボリックリンク運用ならリンク張り替え）
# ln -sfn /opt/redmine-7.0.1 /opt/redmine
# systemctl start redmine`),
  warn(
    "`config/settings.yml` は**上書きしてはならない**【公式】[4]。このファイルは新バージョンのものを使う。設定値は DB に保存されており、ファイルの内容は初期値の定義である。",
  ),
  note(
    "同梱プラグイン（新バージョンに最初から入っているもの）を旧環境から上書きコピーしないこと。コピーするのは独自に追加したプラグインだけである【公式】[4]。",
  ),

  h3("21.4 アップグレード後の確認"),
  table({
    cols: [8, 92],
    head: ["#", "確認項目"],
    rows: [
      ["1", "ログインできる／管理画面が開ける"],
      ["2", "`rake about` でバージョンが新しくなっている"],
      ["3", "チケットの一覧・詳細・作成・更新ができる"],
      ["4", "添付ファイルの表示・ダウンロードができる"],
      ["5", "ガントチャート・カレンダーが表示される"],
      ["6", "通知メールが送信される"],
      ["7", "リポジトリの表示ができる"],
      ["8", "プラグインが有効で、設定が保持されている"],
      ["9", "［管理］→［ロールと権限］で新しい権限項目の設定を確認する【公式】[4]"],
      ["10", "`production.log` にエラーが出ていない"],
    ],
  }),

  h3("21.5 切り戻し"),
  ol(
    "`systemctl stop redmine`",
    "シンボリックリンク（またはディレクトリ）を旧バージョンへ戻す",
    "DB をアップグレード前のバックアップからリストアする（マイグレーション済みの DB は旧バージョンでは動作しない）",
    "`systemctl start redmine` で起動し、確認する",
  ),
  warn(
    "DB のマイグレーションは実行すると元に戻せないと考えること。切り戻しには必ず「アップグレード直前の DB バックアップ」が必要である。",
  ),

  /* ================= 第22章 ================= */
  h2("性能とチューニング"),
  h3("22.1 想定されるボトルネック"),
  table({
    cols: [24, 76],
    head: ["箇所", "典型的な症状と原因"],
    rows: [
      ["Puma のワーカー不足", "同時アクセス時に待たされる。ワーカー数・スレッド数が不足"],
      ["DB", "チケット一覧・検索が遅い。件数増加に対してインデックス・統計情報が追随していない"],
      ["添付ファイル", "一覧表示でサムネイル生成が重い。`convert` のタイムアウト"],
      ["ガントチャート", "表示件数が多く、描画に時間がかかる"],
      ["リポジトリ", "初回表示時の全リビジョン取得"],
      ["メモリ", "ワーカー数を増やしすぎて swap が発生"],
    ],
  }),

  h3("22.2 Puma の調整"),
  table({
    cols: [24, 24, 52],
    head: ["設定", "目安", "考え方"],
    rows: [
      ["`workers`", "CPU コア数と同じかやや少なめ", "1 ワーカーあたり 300〜500MB 程度のメモリを見込む【推奨】"],
      ["`threads`", "最小 2／最大 8", "スレッドを増やしすぎると DB 接続を消費する"],
      ["`pool`（database.yml）", "threads の最大値以上", "不足すると接続待ちで遅延する"],
      ["`max_connections`（DB）", "workers × threads ＋ 予備", "全ワーカーが最大スレッドを使う場合を想定する"],
    ],
  }),
  pre(`# 実際の使用状況の確認
$ ps -o pid,rss,cmd -C ruby
$ systemctl status redmine
$ free -h`),

  h3("22.3 データベースの調整"),
  pre(`# 遅い SQL の抽出（postgresql.conf で log_min_duration_statement=1000 を設定済みの場合）
# grep -E 'duration: [0-9]{4,}' /var/log/postgresql/postgresql-*.log | tail -50

# 統計情報の更新と肥大化の確認
$ psql -U redmine -h 127.0.0.1 -d redmine -c "VACUUM (ANALYZE);"
$ psql -U redmine -h 127.0.0.1 -d redmine -c "
  SELECT relname, n_live_tup, n_dead_tup
  FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;"

# テーブルサイズの確認
$ psql -U redmine -h 127.0.0.1 -d redmine -c "
  SELECT relname, pg_size_pretty(pg_total_relation_size(relid)) AS size
  FROM pg_catalog.pg_statio_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 10;"`),
  p("Redmine で肥大化しやすいテーブルは `journals`／`journal_details`（更新履歴）、`attachments`、`changesets`、`custom_values` である【推奨：一般的傾向】。"),

  h3("22.4 Redmine 側の設定による軽減"),
  table({
    cols: [34, 66],
    head: ["設定", "効果"],
    rows: [
      ["［全般］整形済みテキストのキャッシュ", "Wiki・チケット本文の整形結果をキャッシュし、表示を速くする"],
      ["［全般］Wiki 履歴の圧縮", "DB サイズの抑制"],
      ["［チケット］エクスポートの上限", "大量エクスポートによる長時間処理を防ぐ"],
      ["［チケット］ガントチャートの表示件数上限", "描画負荷の抑制"],
      ["［リポジトリ］リビジョンの自動取得を無効化", "画面表示時の待ち時間をなくし、cron に寄せる"],
      ["［表示］添付のサムネイル表示を無効化", "`convert` の実行回数を減らす"],
      ["［表示］Gravatar を無効化", "外部通信の削減"],
    ],
  }),

  h3("22.5 測定の方法"),
  pre(`# nginx のアクセスログに応答時間を出す（log_format を定義）
log_format timed '$remote_addr - $remote_user [$time_local] "$request" '
                 '$status $body_bytes_sent $request_time $upstream_response_time';
access_log /var/log/nginx/redmine_access.log timed;

# 遅いリクエストの抽出
# awk '$NF > 3 {print}' /var/log/nginx/redmine_access.log | tail -50

# Rails 側の処理時間（production.log）
# grep "Completed 200" /opt/redmine/log/production.log | tail -50`),
  note(
    "チューニングは必ず「測定 → 1 か所ずつ変更 → 再測定」の順で行う。複数箇所を同時に変えると、効果のあった変更が判別できない。",
  ),

  /* ================= 第23章 ================= */
  h2("セキュリティ対策"),
  h3("23.1 対策の一覧"),
  table({
    cols: [18, 30, 52],
    head: ["層", "対策", "本書での該当箇所・補足"],
    rows: [
      ["OS", "最小構成インストール／不要サービス停止", "第5章"],
      ["OS", "セキュリティ更新の適用", "5.8 節。適用状況を月次で確認する"],
      ["OS", "SSH の公開鍵認証・root ログイン禁止", "5.4 節"],
      ["OS", "ファイアウォールで必要ポートのみ開放", "5.5 節"],
      ["OS", "SELinux を Enforcing のまま運用", "5.6 節"],
      ["通信", "TLS 化と HTTP からのリダイレクト", "第10章"],
      ["通信", "TLS 1.2 以上のみ許可", "10.1 節の `ssl_protocols`"],
      ["通信", "セキュリティヘッダーの付与", "10.3 節"],
      ["アプリ", "サポート対象バージョンの維持", "第2章・第21章"],
      ["アプリ", "認証を必須にし、自己登録を無効化", "12.3 節"],
      ["アプリ", "パスワード最小長・有効期限・セッション期限", "12.3 節"],
      ["アプリ", "二要素認証の必須化", "13.4 節"],
      ["アプリ", "sudo モードの有効化（7.0 は既定で有効）", "11.2 節"],
      ["アプリ", "`database_cipher_key` による機密値の暗号化", "11.3 節"],
      ["アプリ", "Webhook のブロックリスト（SSRF 対策）", "18.6 節"],
      ["アプリ", "添付の拡張子制限", "12.2 節［ファイル］タブ"],
      ["権限", "システム管理者の最小化と棚卸し", "13.7 節"],
      ["権限", "ロールの可視範囲設計", "14.2 節"],
      ["DB", "接続をループバックに限定、強固なパスワード", "第6章"],
      ["ファイル", "設定ファイルを 600、実行ユーザーを専用化", "第8章"],
      ["バックアップ", "取得と保管場所の保護、リストア訓練", "第19章"],
    ],
  }),

  h3("23.2 脆弱性情報の入手"),
  ul(
    "Redmine 公式のニュース／セキュリティ告知を定期的に確認する（第26章の出典 [1]）",
    "Ruby・Rails・PostgreSQL・nginx・OS ディストリビューションのセキュリティ告知を購読する",
    "`bundle-audit`（Redmine の test グループに含まれる）で、導入済み gem の既知脆弱性を確認できる【実測】[14]",
  ),
  pre(`# 検証環境で gem の脆弱性を確認する例
redmine$ bundle exec bundle-audit check --update`),

  h3("23.3 監査で確認する記録"),
  table({
    cols: [30, 70],
    head: ["記録", "確認できること"],
    rows: [
      ["nginx アクセスログ", "誰が・いつ・どの URL にアクセスしたか（IP 単位）"],
      ["`production.log`", "アプリケーション側の処理とエラー"],
      ["`/var/log/auth.log`・`/var/log/secure`", "SSH ログインと sudo の実行"],
      ["Redmine のチケット履歴", "誰がいつ何を変更したか（アプリケーション内の操作）"],
      ["［管理］→［情報］", "現在のバージョン・環境情報"],
      ["API キー・Atom キーの利用記録（7.0）", "API 経由のアクセスの有無【公式】[3]"],
    ],
  }),

  h3("23.4 admin アカウントの扱い"),
  ol(
    "初期パスワードを変更する。",
    "実在のメールアドレスを設定する（7.0 の初期値は `admin@dummy.invalid`）【公式】[3]。",
    "通常運用では使用せず、個別の管理者アカウントを使う。",
    "パスワードは封緘して保管し、使用時は記録を残す【推奨】。",
  ),

  /* ================= 第24章 ================= */
  h2("トラブルシューティング"),
  h3("24.1 切り分けの手順"),
  ol(
    "利用者の事象を特定する（全員か一部か、全画面か特定画面か、いつからか）。",
    "`curl -I https://<host>/` で外部からの応答を確認する。",
    "`curl -I http://127.0.0.1:3000/` で Puma 単体の応答を確認する。ここで応答があれば nginx 側、無ければ Redmine 側の問題。",
    "`systemctl status redmine nginx postgresql` で各サービスの状態を見る。",
    "`journalctl -u redmine -n 200`、`/opt/redmine/log/production.log`、`/var/log/nginx/redmine_error.log` を確認する。",
    "直近の変更（設定変更・更新・プラグイン追加）を確認する。",
  ),

  h3("24.2 症状別の対応"),
  table({
    cols: [24, 30, 46],
    head: ["症状", "主な原因", "確認・対処"],
    rows: [
      ["502 Bad Gateway", "Puma が起動していない／ポート・ソケットの不一致", "`systemctl status redmine`、`ss -lntp | grep 3000`、nginx の `proxy_pass` 先"],
      ["413 Request Entity Too Large", "nginx の `client_max_body_size` 不足", "nginx 設定を Redmine の添付上限より大きくする"],
      ["504 Gateway Time-out", "処理に時間がかかっている", "`proxy_read_timeout` の延長、遅い処理（リポジトリ取り込み・大量エクスポート）の特定"],
      ["500 Internal Server Error", "アプリ例外", "`production.log` の末尾のスタックトレース。直近のプラグイン追加を疑う"],
      ["起動しない（bundle）", "gem の不足・ビルド失敗", "`bundle check`、開発パッケージの不足（7.4 節）"],
      ["起動しない（DB）", "接続情報の誤り／DB 停止", "`psql` で手動接続、`database.yml` の値"],
      ["CSS が当たらない", "アセット未コンパイル／nginx の root 誤り", "`rails assets:precompile` の実行、`root /opt/redmine/public`"],
      ["メールが届かない", "SMTP 設定・送信元の制限", "11.4 節の表、テストメール機能"],
      ["添付がアップロードできない", "権限・ディスク容量・nginx 上限", "`files` の所有者と権限、`df -h`"],
      ["サムネイルが出ない", "ImageMagick／Ghostscript の未導入・パス誤り", "`convert -version`、`configuration.yml` の設定"],
      ["ガントの日本語が化ける", "`minimagick_font_path` の未設定", "日本語フォントのパスを設定して再起動"],
      ["リポジトリが表示されない", "パス誤り・権限・bare でない", "redmine ユーザーで `git log` が実行できるか確認"],
      ["LDAP でログインできない", "バインド情報・Base DN・属性名", "`ldapsearch` で同じ条件を試す（13.3 節）"],
      ["特定ユーザーだけ画面が違う", "ロールの可視範囲設定", "［管理］→［ロールと権限］"],
      ["動作が全体的に遅い", "リソース不足・DB", "第22章"],
    ],
  }),

  h3("24.3 調査に使うコマンド"),
  pre(`# リッスンしているポート
$ ss -lntp

# プロセスとメモリ
$ ps aux | grep -E 'puma|nginx|postgres' | grep -v grep
$ free -h

# ディスク
$ df -h
$ du -sh /opt/redmine/files /opt/redmine/log

# ログの確認
$ tail -200 /opt/redmine/log/production.log
$ journalctl -u redmine --since "1 hour ago" --no-pager
$ tail -100 /var/log/nginx/redmine_error.log

# 設定の妥当性
# nginx -t
$ cd /opt/redmine && RAILS_ENV=production bundle exec rake about`),
  note(
    "調査の記録（実施したコマンドとその結果、変更内容と時刻）を残すこと。同じ事象が再発した際の復旧時間が大きく変わる。",
  ),

  /* ================= 第25章 ================= */
  h2("付録"),
  h3("25.1 コマンド早見表"),
  table({
    cols: [34, 66],
    head: ["目的", "コマンド"],
    rows: [
      ["サービスの起動・停止・再起動", "`systemctl {start|stop|restart|reload} redmine`"],
      ["状態確認", "`systemctl status redmine nginx postgresql`"],
      ["ログ追尾", "`journalctl -u redmine -f` / `tail -f /opt/redmine/log/production.log`"],
      ["バージョン確認", "`cd /opt/redmine && RAILS_ENV=production bundle exec rake about`"],
      ["gem の整合性", "`bundle check`"],
      ["DB マイグレーション", "`RAILS_ENV=production bundle exec rake db:migrate`"],
      ["プラグインのマイグレーション", "`RAILS_ENV=production bundle exec rake redmine:plugins:migrate`"],
      ["プラグインのロールバック", "`... redmine:plugins:migrate NAME=<name> VERSION=0`"],
      ["秘密鍵の生成", "`bundle exec rake generate_secret_token`"],
      ["既定データ投入（初回のみ）", "`RAILS_ENV=production REDMINE_LANG=ja bundle exec rake redmine:load_default_data`"],
      ["キャッシュ削除", "`RAILS_ENV=production bundle exec rake tmp:cache:clear`"],
      ["セッション削除", "`RAILS_ENV=production bundle exec rake db:sessions:clear`"],
      ["機密値の暗号化・復号", "`rake db:encrypt` / `rake db:decrypt`（RAILS_ENV=production）"],
      ["リビジョン取り込み", "`./bin/rails runner \"Repository.fetch_changesets\" -e production`"],
      ["メール受信", "`bundle exec rake redmine:email:receive_imap RAILS_ENV=production ...`"],
      ["DB バックアップ", "`pg_dump -U redmine -h 127.0.0.1 -Fc --file=<out> redmine`"],
      ["DB リストア", "`pg_restore -U redmine -h 127.0.0.1 -d redmine <file>`"],
      ["アセットのコンパイル", "`RAILS_ENV=production bundle exec rails assets:precompile`"],
      ["rake タスク一覧", "`bundle exec rake -T redmine`"],
    ],
  }),

  h3("25.2 設定ファイル一覧"),
  table({
    cols: [38, 34, 28],
    head: ["パス", "内容", "変更後の反映方法"],
    rows: [
      ["`/opt/redmine/config/database.yml`", "DB 接続定義", "`systemctl restart redmine`"],
      ["`/opt/redmine/config/configuration.yml`", "メール・添付・外部コマンド等", "`systemctl restart redmine`"],
      ["`/opt/redmine/Gemfile.local`", "追加 gem（puma 等）", "`bundle install` 後に restart"],
      ["`/opt/redmine/config/puma.rb`", "Puma の動作設定", "`systemctl restart redmine`"],
      ["`/etc/systemd/system/redmine.service`", "サービス定義", "`systemctl daemon-reload` → restart"],
      ["nginx の `redmine.conf`", "Web サーバー設定", "`nginx -t` → `systemctl reload nginx`"],
      ["`postgresql.conf` / `pg_hba.conf`", "DB の設定・接続認証", "`systemctl restart` / `reload postgresql`"],
      ["`/etc/logrotate.d/redmine`", "ログのローテート", "次回実行時"],
    ],
  }),

  h3("25.3 構築完了チェックシート"),
  table({
    cols: [8, 56, 36],
    head: ["#", "確認項目", "該当章"],
    rows: [
      ["1", "OS の初期設定が完了している（10 項目）", "5.10"],
      ["2", "PostgreSQL に redmine ユーザーで接続できる", "6.3"],
      ["3", "Ruby のバージョンが動作要件内である", "7.5"],
      ["4", "`bundle check` が通る", "8.11"],
      ["5", "マイグレーションが完了している", "8.7"],
      ["6", "既定データが投入されている", "8.8"],
      ["7", "systemd で自動起動する", "9.3"],
      ["8", "HTTPS でアクセスでき、HTTP がリダイレクトされる", "10.5"],
      ["9", "テストメールが届く", "11.4"],
      ["10", "admin のパスワード・メールアドレスを変更した", "12.1"],
      ["11", "認証が必須、自己登録が無効になっている", "12.3"],
      ["12", "ロール・トラッカー・ワークフローを設計どおり設定した", "第14章"],
      ["13", "バックアップが cron で動作し、出力を確認した", "19.3"],
      ["14", "監視項目を設定した", "20.4"],
      ["15", "リストア手順を実施して復旧できることを確認した", "19.6"],
    ],
  }),

  h3("25.4 用語"),
  table({
    cols: [24, 76],
    head: ["用語", "意味"],
    rows: [
      ["RAILS_ROOT", "Redmine 本体を配置したディレクトリ。本書では `/opt/redmine`"],
      ["RAILS_ENV", "実行環境の指定。本番は `production`"],
      ["Bundler", "Ruby の依存ライブラリ（gem）管理ツール。`Gemfile` と `Gemfile.lock` で構成を固定する"],
      ["rake", "Ruby のタスク実行ツール。Redmine の保守タスクはこれで提供される"],
      ["Puma", "Rails アプリケーションを実行する Rack サーバー"],
      ["Passenger", "Apache／nginx に組み込んで Rails を実行するアプリケーションサーバー"],
      ["マイグレーション", "DB スキーマをバージョン管理された手順で変更する仕組み"],
      ["トラッカー", "チケットの種別。使用フィールドとワークフローを種別ごとに変えられる"],
      ["ワークフロー", "ロールとトラッカーごとに定義するステータス遷移とフィールド権限"],
      ["モジュール", "プロジェクト単位で有効・無効を切り替える機能の単位"],
      ["sudo モード", "重要操作時にパスワードの再入力を求める Redmine の機能"],
    ],
  }),

  /* ================= 第26章 ================= */
  h2("出典一覧"),
  p("本書の記述の根拠とした情報源を示す。すべて 2026-09-22 に参照した。"),
  table({
    cols: [8, 34, 58],
    head: ["#", "出典", "URL・参照内容"],
    rows: [
      ["1", "Redmine 公式 Wiki: Download", "https://www.redmine.org/projects/redmine/wiki/Download ／現行バージョン（7.0.1・6.1.4・6.0.11、いずれも 2026-08-26）とサポートポリシー"],
      ["2", "Redmine 公式 Wiki: RedmineInstall", "https://www.redmine.org/projects/redmine/wiki/RedmineInstall ／Ruby・Rails・DB の対応表とインストール手順"],
      ["3", "Redmine 公式 Wiki: Changelog 7.0", "https://www.redmine.org/projects/redmine/wiki/Changelog_7_0 ／7.0 の新機能と変更点"],
      ["4", "Redmine 公式 Wiki: RedmineUpgrade", "https://www.redmine.org/projects/redmine/wiki/RedmineUpgrade ／アップグレード手順"],
      ["5", "Redmine 公式 Wiki: RedmineBackupRestore", "https://www.redmine.org/projects/redmine/wiki/RedmineBackupRestore ／バックアップとリストア"],
      ["6", "Redmine 公式 Wiki: RedmineSettings", "https://www.redmine.org/projects/redmine/wiki/RedmineSettings ／管理画面の設定項目"],
      ["7", "Redmine 公式 Wiki: EmailConfiguration", "https://www.redmine.org/projects/redmine/wiki/EmailConfiguration ／SMTP 設定例"],
      ["8", "Redmine 公式 Wiki: RedmineLDAP", "https://www.redmine.org/projects/redmine/wiki/RedmineLDAP ／LDAP／AD 連携の設定項目"],
      ["9", "Redmine 公式 Wiki: Rest API", "https://www.redmine.org/projects/redmine/wiki/Rest_api ／API の有効化・認証・リソース一覧"],
      ["10", "Redmine 公式 Wiki: Plugins", "https://www.redmine.org/projects/redmine/wiki/Plugins ／プラグインの導入・削除手順"],
      ["11", "Redmine 公式 Wiki: RedmineReceivingEmails", "https://www.redmine.org/projects/redmine/wiki/RedmineReceivingEmails ／メール受信の rake タスクとオプション"],
      ["12", "Redmine 公式 Wiki: RedmineRepositories", "https://www.redmine.org/projects/redmine/wiki/RedmineRepositories ／リポジトリ連携"],
      ["13", "Redmine 公式 Wiki: RedmineRoles", "https://www.redmine.org/projects/redmine/wiki/RedmineRoles ／ロールと権限"],
      ["14", "Redmine 7.0-stable Gemfile", "https://raw.githubusercontent.com/redmine/redmine/7.0-stable/Gemfile ／Ruby・Rails のバージョン指定、puma が test グループにある点、Gemfile.local の読み込み"],
      ["15", "Redmine 7.0-stable configuration.yml.example", "https://raw.githubusercontent.com/redmine/redmine/7.0-stable/config/configuration.yml.example ／設定項目の全一覧"],
      ["16", "Redmine 7.0-stable database.yml.example", "https://raw.githubusercontent.com/redmine/redmine/7.0-stable/config/database.yml.example ／DB 接続定義の書式"],
      ["17", "Docker 公式イメージ redmine", "https://hub.docker.com/_/redmine ／タグ一覧と環境変数"],
      ["18", "Microsoft Learn: Install WSL", "https://learn.microsoft.com/en-us/windows/wsl/install"],
      ["19", "Microsoft Learn: Basic commands for WSL", "https://learn.microsoft.com/en-us/windows/wsl/basic-commands"],
      ["20", "Microsoft Learn: Advanced settings configuration in WSL", "https://learn.microsoft.com/en-us/windows/wsl/wsl-config"],
      ["21", "microsoft/WSL リリース（GitHub API）", "https://api.github.com/repos/microsoft/WSL/releases/latest ／最新版 2.7.14（2026-09-11）"],
      ["22", "Ubuntu パッケージ検索", "https://packages.ubuntu.com/ ／resolute（26.04 LTS）の ruby-full 1:3.3build1、postgresql 18+290ubuntu1"],
      ["23", "phusion/passenger リリース（GitHub API）", "https://api.github.com/repos/phusion/passenger/releases/latest ／6.2.0（2026-08-18）"],
      ["24", "ComputingForGeeks: Install Redmine on Ubuntu", "https://computingforgeeks.com/install-redmine-on-ubuntu-linux/ ／Puma の systemd ユニットと nginx 設定の実例（第三者記事）"],
      ["25", "Red Hat 公式ドキュメント: Considerations in adopting RHEL 10", "https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/10/html-single/considerations_in_adopting_rhel_10/index ／RHEL 10 でモジュール（modularity）が提供されないこと"],
      ["26", "AlmaLinux 公式リポジトリ", "https://repo.almalinux.org/almalinux/10/AppStream/x86_64/os/Packages/ ／ruby 3.3.12、nginx 1.26.3、postgresql-server 16.14（2026-09-22 実測）"],
      ["27", "RubyGems API", "https://rubygems.org/api/v1/gems/puma.json ／puma 8.0.2（2026-05-26）"],
      ["28", "Redmine.JP", "https://redmine.jp/ ／グループ単位での二要素認証必須化の設定（日本語解説）"],
    ],
  }),
  p("本書の記述のうち、【推奨】と記した内容は上記出典に明示がない事項であり、一般的な構成・運用として本書が示したものである。採用にあたっては各組織の基準に照らして判断すること。"),
];
