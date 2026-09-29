/* 第I編 第1章〜第8章 */
const { h2, h3, h4, p, ul, ol, pre, note, warn, table } = require("./dsl");

module.exports = [
  /* ================= 第1章 ================= */
  h2("本書の目的と適用範囲"),
  h3("1.1 目的"),
  p("本書は、Linux サーバーを新規に構築し、その上にプロジェクト管理ツール Redmine を導入・設定し、継続的に運用していくまでの一連の作業を、実行可能なコマンドと設定ファイルの単位まで落として記述した手順書である。構築を担当する要員が本書の手順を上から順に実施することで、業務利用に耐える Redmine サーバーを 1 台構成で立ち上げられることを目標とする。"),
  p("あわせて、構築後に必要となるバックアップ、バージョンアップ、性能対策、セキュリティ対策、障害切り分けの手順も収録し、構築から運用までを 1 冊で参照できる構成としている。"),

  h3("1.2 対象読者"),
  ul(
    "Linux サーバーの構築・運用を担当する要員（基本的なシェル操作と vi/vim の編集操作ができること）",
    "Redmine の導入を検討している情報システム部門の担当者",
    "既存の Redmine を運用しており、手順の標準化・文書化を行いたい担当者",
  ),
  p("Ruby / Ruby on Rails の開発知識は前提としない。ただし、Redmine は Ruby on Rails で書かれたアプリケーションであるため、本書では Ruby の実行環境を整える手順を第7章で扱う。"),

  h3("1.3 適用範囲"),
  p("本書が扱う範囲と、扱わない範囲を次に示す。"),
  table({
    cols: [22, 78],
    head: ["区分", "内容"],
    rows: [
      ["扱う範囲", "OS の初期設定、PostgreSQL の構築、Ruby 実行環境の準備、Redmine 本体の導入、アプリケーションサーバー（Puma）と Web サーバー（nginx）の設定、TLS 化、管理画面からの各種設定、ユーザー・権限設計、メール連携、リポジトリ連携、プラグイン、REST API、バックアップ、バージョンアップ、性能対策、セキュリティ対策、障害切り分け"],
      ["扱わない範囲", "サーバー機器・仮想基盤の調達と設置、ネットワーク機器の設定、冗長化構成（ロードバランサー配下の複数台構成・DB のレプリケーション）の詳細設計、Redmine の派生商用製品固有の機能、プラグイン個別の使用方法"],
      ["前提とする構成", "アプリケーションと DB を同一サーバーに同居させた 1 台構成（小〜中規模）。複数台に分離する場合の考え方は第3章で触れる"],
    ],
  }),

  h3("1.4 表記規則"),
  table({
    cols: [26, 74],
    head: ["表記", "意味"],
    rows: [
      ["`# コマンド`", "root ユーザー（または sudo 付き）で実行するコマンド"],
      ["`$ コマンド`", "一般ユーザーで実行するコマンド"],
      ["`redmine$ コマンド`", "Redmine 実行用ユーザー（本書では redmine）で実行するコマンド"],
      ["`<...>`", "環境に応じて置き換える値"],
      ["【公式】", "Redmine 公式 Wiki・Microsoft Learn 等の一次情報に記載がある内容"],
      ["【実測】", "本書作成時に実際にコマンド・リポジトリを参照して確認した内容"],
      ["【推奨】", "一次情報に明示はないが、一般的な構成として本書が推奨する内容"],
    ],
  }),
  p("本書のコマンド例は、断りがない限り **Ubuntu 26.04 LTS** と **AlmaLinux 10**（RHEL 10 互換）の 2 系統を併記する。いずれか一方だけを使う場合は、該当する系統の手順のみを実施すればよい。"),

  h3("1.5 調査基準日と確度について"),
  p("本書の記述は **2026-09-22** 時点で確認できた情報に基づく。バージョン番号・パッケージ番号・URL は、この日付時点のものである。Redmine は約 3 か月ごとにマイナーバージョン、約 1 年ごとにメジャーバージョンがリリースされるため [1]、実際の構築前には第26章の出典 URL で最新の値を確認すること。"),
  warn(
    "本書に記載したバージョン番号をそのまま使用すると、すでに脆弱性修正が出ている版を導入してしまう可能性がある。導入前に必ず公式のダウンロードページで最新の安定版を確認すること。",
  ),

  /* ================= 第2章 ================= */
  h2("Redmine の製品概要とバージョン方針"),
  h3("2.1 Redmine とは"),
  p("Redmine は、Ruby on Rails で実装された Web ベースのプロジェクト管理ツールである。オープンソース（GNU GPL v2）で提供され、ライセンス費用は発生しない。1 つのインスタンスで複数プロジェクトを管理でき、プロジェクトごとに使用する機能（モジュール）を取捨選択できる点が特徴である。"),
  table({
    cols: [22, 78],
    head: ["機能", "概要"],
    rows: [
      ["チケット管理", "課題・作業・不具合などを「チケット」として登録し、担当者・期日・進捗率・優先度とともに追跡する。Redmine の中核機能"],
      ["トラッカー", "チケットの種別（バグ・機能・サポート等）。種別ごとに使用するフィールドとワークフローを変えられる"],
      ["ワークフロー", "ロールとトラッカーの組み合わせごとに、ステータスの遷移可否とフィールドの編集可否を定義する"],
      ["ガントチャート", "チケットの開始日・期日からガントチャートを生成する。PNG 画像としての出力も可能"],
      ["カレンダー", "月次カレンダー上にチケットの開始日・期日を表示する"],
      ["作業時間管理", "チケットまたはプロジェクトに対して作業時間を記録し、集計・レポート出力する"],
      ["Wiki", "プロジェクトごとの Wiki。履歴管理・差分表示に対応"],
      ["文書・ファイル", "成果物やリリース物件の配布に使用する添付領域"],
      ["ニュース・フォーラム", "プロジェクト内の告知と掲示板"],
      ["リポジトリ連携", "Git・Subversion・Mercurial・CVS・Bazaar のリポジトリを参照し、コミットとチケットを相互に紐付ける"],
      ["通知メール", "チケットの作成・更新時に関係者へメールを送信する。メール受信によるチケット登録にも対応"],
      ["REST API", "チケット・プロジェクト・ユーザー等を XML/JSON で操作する外部連携インターフェース"],
      ["Webhook", "イベント発生時に外部 URL へ通知する（Redmine 7.0 で追加）"],
      ["認証連携", "LDAP／Active Directory 連携、二要素認証（TOTP）、OAuth2 プロバイダ機能"],
      ["プラグイン・テーマ", "機能追加と外観変更を、本体を改変せずに行う仕組み"],
    ],
  }),

  h3("2.2 リリースとサポートのポリシー"),
  p("Redmine 公式のダウンロードページには、マイナーバージョンは約 3 か月ごと、メジャーバージョンは約 1 年ごとにリリースするという方針と、次のサポート区分が示されている【公式】[1]。"),
  table({
    cols: [26, 74],
    head: ["区分", "提供される修正"],
    rows: [
      ["最新のマイナーバージョン", "新機能・不具合修正・セキュリティ修正のすべて"],
      ["1 つ前のマイナーバージョン", "不具合修正とセキュリティ修正のみ"],
      ["2 つ前のマイナーバージョン", "重要なセキュリティ修正のみ（レガシー扱い）"],
      ["それ以前", "サポート対象外"],
    ],
  }),

  h3("2.3 現行バージョン（2026-09-22 時点）"),
  table({
    cols: [18, 16, 20, 46],
    head: ["バージョン", "リリース日", "位置づけ", "採否の目安"],
    rows: [
      ["7.0.1", "2026-08-26", "最新安定版", "新規構築の標準。Rails 8.1 系で、Ruby 4.0 まで対応する"],
      ["6.1.4", "2026-08-26", "1 つ前（修正のみ）", "既存資産（プラグイン）が 7.0 に未対応の場合の選択肢"],
      ["6.0.11", "2026-08-26", "レガシー（重要な修正のみ）", "既存環境の延命用。新規構築では選択しない"],
      ["5.1 以前", "—", "サポート終了", "使用しない。稼働中であれば移行計画を立てる"],
    ],
  }),
  p("上記は公式ダウンロードページの記載による【公式】[1]。"),

  h3("2.4 Redmine 7.0 の主な変更点"),
  p("6.1 系から 7.0 系での主な変更は次のとおり【公式】[3]。バージョン選定とアップグレード計画の判断材料となる。"),
  table({
    cols: [22, 78],
    head: ["分類", "変更内容"],
    rows: [
      ["基盤", "Rails 8 系へ更新。Ruby 4.0 に対応。HTML フィルタを html-pipeline から Loofah へ変更"],
      ["画面", "ヘッダーのデザイン刷新（ナビゲーションバーとユーザーメニューの導入）、添付のファイル種別アイコン表示、RTL/LTR 対応の改善"],
      ["添付・プレビュー", "Microsoft Office／LibreOffice Writer 文書のプレビュー対応（Pandoc を使用）、PDF のインライン表示、AVIF・SVG のプレビュー対応"],
      ["セキュリティ", "sudo モード（重要操作時のパスワード再入力）が既定で有効。二要素認証の改善。既定の管理者メールアドレスを `admin@dummy.invalid` に変更"],
      ["チケット", "期日の既定値をオフセットで指定可能に、プライベートチケットの既定フラグ設定、担当者ドロップダウンの並び順指定"],
      ["API・連携", "Webhook の導入、Wiki ページ API へのプロジェクト情報追加、API キー／Atom キーの利用状況の記録"],
      ["削除・非推奨", "Mantis・Trac からの移行 rake タスクを非推奨化、`icon-*` CSS クラスの削除、Raphael.js の依存を削除"],
    ],
  }),
  note(
    "Office 文書プレビューは Pandoc を外部コマンドとして呼び出す実装である。使用する場合は第11章の `pandoc_command` を設定し、サーバーに Pandoc を導入する必要がある【実測：7.0-stable の configuration.yml.example】[15]。",
  ),

  h3("2.5 採用バージョンの選定指針"),
  ol(
    "新規構築で、プラグインを使用しない、または 7.0 対応済みのプラグインのみを使う場合 → **7.0 系**を採用する。",
    "既存プラグイン・テーマが 7.0 に未対応で、かつ業務上その機能が必須である場合 → **6.1 系**を採用し、プラグイン側の 7.0 対応を待つ。",
    "いずれの場合も、採用したマイナーバージョンの最新パッチ（例: 7.0.x の最新）を導入し、以後もパッチ適用を継続する。",
  ),

  h3("2.6 導入形態の選択肢"),
  table({
    cols: [24, 40, 36],
    head: ["形態", "内容", "本書での扱い"],
    rows: [
      ["ソースアーカイブからの導入", "公式の tar.gz を展開し、Ruby 環境上で動かす。最も情報が多く、設定の自由度が高い", "本書の標準手順（第8章）"],
      ["ディストリビューションのパッケージ", "OS 側が提供する redmine パッケージを使う。バージョンが古く、Redmine 側の更新に追随しにくい", "本書では扱わない"],
      ["コンテナ（公式 Docker イメージ）", "公式イメージ `redmine` を使う。導入が速いが、コンテナ運用の知識が別途必要", "第3章で構成のみ紹介 [17]"],
      ["クラウドの提供サービス", "SaaS 型の Redmine 互換サービス", "本書では扱わない"],
    ],
  }),

  /* ================= 第3章 ================= */
  h2("システム構成と方式選定"),
  h3("3.1 論理構成"),
  p("Redmine を業務利用する場合の一般的な構成要素は次のとおりである。1 台構成では、これらをすべて同一サーバーに同居させる。"),
  table({
    cols: [26, 26, 48],
    head: ["構成要素", "本書での採用", "役割"],
    rows: [
      ["OS", "Ubuntu 26.04 LTS／AlmaLinux 10", "基盤。ユーザー管理、ファイアウォール、時刻同期、ログ管理"],
      ["データベース", "PostgreSQL", "チケット・ユーザー・設定などの永続化"],
      ["Ruby 実行環境", "Ruby 3.3 系", "Redmine 本体の実行基盤"],
      ["アプリケーションサーバー", "Puma", "Rails アプリケーションを常駐プロセスとして実行する"],
      ["Web サーバー", "nginx", "TLS 終端、静的ファイル配信、リバースプロキシ"],
      ["外部コマンド", "ImageMagick／Ghostscript／Pandoc／Git", "サムネイル生成、PDF サムネイル、Office プレビュー、リポジトリ連携"],
      ["メールサーバー", "社内 SMTP サーバー（外部）", "通知メールの送信。Redmine 自身は MTA を持たない"],
    ],
  }),

  h3("3.2 方式A：nginx＋Puma（本書の標準）"),
  p("Rails アプリケーションの標準的な構成である。Puma が Redmine を常駐プロセスとして実行し、nginx がその前段で TLS 終端とリバースプロキシを担う。"),
  ul(
    "Puma は Redmine の Gemfile にも（テスト用途として）含まれる Rack サーバーであり、Rails 本体の標準構成と一致する",
    "nginx と Puma を systemd の別ユニットとして管理でき、再起動・ログの分離が明確になる",
    "Web サーバーとアプリケーションサーバーの責務が分かれるため、片方だけの設定変更・再起動がしやすい",
  ),
  warn(
    "Redmine 7.0 の Gemfile では `puma` は **test グループ**にのみ記載されている【実測】[14]。本番導入時の定石である `bundle config set --local without 'development test'` を実行すると puma がインストールされないため、`Gemfile.local` に `gem \"puma\"` を追記する必要がある。詳細は 8.4 節で述べる。",
  ),

  h3("3.3 方式B：Apache＋Phusion Passenger"),
  p("Apache HTTP Server のモジュールとして Passenger を組み込み、Apache が Redmine のプロセスを起動・管理する構成である。社内標準の Web サーバーが Apache である場合や、既存の Redmine からの移設で設定資産を流用したい場合に選択する。最新版は Passenger 6.2.0（2026-08-18 リリース）である【実測】[23]。"),
  ul(
    "Web サーバーとアプリケーションサーバーの設定が 1 か所にまとまる",
    "Passenger のネイティブモジュールをビルドするため、Ruby やディストリビューションを更新した際に再ビルドが必要になる場合がある",
    "APT／YUM リポジトリが提供されており、パッケージでの導入も可能",
  ),

  h3("3.4 方式C：コンテナ"),
  p("公式 Docker イメージ `redmine` を使用する構成。イメージのタグは `7.0.1`／`7.0`／`7`／`latest` のように提供され、Trixie／Bookworm／Alpine の各ベースが選べる【公式】[17]。"),
  pre(`# docker compose の例（公式イメージのドキュメントに基づく）
services:
  redmine:
    image: redmine:7.0
    restart: always
    ports:
      - "8080:3000"
    environment:
      REDMINE_DB_POSTGRES: db
      REDMINE_DB_USERNAME: redmine
      REDMINE_DB_PASSWORD: <password>
      REDMINE_SECRET_KEY_BASE: <long-random-string>
    volumes:
      - ./files:/usr/src/redmine/files
  db:
    image: postgres:18
    restart: always
    environment:
      POSTGRES_USER: redmine
      POSTGRES_PASSWORD: <password>
      POSTGRES_DB: redmine
    volumes:
      - ./pgdata:/var/lib/postgresql/data`),
  note(
    "コンテナ構成では、添付ファイル（`/usr/src/redmine/files`）と DB のデータ領域を必ず永続ボリュームに出すこと。ここを忘れるとコンテナ再作成で全添付が失われる。プラグインを使う場合は `REDMINE_PLUGINS_MIGRATE` を有効にする [17]。",
  ),

  h3("3.5 方式の比較"),
  table({
    cols: [18, 28, 28, 26],
    head: ["観点", "方式A nginx＋Puma", "方式B Apache＋Passenger", "方式C コンテナ"],
    rows: [
      ["導入の手数", "中（本書の手順どおり）", "中〜大（モジュールのビルド）", "小"],
      ["設定の見通し", "Web と AP が分離し明確", "Apache 設定に集約", "環境変数に集約"],
      ["バージョンアップ", "アーカイブ差し替え＋migrate", "同左", "イメージタグの差し替え"],
      ["プラグイン導入", "容易", "容易", "イメージの再作成またはボリューム配置が必要"],
      ["運用ノウハウの要求", "Linux＋systemd", "Linux＋Apache", "Linux＋コンテナ基盤"],
      ["本書での位置づけ", "標準手順", "第10.6節に設定例", "構成の紹介のみ"],
    ],
  }),

  h3("3.6 サイジングの考え方"),
  p("Redmine の必要リソースは、同時アクセス数と蓄積チケット数に依存する。公式に具体的な推奨値の記載はないため、以下は一般的な目安として示す【推奨】。実際には構築後に第22章の方法で測定し、調整すること。"),
  table({
    cols: [22, 18, 18, 20, 22],
    head: ["規模（登録ユーザー）", "CPU", "メモリ", "ディスク", "Puma の目安"],
    rows: [
      ["〜50 名", "2 コア", "4 GB", "50 GB", "workers 2／threads 2-8"],
      ["〜200 名", "4 コア", "8 GB", "100 GB", "workers 2〜4／threads 2-8"],
      ["〜1,000 名", "8 コア", "16 GB", "200 GB 以上", "workers 4〜8／threads 2-8（DB 分離を検討）"],
    ],
  }),
  ul(
    "ディスクは添付ファイルの総量に大きく左右される。設計時に「1 人あたり年間何 MB の添付が発生するか」を見積もること",
    "Puma のワーカー 1 プロセスあたり、Redmine では概ね 300〜500 MB 程度のメモリを消費する想定で見積もる【推奨】",
    "DB を別サーバーに分離する場合は、アプリケーションサーバー側のメモリ要件が下がる",
  ),

  h3("3.7 ネットワークとポート"),
  table({
    cols: [16, 14, 22, 48],
    head: ["ポート", "プロトコル", "用途", "開放範囲"],
    rows: [
      ["22/tcp", "SSH", "運用保守", "運用端末のセグメントのみに限定する"],
      ["80/tcp", "HTTP", "HTTPS へのリダイレクト", "利用者セグメント"],
      ["443/tcp", "HTTPS", "Redmine の利用", "利用者セグメント"],
      ["3000/tcp", "HTTP", "Puma（nginx からの接続）", "ループバックのみ。外部に開放しない"],
      ["5432/tcp", "PostgreSQL", "DB 接続", "1 台構成ではループバックのみ"],
      ["25/587/tcp", "SMTP", "通知メール送信（外向き）", "社内 SMTP サーバー宛のみ許可"],
      ["389/636/tcp", "LDAP/LDAPS", "認証連携（外向き）", "ドメインコントローラー宛のみ許可"],
    ],
  }),

  h3("3.8 ディレクトリ配置とユーザー設計"),
  p("本書では次の配置を前提とする。社内標準がある場合はそれに合わせること。"),
  table({
    cols: [30, 70],
    head: ["パス／名称", "内容"],
    rows: [
      ["`/opt/redmine`", "Redmine 本体の配置先（RAILS_ROOT）"],
      ["`/opt/redmine/files`", "添付ファイルの保存先（`attachments_storage_path` の既定）"],
      ["`/opt/redmine/log`", "アプリケーションログ"],
      ["`/opt/redmine/config/database.yml`", "DB 接続定義。権限 600"],
      ["`/opt/redmine/config/configuration.yml`", "メール等のアプリケーション設定。権限 600"],
      ["`/var/backups/redmine`", "バックアップの出力先（本書の例）"],
      ["ユーザー `redmine`", "Redmine 実行用のシステムユーザー。ログインシェルは運用方針に応じて設定する"],
      ["グループ `redmine`", "`redmine` ユーザーの所属グループ"],
    ],
  }),
  warn(
    "Redmine の実行ユーザーを root にしてはならない。アプリケーションの脆弱性がそのまま OS 全体の侵害につながる。専用ユーザーを作成し、そのユーザーで Puma を起動すること。",
  ),

  /* ================= 第4章 ================= */
  h2("動作要件"),
  h3("4.1 Ruby と Rails の対応"),
  p("Redmine 公式のインストールガイドに掲載されている対応表は次のとおり【公式】[2]。"),
  table({
    cols: [18, 30, 16, 36],
    head: ["Redmine", "対応 Ruby", "Rails", "備考"],
    rows: [
      ["trunk（開発版）", "3.2, 3.3, 3.4, 4.0", "8.1", "本番では使用しない"],
      ["7.0", "3.2, 3.3, 3.4, 4.0", "8.1", "本書の標準"],
      ["6.1", "3.2, 3.3, 3.4", "7.2", "—"],
      ["6.0", "3.1, 3.2, 3.3", "7.2", "レガシー"],
    ],
  }),
  p("なお、7.0-stable の Gemfile 先頭には `ruby '>= 3.2.0', '< 4.1.0'` と記載されており、Rails は `8.1.3.1` に固定されている【実測】[14]。JRuby は非対応である【公式】[2]。"),

  h3("4.2 データベースの対応"),
  table({
    cols: [20, 20, 60],
    head: ["DBMS", "対応バージョン", "注意事項"],
    rows: [
      ["PostgreSQL", "14 以上", "本書の推奨。追加設定が最も少ない"],
      ["MySQL", "8.0〜8.4", "`transaction_isolation` を `READ-COMMITTED` に設定する必要がある。文字セットは utf8mb4"],
      ["Microsoft SQL Server", "2012 以降", "`tiny_tds` と `activerecord-sqlserver-adapter` を使用する"],
      ["SQLite3", "3", "評価・学習用途に限る。同時実行に弱く業務利用には向かない"],
    ],
  }),
  p("上記は公式のインストール要件による【公式】[2]。使用する DBMS に応じて Gemfile が読み込む gem が切り替わる仕組みで、`config/database.yml` の `adapter` 行を見て `pg`／`mysql2`／`trilogy`／`sqlite3`／`tiny_tds` を選択する【実測】[14]。"),
  note(
    "そのため、`bundle install` の前に必ず `config/database.yml` を作成しておく必要がある。未作成のまま実行すると「Please configure your config/database.yml first」という警告が出て、DB 用の gem がインストールされない。",
  ),

  h3("4.3 OS の選定"),
  p("Redmine 側に OS の制約はない。本書では次の 2 系統を対象とする。いずれも 2026-09-22 時点でリポジトリを参照して実際のパッケージ版数を確認している【実測】。"),
  table({
    cols: [24, 19, 19, 19, 19],
    head: ["OS", "Ruby", "PostgreSQL", "nginx", "備考"],
    rows: [
      ["Ubuntu 26.04 LTS（Resolute Raccoon、2026-04-23 リリース）", "3.3（ruby-full 1:3.3build1）", "18", "標準リポジトリ", "LTS。サポート期間が長い"],
      ["AlmaLinux 10（RHEL 10 互換）", "3.3.12", "16.14", "1.26.3", "RHEL 10 ではモジュール（AppStream modularity）が廃止され、通常の RPM で提供される"],
    ],
  }),
  p("Ubuntu の Ruby 版数は packages.ubuntu.com の resolute スイートの `ruby-full`、PostgreSQL は同スイートの `postgresql` メタパッケージ（18+290ubuntu1）による【実測】[22]。AlmaLinux の各版数は公式リポジトリのパッケージ一覧から取得した【実測】[26]。"),
  warn(
    "RHEL 10 系では `dnf module` によるバージョン切り替えが使えない。RHEL 8/9 の手順書に記載されている `dnf module reset ruby` / `dnf module enable ruby:3.3` は RHEL 10 では不要かつ無効である【公式】[25]。",
  ),

  h3("4.4 必要なパッケージ"),
  h4("Ubuntu 26.04 LTS の場合"),
  pre(`# apt update
# apt install -y build-essential ruby ruby-dev libyaml-dev zlib1g-dev \\
    libxml2-dev libxslt1-dev libpq-dev libffi-dev pkg-config \\
    postgresql postgresql-contrib nginx git curl \\
    imagemagick libmagickwand-dev ghostscript fonts-ipafont`),
  h4("AlmaLinux 10 の場合"),
  pre(`# dnf install -y gcc gcc-c++ make redhat-rpm-config \\
    ruby ruby-devel rubygem-bundler libyaml-devel zlib-devel \\
    libxml2-devel libxslt-devel libpq-devel libffi-devel \\
    postgresql-server postgresql-contrib nginx git curl \\
    ImageMagick ImageMagick-devel ghostscript ipa-gothic-fonts`),
  note(
    "Office 文書プレビュー（Redmine 7.0）を使う場合は、別途 Pandoc を導入する。Ubuntu は `apt install pandoc`、AlmaLinux 10 は標準リポジトリに含まれないため EPEL の有効化か公式バイナリの導入が必要になる【推奨：要確認】。",
  ),

  h3("4.5 外部コマンドの用途"),
  table({
    cols: [22, 30, 48],
    head: ["コマンド", "設定項目", "用途"],
    rows: [
      ["`convert`（ImageMagick）", "`imagemagick_convert_command`", "添付画像のサムネイル生成"],
      ["`gs`（Ghostscript）", "`gs_command`", "PDF 添付のサムネイル生成"],
      ["`pandoc`", "`pandoc_command`", "Office／LibreOffice 文書のプレビュー（Markdown 変換）"],
      ["日本語 TrueType フォント", "`minimagick_font_path`", "ガントチャートの PNG 出力で日本語を正しく描画する"],
      ["`git` / `svn` など", "`scm_git_command` ほか", "リポジトリ連携"],
    ],
  }),
  p("いずれも `config/configuration.yml` で明示的にパスを指定できる【実測】[15]。指定しない場合は PATH 上のコマンドが使われる。"),
  warn(
    "ガントチャートを PNG 出力する運用がある場合、`minimagick_font_path` に日本語フォントを設定しないと、チケット名の日本語が豆腐（□）になる。Linux では `/usr/share/fonts/ipa-gothic/ipag.ttf` のような実在パスを指定すること【公式】[15]。",
  ),

  /* ================= 第5章 ================= */
  h2("Linux サーバーの構築（OS の初期設定）"),
  h3("5.1 インストール方針"),
  ol(
    "インストールは**最小構成**（Ubuntu Server の最小インストール、AlmaLinux の Minimal Install）とし、必要なパッケージのみ後から追加する。GUI は導入しない。",
    "パーティションは、`/`・`/var`・`/opt`（または Redmine 配置先）を分離し、添付ファイルの増加が OS 領域を圧迫しないようにする【推奨】。",
    "IP アドレスは固定とし、DNS に正引き・逆引きを登録する。ホスト名は Redmine の「ホスト名とパス」設定と一致させる。",
  ),
  table({
    cols: [24, 20, 56],
    head: ["マウントポイント", "容量の目安", "用途"],
    rows: [
      ["`/`", "30 GB", "OS 本体"],
      ["`/var`", "20 GB 以上", "ログ、PostgreSQL のデータ（既定）"],
      ["`/opt`", "50 GB 以上", "Redmine 本体と添付ファイル"],
      ["`/var/backups`", "業務量に応じて", "バックアップ出力先（別ボリューム／別筐体を推奨）"],
      ["swap", "メモリと同等〜2 倍", "—"],
    ],
  }),

  h3("5.2 ホスト名・タイムゾーン・ロケール"),
  pre(`# hostnamectl set-hostname redmine.example.local
# timedatectl set-timezone Asia/Tokyo
# timedatectl status

# Ubuntu の場合のロケール
# apt install -y language-pack-ja
# localectl set-locale LANG=ja_JP.UTF-8

# AlmaLinux の場合のロケール
# dnf install -y glibc-langpack-ja
# localectl set-locale LANG=ja_JP.UTF-8`),
  note(
    "Redmine の表示言語は OS のロケールではなく、Redmine 側の「既定の言語」設定とユーザーごとの設定で決まる。OS のロケールは、ログの日時表記や DB の初期化時の照合順序に影響する。",
  ),

  h3("5.3 管理ユーザーと sudo"),
  pre(`# 運用用の管理ユーザーを作成（例: opsadmin）
# useradd -m -s /bin/bash opsadmin
# passwd opsadmin

# Ubuntu: sudo グループへ追加
# usermod -aG sudo opsadmin
# AlmaLinux: wheel グループへ追加
# usermod -aG wheel opsadmin`),
  ul(
    "root の直接ログインは禁止し、管理作業は管理ユーザー＋sudo で行う",
    "sudo の実行ログは `/var/log/auth.log`（Ubuntu）／`/var/log/secure`（AlmaLinux）に残る。第23章の監査ログ運用で参照する",
  ),

  h3("5.4 SSH の設定"),
  pre(`# /etc/ssh/sshd_config.d/99-hardening.conf を新規作成する例
PermitRootLogin no
PasswordAuthentication no      # 公開鍵認証に移行してから no にする
PubkeyAuthentication yes
AllowUsers opsadmin
ClientAliveInterval 300
ClientAliveCountMax 2

# 設定確認と反映
# sshd -t
# systemctl reload sshd`),
  warn(
    "`PasswordAuthentication no` は、公開鍵でのログインが成功することを**別セッションで確認してから**適用すること。確認前に適用し、鍵の配置を誤るとログインできなくなる。",
  ),

  h3("5.5 ファイアウォール"),
  h4("Ubuntu（ufw）"),
  pre(`# ufw default deny incoming
# ufw default allow outgoing
# ufw allow from <運用端末セグメント> to any port 22 proto tcp
# ufw allow 80/tcp
# ufw allow 443/tcp
# ufw enable
# ufw status numbered`),
  h4("AlmaLinux（firewalld）"),
  pre(`# systemctl enable --now firewalld
# firewall-cmd --permanent --add-service=http
# firewall-cmd --permanent --add-service=https
# firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="<運用端末セグメント>" service name="ssh" accept'
# firewall-cmd --permanent --remove-service=ssh
# firewall-cmd --reload
# firewall-cmd --list-all`),
  p("Puma が待ち受ける 3000/tcp と PostgreSQL の 5432/tcp は、1 台構成では外部に開放しない。それぞれループバックアドレスにのみバインドする設定を第6章・第9章で行う。"),

  h3("5.6 SELinux（AlmaLinux の場合）"),
  p("AlmaLinux は既定で SELinux が Enforcing である。nginx から Puma へリバースプロキシするには、ネットワーク接続を許可する boolean を有効にする必要がある。"),
  pre(`# getenforce
Enforcing

# nginx からバックエンドへの接続を許可する
# setsebool -P httpd_can_network_connect 1

# 既定以外のパス（/opt/redmine/public など）を nginx が読む場合のラベル付与
# dnf install -y policycoreutils-python-utils
# semanage fcontext -a -t httpd_sys_content_t "/opt/redmine/public(/.*)?"
# restorecon -Rv /opt/redmine/public

# 拒否ログの確認
# ausearch -m avc -ts recent`),
  warn(
    "SELinux を無効化（`setenforce 0` や `SELINUX=disabled`）して回避するのは避けること。上記の boolean とラベル付与で必要な通信・参照は許可できる。どうしても切り分けが必要な場合は、一時的に Permissive にして `ausearch` で拒否内容を特定し、ポリシーで許可してから Enforcing に戻す。",
  ),
  p("Ubuntu では AppArmor が動作するが、本書の構成（標準パスの nginx／PostgreSQL）では追加設定は不要である【推奨】。"),

  h3("5.7 時刻同期"),
  pre(`# Ubuntu（systemd-timesyncd）
# timedatectl show-timesync --all
# 社内 NTP を使う場合は /etc/systemd/timesyncd.conf の NTP= を設定し
# systemctl restart systemd-timesyncd

# AlmaLinux（chrony）
# dnf install -y chrony
# vi /etc/chrony.conf        # server <社内NTP> iburst を記載
# systemctl enable --now chronyd
# chronyc sources -v`),
  p("チケットの更新日時・作業時間の記録はサーバー時刻に依存する。監査の観点からも時刻同期は必須である。"),

  h3("5.8 パッケージ更新と自動更新"),
  pre(`# Ubuntu
# apt update && apt -y upgrade
# apt install -y unattended-upgrades
# dpkg-reconfigure --priority=low unattended-upgrades

# AlmaLinux
# dnf -y update
# dnf install -y dnf-automatic
# vi /etc/dnf/dnf-automatic.conf      # apply_updates = yes（方針に応じて）
# systemctl enable --now dnf-automatic.timer`),
  note(
    "自動更新を有効にする場合でも、Ruby／PostgreSQL／nginx のメジャーバージョンが上がる更新は、Redmine の動作確認なしに適用されないよう除外設定を検討すること【推奨】。",
  ),

  h3("5.9 ログ運用の基礎"),
  pre(`# journald の保存容量を制限する（/etc/systemd/journald.conf）
[Journal]
Storage=persistent
SystemMaxUse=2G
MaxRetentionSec=90day

# systemctl restart systemd-journald`),
  p("Redmine 自体のログ（`/opt/redmine/log/production.log`）は、放置すると際限なく肥大化する。logrotate の設定は第20章で扱う。"),

  h3("5.10 OS 初期設定チェックリスト"),
  table({
    cols: [8, 46, 46],
    head: ["#", "確認項目", "確認方法"],
    rows: [
      ["1", "ホスト名が設計どおりである", "`hostnamectl`"],
      ["2", "タイムゾーンが Asia/Tokyo である", "`timedatectl`"],
      ["3", "時刻が同期している", "`chronyc sources` / `timedatectl show-timesync`"],
      ["4", "root の SSH ログインが禁止されている", "`sshd -T | grep permitrootlogin`"],
      ["5", "管理ユーザーで sudo できる", "`sudo -l`"],
      ["6", "ファイアウォールが有効で、必要ポートのみ開いている", "`ufw status` / `firewall-cmd --list-all`"],
      ["7", "OS が最新パッケージに更新されている", "`apt list --upgradable` / `dnf check-update`"],
      ["8", "ディスク容量とパーティション構成が設計どおり", "`df -h` / `lsblk`"],
      ["9", "SELinux の状態を把握している（AlmaLinux）", "`getenforce`"],
      ["10", "名前解決ができる（正引き・逆引き）", "`getent hosts <FQDN>` / `dig -x <IP>`"],
    ],
  }),

  /* ================= 第6章 ================= */
  h2("データベースの構築（PostgreSQL）"),
  h3("6.1 インストールと初期化"),
  h4("Ubuntu 26.04 LTS"),
  pre(`# apt install -y postgresql postgresql-contrib
# systemctl status postgresql
# sudo -u postgres psql -c "SELECT version();"`),
  p("Ubuntu ではインストール時にクラスタが自動作成され、サービスも起動する。"),
  h4("AlmaLinux 10"),
  pre(`# dnf install -y postgresql-server postgresql-contrib
# postgresql-setup --initdb
# systemctl enable --now postgresql
# sudo -u postgres psql -c "SELECT version();"`),
  warn(
    "AlmaLinux では `postgresql-setup --initdb` を実行しないとデータディレクトリが作成されず、サービスが起動しない。",
  ),

  h3("6.2 データベースとロールの作成"),
  pre(`# sudo -u postgres psql
postgres=# CREATE ROLE redmine LOGIN ENCRYPTED PASSWORD '<db_password>' NOINHERIT;
postgres=# CREATE DATABASE redmine WITH ENCODING='UTF8' OWNER=redmine
           LC_COLLATE='C' LC_CTYPE='C' TEMPLATE=template0;
postgres=# \\l
postgres=# \\q`),
  note(
    "照合順序（LC_COLLATE）を `C` にするのは、文字列のソート順を OS ロケールに依存させず、PostgreSQL のメジャーバージョン更新時に発生しうるインデックス再構築の問題を避けるためである【推奨】。日本語のソート順に業務上の要件がある場合は、`ja_JP.UTF-8` を指定する判断もありうる。",
  ),

  h3("6.3 接続認証（pg_hba.conf）"),
  p("1 台構成では、Redmine から DB へはループバック経由で接続する。`pg_hba.conf` の位置はディストリビューションで異なる。"),
  pre(`# 位置の確認
# sudo -u postgres psql -c "SHOW hba_file;"
  Ubuntu     : /etc/postgresql/18/main/pg_hba.conf
  AlmaLinux  : /var/lib/pgsql/data/pg_hba.conf

# 以下の 2 行を追加（既存の ident/peer 行より前に置く）
host    redmine    redmine    127.0.0.1/32    scram-sha-256
host    redmine    redmine    ::1/128         scram-sha-256

# systemctl reload postgresql`),
  p("接続確認："),
  pre(`$ psql -h 127.0.0.1 -U redmine -d redmine -c "SELECT current_user, current_database();"`),

  h3("6.4 postgresql.conf の主な設定"),
  table({
    cols: [26, 18, 56],
    head: ["パラメータ", "設定例", "意味"],
    rows: [
      ["`listen_addresses`", "`'localhost'`", "1 台構成ではループバックのみ。DB を分離する場合のみ変更する"],
      ["`shared_buffers`", "物理メモリの 25%", "共有バッファ。8 GB メモリなら 2GB 程度"],
      ["`work_mem`", "8MB〜16MB", "ソート・ハッシュ 1 回あたりの作業メモリ"],
      ["`maintenance_work_mem`", "256MB", "VACUUM・インデックス作成時の作業メモリ"],
      ["`effective_cache_size`", "物理メモリの 50〜75%", "OS キャッシュを含めた見積り値。プランナが参照する"],
      ["`max_connections`", "100（既定）", "Puma の workers×threads ＋ 運用接続分を下回らないこと"],
      ["`log_min_duration_statement`", "1000", "1 秒以上かかった SQL をログに出す。性能調査に有効"],
      ["`log_line_prefix`", "`'%m [%p] %u@%d '`", "ログの行頭に時刻・プロセス・ユーザー・DB を出す"],
    ],
  }),
  warn(
    "`max_connections` は Puma の同時接続数と整合させること。Puma を workers 4 × threads 8 で動かすと最大 32 本の DB 接続が発生しうる。加えて、`config/database.yml` の `pool` を threads 数以上に設定する必要がある。",
  ),
  pre(`# 設定反映
# systemctl restart postgresql
# sudo -u postgres psql -c "SHOW shared_buffers;"`),

  h3("6.5 MySQL／MariaDB を使う場合の差分"),
  p("社内標準が MySQL 系の場合は、次の点が PostgreSQL と異なる【公式】[2][16]。"),
  ul(
    "データベースの文字セットを `utf8mb4` で作成する（`CREATE DATABASE redmine CHARACTER SET utf8mb4;`）",
    "`transaction_isolation` を `READ-COMMITTED` にする。`config/database.yml` の `variables:` 配下に記述する方法が公式の例として示されている",
    "Gemfile は `mysql2`（または `trilogy`）と `with_advisory_lock` を読み込む",
    "開発パッケージは `libmariadb-dev`（Ubuntu）／`mariadb-connector-c-devel`（AlmaLinux）が必要",
  ),
  pre(`# config/database.yml（MySQL の例。公式サンプルに準拠）
production:
  adapter: mysql2
  database: redmine
  host: localhost
  username: redmine
  password: "<db_password>"
  encoding: utf8mb4
  variables:
    transaction_isolation: "READ-COMMITTED"`),

  /* ================= 第7章 ================= */
  h2("Ruby 実行環境の準備"),
  h3("7.1 方式の選択"),
  table({
    cols: [24, 38, 38],
    head: ["方式", "利点", "注意点"],
    rows: [
      ["ディストリビューション標準", "OS のセキュリティ更新に追随する。導入が簡単", "Ruby のバージョンを選べない。OS の更新で Ruby が上がる可能性がある"],
      ["rbenv＋ruby-build", "Ruby のバージョンを固定・併存できる", "Ruby 自体のセキュリティ更新を自分で追う必要がある。ビルドに時間がかかる"],
      ["RVM", "rbenv と同様の機能", "シェル統合が強く、systemd からの起動で扱いに注意が要る"],
    ],
  }),
  p("Ubuntu 26.04（Ruby 3.3）、AlmaLinux 10（Ruby 3.3.12）はいずれも Redmine 7.0 の対応範囲（3.2〜4.0）に収まるため、本書では**ディストリビューション標準**を標準手順とする。特定のパッチバージョンに固定したい場合は 7.3 節の rbenv を使う。"),

  h3("7.2 ディストリビューション標準の Ruby を使う"),
  pre(`# Ubuntu
# apt install -y ruby ruby-dev
$ ruby -v
$ gem -v

# AlmaLinux
# dnf install -y ruby ruby-devel rubygem-bundler
$ ruby -v`),
  p("bundler の導入（Ubuntu で `bundler` が入っていない場合）："),
  pre(`# gem install bundler --no-document
$ bundler -v`),

  h3("7.3 rbenv でバージョンを固定する場合"),
  pre(`# 依存パッケージ（Ubuntu の例）
# apt install -y git build-essential libssl-dev libreadline-dev zlib1g-dev \\
    libyaml-dev libffi-dev

# redmine ユーザーのホーム配下に導入する
redmine$ git clone https://github.com/rbenv/rbenv.git ~/.rbenv
redmine$ git clone https://github.com/rbenv/ruby-build.git ~/.rbenv/plugins/ruby-build
redmine$ echo 'export PATH="$HOME/.rbenv/bin:$PATH"' >> ~/.bashrc
redmine$ echo 'eval "$(rbenv init - bash)"' >> ~/.bashrc
redmine$ exec $SHELL -l

redmine$ rbenv install 3.3.10
redmine$ rbenv global 3.3.10
redmine$ ruby -v`),
  warn(
    "rbenv を使う場合、systemd のユニットからは `.bashrc` が読み込まれないため、`ExecStart` に rbenv の shim の絶対パス（例: `/home/redmine/.rbenv/shims/bundle`）を書くか、`Environment=PATH=...` を明示する必要がある。第9章のユニット例を参照すること。",
  ),

  h3("7.4 ネイティブ拡張のビルドに必要なもの"),
  p("`bundle install` では、C 拡張を含む gem がソースからビルドされる。主な依存関係は次のとおり。"),
  table({
    cols: [22, 34, 44],
    head: ["gem", "用途", "必要な開発パッケージ"],
    rows: [
      ["`nokogiri`", "HTML/XML の解析", "`libxml2-dev` `libxslt1-dev`（Ubuntu）／`libxml2-devel` `libxslt-devel`（AlmaLinux）"],
      ["`pg`", "PostgreSQL 接続", "`libpq-dev` ／ `libpq-devel`"],
      ["`mysql2`", "MySQL 接続", "`libmariadb-dev` ／ `mariadb-connector-c-devel`"],
      ["`psych`（標準添付）", "YAML の解析", "`libyaml-dev` ／ `libyaml-devel`"],
      ["`mini_magick`", "ガントの PNG 出力", "ImageMagick 本体（`convert` コマンド）"],
      ["`ffi` ほか", "—", "`build-essential`／`gcc` `make` `redhat-rpm-config`"],
    ],
  }),
  note(
    "`libyaml-dev` が無いと Ruby 3.4 以降で `psych` のビルドに失敗する事例がある。導入前にインストールしておくと切り分けの手間が減る【推奨】。",
  ),

  h3("7.5 確認"),
  pre(`$ ruby -v          # 3.2〜4.0 の範囲であること
$ gem -v
$ bundler -v
$ cc --version     # C コンパイラが使えること`),

  /* ================= 第8章 ================= */
  h2("Redmine 本体の導入"),
  h3("8.1 実行ユーザーとディレクトリの作成"),
  pre(`# useradd -r -m -d /opt/redmine -s /bin/bash redmine
# id redmine`),
  p("`-r` はシステムアカウント（UID が通常ユーザーの範囲外）として作成する指定である。"),

  h3("8.2 アーカイブの取得と配置"),
  pre(`$ cd /tmp
$ curl -LO https://www.redmine.org/releases/redmine-7.0.1.tar.gz
$ curl -LO https://www.redmine.org/releases/redmine-7.0.1.tar.gz.sha256
$ sha256sum -c redmine-7.0.1.tar.gz.sha256
redmine-7.0.1.tar.gz: OK
$ tar xzf redmine-7.0.1.tar.gz
# rsync -a /tmp/redmine-7.0.1/ /opt/redmine/
# chown -R redmine:redmine /opt/redmine`),
  note(
    "公式は配布物と同じディレクトリに `<ファイル名>.sha256` を置いている（例: `https://www.redmine.org/releases/redmine-7.0.1.tar.gz.sha256`）。取得したアーカイブの実測値が公式値と一致することを確認した【実測】。",
  ),
  note(
    "バージョンアップ時の切り戻しを容易にするため、`/opt/redmine-7.0.1` のようにバージョン付きディレクトリへ展開し、`/opt/redmine` をそこへのシンボリックリンクにする運用も有効である【推奨】。第21章のアップグレード手順ではこの方式を前提に説明する。",
  ),
  p("Subversion で取得する場合（公式が案内する方式）："),
  pre(`$ svn co https://svn.redmine.org/redmine/branches/7.0-stable /opt/redmine`),

  h3("8.3 データベース接続定義（database.yml）"),
  pre(`redmine$ cd /opt/redmine
redmine$ cp config/database.yml.example config/database.yml
redmine$ vi config/database.yml`),
  pre(`# PostgreSQL を使う場合（production セクションのみ残す）
production:
  adapter: postgresql
  database: redmine
  host: 127.0.0.1
  port: 5432
  username: redmine
  password: "<db_password>"
  encoding: utf8
  pool: 16
  timeout: 5000`),
  pre(`# chmod 600 /opt/redmine/config/database.yml
# chown redmine:redmine /opt/redmine/config/database.yml`),
  table({
    cols: [18, 82],
    head: ["キー", "説明"],
    rows: [
      ["`adapter`", "`postgresql` / `mysql2` / `trilogy` / `sqlite3` / `sqlserver`。この値により Gemfile が読み込む DB 用 gem が決まる【実測】[14]"],
      ["`pool`", "1 プロセスあたりの DB コネクションプール数。Puma の threads 上限以上にする"],
      ["`encoding`", "PostgreSQL では `utf8`、MySQL では `utf8mb4`"],
    ],
  }),

  h3("8.4 Gemfile.local による puma の追加【重要】"),
  p("Redmine 7.0 の Gemfile では `puma` が test グループに置かれている【実測】[14]。本番導入の定石である `bundle config set --local without 'development test'` を実行すると puma が入らないため、Puma で運用する場合は `Gemfile.local` を作成して本体の Gemfile を改変せずに gem を追加する。"),
  pre(`redmine$ cat > /opt/redmine/Gemfile.local <<'EOF'
# Redmine 本体の Gemfile から eval_gemfile で読み込まれる追加定義
gem "puma"
EOF`),
  warn(
    "**バージョンを指定してはならない**。本体の Gemfile は test グループで `gem 'puma'`（バージョン指定なし＝ >= 0）と宣言しているため、`Gemfile.local` に `gem \"puma\", \"~> 8.0\"` のように書くと Bundler が次のエラーで停止する【実測：Ubuntu 26.04＋Bundler 4.0.21 で再現】。",
  ),
  pre(`[!] There was an error parsing \`Gemfile.local\`: You cannot specify the same gem twice
    with different version requirements.
You specified: puma (>= 0) and puma (~> 8.0). Bundler cannot continue.`),
  p("バージョン指定を外した `gem \"puma\"` であれば、「同じ gem が 2 回宣言されている」という警告は出るものの解決・インストールともに正常に進む【実測】。導入される版は、その時点の最新安定版（2026-09-22 時点で 8.0.2）となる[27]。"),
  p("Redmine の Gemfile 末尾には次の記述があり、`Gemfile.local` が存在すればそれを読み込む【実測】[14]。"),
  pre(`local_gemfile = File.join(File.dirname(__FILE__), "Gemfile.local")
if File.exist?(local_gemfile)
  eval_gemfile local_gemfile
end`),
  warn(
    "本体の `Gemfile` を直接編集してはならない。バージョンアップでファイルが差し替わり、変更が失われる。追加 gem は必ず `Gemfile.local` に書くこと。",
  ),

  h3("8.5 gem のインストール"),
  pre(`redmine$ cd /opt/redmine
redmine$ bundle config set --local without 'development test'
redmine$ bundle config set --local path vendor/bundle
redmine$ bundle install`),
  p("完了後、`Gemfile.lock` と `.bundle/config`、および `vendor/bundle` 配下に gem が生成される。"),
  warn(
    "`bundle config set --local path vendor/bundle` を省略すると、gem はシステムの共有ディレクトリ（Ubuntu では `/var/lib/gems/<ruby版数>`）へインストールされる。このディレクトリは root 所有であるため、**redmine ユーザーで実行すると Bundler::PermissionError で失敗する**【実測：Ubuntu 26.04＋Bundler 4.0.21 で再現】。",
  ),
  pre(`Retrying download gem from https://rubygems.org/ due to error (2/4):
Bundler::PermissionError There was an error while trying to write to
\`/var/lib/gems/3.3.0/cache/concurrent-ruby-1.3.8.gem\`.
It is likely that you need to grant write permissions for that path.`),
  table({
    cols: [26, 74],
    head: ["方式", "内容"],
    rows: [
      ["アプリ配下に入れる（本書の方式）", "`bundle config set --local path vendor/bundle`。gem が `/opt/redmine/vendor/bundle` に入り、redmine ユーザーの権限だけで完結する。複数の Redmine を同居させても干渉しない"],
      ["システム共有に入れる", "root で `bundle install` を実行する。他のアプリケーションと gem を共有するため、依存の競合が起こりうる"],
    ],
  }),
  note(
    "`path` を設定した場合、`bundle exec` は `.bundle/config` を読む必要があるため、必ずアプリケーションのディレクトリで実行する。systemd のユニットで `WorkingDirectory=/opt/redmine` を指定しているのはこのためでもある（第9章）。",
  ),

  h3("8.6 セッション用の秘密鍵の生成"),
  pre(`redmine$ bundle exec rake generate_secret_token`),
  note(
    "複数台構成（ロードバランサー配下に Redmine を複数台並べる構成）では、すべてのサーバーで**同一の** secret_token を使う必要がある。その場合は `config/configuration.yml` の `secret_token` に 30 文字以上のランダム文字列を直接記述し、全台に配布する【公式】[15]。",
  ),

  h3("8.7 データベーススキーマの作成"),
  pre(`redmine$ RAILS_ENV=production bundle exec rake db:migrate`),
  p("マイグレーションの実行内容は標準出力に表示される。エラーなく終了したら、テーブルが作成されたことを確認する。"),
  pre(`$ psql -h 127.0.0.1 -U redmine -d redmine -c "\\dt" | head`),

  h3("8.8 既定データの投入"),
  pre(`redmine$ RAILS_ENV=production REDMINE_LANG=ja bundle exec rake redmine:load_default_data`),
  p("`REDMINE_LANG=ja` を指定すると、トラッカー（バグ・機能・サポート）、チケットのステータス（新規・進行中・解決・フィードバック・終了・却下）、優先度、作業分類、既定のロールが日本語で登録される。"),
  warn(
    "既定データの投入は**初回のみ**行う。すでに運用中の環境で再実行すると、同名の項目が重複登録される。",
  ),

  h3("8.9 ディレクトリ権限"),
  pre(`redmine$ mkdir -p /opt/redmine/tmp/pdf /opt/redmine/tmp/pids /opt/redmine/public/plugin_assets
# chown -R redmine:redmine /opt/redmine/files /opt/redmine/log /opt/redmine/tmp /opt/redmine/public/plugin_assets
# chmod -R 750 /opt/redmine/files /opt/redmine/log /opt/redmine/tmp`),
  p("公式のインストール手順でも、`files`・`log`・`tmp`・`tmp/pdf`・`public/assets` に対する書き込み権限の設定が手順として示されている【公式】[2]。"),

  h3("8.10 静的アセットのコンパイル"),
  pre(`redmine$ RAILS_ENV=production bundle exec rails assets:precompile`),
  p("Redmine 7.0 は Propshaft（Rails 8 系の標準アセットパイプライン）を使用する【実測】[14]。nginx から静的ファイルを直接返す構成では、このコンパイルを実施しておく。"),

  h3("8.11 単体起動での確認"),
  pre(`redmine$ cd /opt/redmine
redmine$ RAILS_ENV=production bundle exec rails server -b 127.0.0.1 -p 3000

# 別のセッションから
$ curl -I http://127.0.0.1:3000/
HTTP/1.1 200 OK`),
  p("応答が返ることを確認したら Ctrl+C で停止する。ここまでで Redmine 本体が動作する状態になった。以降、第9章で常駐化する。"),
  table({
    cols: [8, 48, 44],
    head: ["#", "確認項目", "確認方法"],
    rows: [
      ["1", "gem が過不足なく入っている", "`bundle check`"],
      ["2", "DB に接続できる", "`RAILS_ENV=production bundle exec rails runner 'puts ActiveRecord::Base.connection.active?'`"],
      ["3", "マイグレーションがすべて適用済み", "`RAILS_ENV=production bundle exec rake db:migrate:status | tail`"],
      ["4", "既定データが投入されている", "管理画面またはテーブル `trackers` の件数"],
      ["5", "HTTP 200 が返る", "`curl -I http://127.0.0.1:3000/`"],
      ["6", "起動時エラーが出ていない", "`tail -100 /opt/redmine/log/production.log`"],
    ],
  }),
];
