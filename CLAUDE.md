# CLAUDE.md - sharks-score-app

## Why（このプロジェクトの目的）

向原シャークス（少年サッカーチーム）のスコア・試合記録管理アプリ。
保護者・コーチが試合中にスマホで得点を記録し、結果をBANDに書き出せる。

---

## Map（どこに何があるか）

```
sharks-score-app/
├── src/
│   ├── app/             → Next.js App Router（ページ・API）
│   ├── components/      → UIコンポーネント
│   ├── lib/             → 認証・Google Sheets・集計などの共通処理
│   ├── types/           → TypeScript型定義
│   └── proxy.ts        → 編集画面の認証・LINE内ブラウザ判定
├── public/              → 静的ファイル
├── CHANGELOG.md        → 変更履歴
└── README.md
```

**技術スタック**：Next.js / TypeScript / Tailwind CSS
**デプロイ**：Vercel（自動デプロイ）
**認証**：NextAuth.js（Google OAuth）

---

## Rules（ルール）

- コードを変更する前に必ず提案・承認を得る
- 変更後は必ず CHANGELOG.md に追記してからコミット
- コミット後は push まで行う（セットで実施）
- 破壊的変更（データ削除・認証変更）は必ず確認を取る
- `private_key.txt` は絶対に読まない・出力しない

---

## Workflows（どう動くか）

### 機能追加・修正
1. 要件確認 → 変更箇所の提案
2. 承認後に実装
3. CHANGELOG.md に追記（バージョンアップ）
4. git commit → feature branch に push → PR の regression 成功と機能維持を確認 → main にマージ

### デバッグ
1. エラーログ・症状を確認
2. 原因を特定して報告
3. 承認後に修正 → CHANGELOG → commit → feature branch に push → PR の regression 成功を確認 → main にマージ

---

## 機能消失防止・本番反映

- 既存機能の正本は [docs/FEATURES.md](docs/FEATURES.md)。改修前に対象機能・影響範囲を確認する。
- `tests/required-tests.json` の既存回帰テストを承認なしに削除・改名・無効化しない。機能消失につながる変更は事前に説明し承認を得る。
- 本番反映前に `npm run build` を実行し、必須回帰テスト・Lint・型検査・ビルドが成功することを確認する。
- GitHub Actions の `regression` 成功を main マージの前提とする。Vercel のビルドでも同じ検査を必須化する。
- 実機の確認結果・未検証項目を報告し、実データの変更・削除を検証目的で勝手に行わない。
