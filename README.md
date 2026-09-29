# Linux サーバー / Redmine 構築・設定・運用手順書

本番想定の Linux サーバー編と、WSL 上に学習環境を作る編の 2 部構成の手順書です（Word）。WSL 上に Redmine を実構築して検証した内容を反映しています。

## 収録ファイル

| ファイル | 形式 | 内容 |
| --- | --- | --- |
| `RM-LNX-2026-01_Linuxサーバー_Redmine構築設定運用手順書.docx` | Word | — |
| `RM-WSL-2026-01_WSL学習環境_Redmine構築設定運用手順書.docx` | Word | — |

## 同梱物

- **JSON**（2 件）… `build/package-lock.json`、`build/package.json`
- **JavaScript**（9 件）… `build/build_docx.js`、`build/content_linux_1.js`、`build/content_linux_2.js`、`build/content_linux_3.js`、`build/content_wsl_1.js` ほか 4 件
- **PowerShell**（9 件）… `build/word_finalize.ps1`、`launcher/1_start_wsl.ps1`、`launcher/2_start_redmine.ps1`、`launcher/3_open_browser.ps1`、`launcher/common.ps1` ほか 4 件
- **Python**（1 件）… `build/repack.py`
- **アイコン**（1 件）… `ef0dd5d6ab81835349161c63c5ef1a42.ico`

## 補足

- 起動・停止・状態確認のショートカットを作る PowerShell を同梱しています。
- Word は `build/` の JavaScript で生成しています。

---

記載は作成時点の内容です。利用にあたっては最新の公式情報で確認してください。
