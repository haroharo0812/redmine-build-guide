/* Redmine 構築・運用 手順書（Linux 編 / WSL 編）の Word を生成する */
const fs = require("fs");
const path = require("path");
const { Packer } = require("./node_modules/docx");
const { makeDoc } = require("./engine");

const OUT = process.env.DOCX_OUT || String.raw`C:\Users\HideoA\Desktop\Calude\redmine-build-guide`;
const ORG = "Redmine 構築・運用 技術調査";
const CLS = "社内限";
const DATE = "2026-09-22";
const REV = [
  ["1.0", DATE, `初版作成（調査基準日 ${DATE}）`, "—"],
  ["1.1", DATE, "WSL 上で本書の手順を実際に通して構築し、実機で判明した相違点を反映（Gemfile.local のバージョン指定不可／bundle の path 設定／systemd の bundle パス／WSL の更新必須／PostgreSQL のポート／チェックサムの取得方法）。第II編に構築実績を追加", "—"],
  ["1.2", DATE, "第II編の学習シナリオ8（Git 連携）を実機で実施し、bare リポジトリ作成時の権限・push 権限の付与・Git の dubious ownership 対策・確認できる表示内容を追記。第I編 16.2 節にも所有者に関する注記を追加", "—"],
  ["1.3", DATE, "学習シナリオ9（REST API）を実機で実施し、一覧の既定フィルタ・PUT の応答コード・添付の 2 段階手順・不正キーでも 200 になる条件を追記（第I編 18.4 節、第II編 16.3 節）", "—"],
  ["1.4", DATE, "学習シナリオ11（バックアップとリストア）を実機で実施し、pg_dump/pg_restore のポート明示・createdb の権限・復旧確認項目を追記（第I編 19.5 節、第II編 16.4 節）", "—"],
];

const DOCS = [
  {
    blocks: [
      ...require("./content_linux_1"),
      ...require("./content_linux_2"),
      ...require("./content_linux_3"),
    ],
    file: "RM-LNX-2026-01_Linuxサーバー_Redmine構築設定運用手順書.docx",
    docNo: "RM-LNX-2026-01",
    rev: "1.4",
    series: "DOCUMENT I / BUILD & OPERATION MANUAL",
    titleLines: ["Linux サーバー／Redmine", "構築・設定・運用手順書"],
    subtitle: "第I編　全 26 章",
    title: "Linux サーバー／Redmine 構築・設定・運用手順書",
    headerLeft: "Linux サーバー／Redmine 構築・設定・運用手順書",
    classification: CLS,
    org: ORG,
    revisions: REV,
    coverRows: [
      ["文書番号", "RM-LNX-2026-01", true],
      ["文書名", "Linux サーバー／Redmine 構築・設定・運用手順書（第I編）"],
      ["版数", "第 1.4 版"],
      ["作成日", DATE + "（第 1.4 版：実機構築と学習シナリオ8・9・11 実施の結果を反映）"],
      ["調査基準日", DATE],
      ["対象", "Redmine 7.0 系（7.0.1）／Ubuntu 26.04 LTS・AlmaLinux 10／PostgreSQL／Puma／nginx"],
      ["構成", "全 26 章（構築 8 章・設定 8 章・運用 8 章・付録 2 章）"],
      ["関連文書", "RM-WSL-2026-01 WSL 学習環境 Redmine 構築・運用手順書（第II編）"],
      ["出典", "Redmine 公式 Wiki・公式リポジトリほか 28 件（第26章に収録。参照日 2026-09-22）"],
      ["確度の区分", "【公式】一次情報に記載あり　【実測】本書作成時に実際に確認　【推奨】一次情報に明示がない本書の推奨"],
      ["配布区分", CLS],
    ],
  },
  {
    blocks: [
      ...require("./content_wsl_1"),
      ...require("./content_wsl_2"),
    ],
    file: "RM-WSL-2026-01_WSL学習環境_Redmine構築設定運用手順書.docx",
    docNo: "RM-WSL-2026-01",
    rev: "1.4",
    series: "DOCUMENT II / LEARNING ENVIRONMENT MANUAL",
    titleLines: ["WSL 学習環境／Redmine", "構築・設定・運用手順書"],
    subtitle: "第II編　全 20 章",
    title: "WSL 学習環境／Redmine 構築・設定・運用手順書",
    headerLeft: "WSL 学習環境／Redmine 構築・設定・運用手順書",
    classification: CLS,
    org: ORG,
    revisions: REV,
    coverRows: [
      ["文書番号", "RM-WSL-2026-01", true],
      ["文書名", "WSL 学習環境／Redmine 構築・設定・運用手順書（第II編）"],
      ["版数", "第 1.4 版"],
      ["作成日", DATE + "（第 1.4 版：実機構築と学習シナリオ8・9・11 実施の結果を反映）"],
      ["調査基準日", DATE],
      ["用途", "学習用。Windows 端末 1 台の中に Linux＋Redmine 環境を構築し、第I編の手順を実際に試すための環境を作る"],
      ["対象端末", "Windows 11 Pro（OS ビルド 10.0.26300.9457）／Intel N95／メモリ 16 GB／WSL 2.4.11.0 → 本書の手順で 2.7.14.0 へ更新（2026-09-22 実測）"],
      ["対象ソフトウェア", "WSL 2／Ubuntu 26.04 LTS／PostgreSQL／Redmine 7.0 系"],
      ["構成", "全 20 章"],
      ["検証状況", "本書の手順を対象端末で実際に通して構築済み。結果は 20.4 節「構築実績」に収録"],
      ["関連文書", "RM-LNX-2026-01 Linux サーバー／Redmine 構築・設定・運用手順書（第I編）"],
      ["配布区分", CLS],
    ],
  },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const only = process.env.ONLY;
  for (const cfg of DOCS) {
    if (only && !cfg.file.includes(only)) continue;
    const doc = makeDoc(cfg, cfg.blocks);
    const buf = await Packer.toBuffer(doc);
    const dest = path.join(OUT, cfg.file);
    fs.writeFileSync(dest, buf);
    const chapters = cfg.blocks.filter((b) => b.type === "h2").length;
    const tables = cfg.blocks.filter((b) => b.type === "table").length;
    console.log(`OK ${cfg.file}  ${(buf.length / 1024).toFixed(0)} KB  章=${chapters} 表=${tables}`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
