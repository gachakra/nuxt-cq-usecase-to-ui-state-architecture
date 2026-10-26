# Codex Multi-Agent 運用

## 目的と位置づけ

この文書は、Codex の1つの Coordinator チャットから Developer・Reviewer・Designer を専門サブエージェントとして協働させるための運用規則です。

目標は単に Agent の人数や自動レビュー回数を増やすことではありません。**独立した設計判断とレビュー品質を維持しながら、Agent 間の連絡・修正・再レビュー・ユーザーによる進行管理の負担を減らすこと**です。

アプリケーション側の確定仕様は [Architecture Specification](../architecture/README.md)、Repository の Agent 共通規則は [AGENTS.md](../../AGENTS.md) が優先します。Multi-Agent 導入を理由に Context / Kernel / Capability、CQ UseCase、Execution State、Presentation の責務を変更しません。

## 体制と責務

```text
ChatGPT Architect ── 方針提示・重要な判断・最終レビュー
        │
        ▼
Codex Coordinator ── 委譲・議論調整・進捗管理・引き継ぎ
        ├── Developer ── 実装・テスト・技術的意見
        ├── Reviewer  ── 独立した設計／コードレビュー
        └── Designer  ── UI/UX 検討・UI 修正・表示検証
        │
        ▼
Architect ── 未解決論点の裁定・最終マージ判断
```

| 役割 | 主な責務 | 行わないこと |
|---|---|---|
| Architect（ChatGPT） | 設計方針、未解決論点の判断、最終レビュー・マージ判断 | Coordinator から直接起動できるサブエージェントであるとは見なさない |
| Coordinator（Codex 親チャット） | 担当振り分け、独立意見の収集、修正と再レビューの調整、結果の集約 | Architecture Contract の独断変更、専門 Agent の意見の捏造、任意の Bot identity での書き込み |
| Developer | UseCase / Execution / Domain / Infrastructure、Vue の動作、ViewModel / Presenter、テストとドキュメント整合 | Reviewer の意見を無批判に追認すること |
| Reviewer | 設計境界、Correctness、Error / Concurrency、Security、Regression、Test Coverage を独立評価 | Developer の配下での形式的セルフレビュー |
| Designer | UI/UX、Accessibility、Semantic HTML、CSS、Vue template / style、画面の検証・改善 | Application Semantics の独断変更 |

Designer の UX 評価基準・Visual Identity の維持・Interaction / Navigation / Consistency の優先順位はルート [DESIGN.md](../../DESIGN.md) に集約する。本書は委譲、実装範囲、レビュー、Bot Identity 等の運用境界を所有する。

3専門 Agent は担当範囲を分担しますが、**設計に意見を持つ権利・責任は同格**です。合理的な根拠があれば担当領域を越えて問題を指摘できます。一方、無理に反論を作ったり、形式上の全員一致を演出したりしません。

## Reviewer の Sandbox と実行時権限

Codex の Custom Agent は、**親 Coordinator の現在の Sandbox / Approval 設定を継承します**。`.codex/agents/reviewer.toml` に `sandbox_mode` を記述しても親の権限設定は上書きされず、Reviewer 専用の Read-only Sandbox は成立しません。そのため Reviewer TOML から `sandbox_mode` を削除し、レビュー中に編集しないことを **行動上の指示**として明示します。

- Consultation-only および通常の Review では、実際の Sandbox 設定に関係なく、Reviewer にソース編集・Commit・Push・PR mutation を行わせない。これは Agent への行動指示であり、技術的な書き込み権限の遮断と混同しない。
- **OS / Sandbox レベルで書き込みを禁止する必要がある場合**は、親 Session / Turn 自体を Read-only にするか、Reviewer を独立した読み取り専用の実行経路へ分離する。書き込み可能な Coordinator から起動した Reviewer だけを TOML で強制隔離することはできない。利用する Codex クライアントで実効権限を検証する。
- Review 投稿が許可された場合でも、別 Identity や個人 Token で代替せず、専用の GitHub App Workflow に委譲する。Sandbox のために実行できない場合は失敗を報告する。

参考：[Codex Subagents — Approvals and sandbox controls](https://learn.chatgpt.com/docs/agent-configuration/subagents#approvals-and-sandbox-controls) / [Custom agent file schema](https://learn.chatgpt.com/docs/agent-configuration/subagents#custom-agent-file-schema)。Codex 実機による検証は導入時の未完了項目です。

## 相談と実装は別の Operation

「Reviewer の意見だけ聞きたい」「Designer に UI 改善案だけ出してほしい」などは **Consultation-only（読み取り専用）**です。この場合はコード編集・Commit / Push・PR 作成・GitHub Comment / Review 投稿・仕様の自動確定を行いません。指名された役割だけを呼び出します。

独立した初回評価が必要な設計議論では、Developer と Reviewer が互いの結論を読む前にそれぞれ判断を形成します。得られた意見は Coordinator が根拠とともに提示します。

通常の進め方：

1. 設計案・実装要件を整理し、必要な役割だけ委譲する。
2. Developer が実装・検証し、UI 改善が必要なら Designer が参加する。
3. Reviewer が独立レビューする。UI を伴う場合は Designer も UX / Accessibility を確認する。
4. 指摘に対して担当 Agent が修正または根拠ある反論を行い、必要な範囲を再レビューする。
5. Coordinator が採用した判断、未解決の異論、テスト結果、PR リンクを整理する。
6. 重要な契約変更や合意に至らない問題は Architect へ戻し、**最終確認前に自動マージしない**。

すべてのタスクに3 Agent 全員を参加させません。単純な作業に不要な委譲を増やさず、重要な独立性・検証は省略しない方針です。

## 委譲された Reviewer のレビュー完了報告

**この節は Coordinator による Reviewer Subagent 委譲だけの規則**であり、単独 Reviewer チャットでのユーザー指示に応じた都度投稿を変更しない。

1. Reviewer が独立した Review Scope の評価を行い、途中の指摘・反論・Developer / Designer による修正・再レビューを、原則 Agent Thread 内でやり取りする。往復ごとの GitHub Review / Comment 投稿は要求しない。
2. Scope の検証・修正往復が一区切りついたら、Reviewer が対象 PR に専用 `gachakra-cdx-review[bot]` の **`COMMENT` Review を原則1回**投稿する。指摘なしの場合も報告する。Coordinator や Developer は独立レビューの評価を代筆しない。
3. 対象 PR / HEAD SHA、担当 Scope、実施した検証、発見した問題と解消経緯、残留リスク・未検証事項、最終判断を記録する。対象外の Scope（例: Blob Transport のレビューに対する Dependency Refresh）の検証・マージ許可を暗示しない。
4. 未解決 Blocker、レビュー不能、ユーザーの裁定待ちのまま作業を終了・中断する場合は、根拠と未完了事項を **保留報告**として記録する。重大な問題は投稿時刻を待たず Coordinator に通知し、ユーザー指示や設計上の重要な議論が必要なら途中 GitHub 投稿を例外的に認める。
5. 最終報告後に対象 Scope に関わる HEAD が実質的に更新された場合は必要な範囲を再レビューし、対象 revision を区別して結果を残す。既存 Bot Review の訂正には許可された `--review-id` を使えるが、過去の確認結果を新 HEAD にそのまま移さない。
6. 通常 Review の許可範囲・Bot identity と `scripts/cdx-review.sh` の既存 COMMENT 投稿経路を守る。投稿後は GitHub API で Author / Body / URL / Head を照合し、Coordinator が Architect / User へそのリンクを引き継ぐ。Sandbox や Dispatch の失敗は別 Identity で迂回せず未投稿として報告する。

**Consultation-only は引き続き投稿しない。** この規則のために追加の Reviewer Agent、Workflow、GitHub App 権限、コード公開経路を作らない。

## Designer の編集範囲と実画面検証

最初の UX 改善では全画面の作り替えを先行させず、[DESIGN.md](../../DESIGN.md) に沿って既存 Visual Identity と主要 User Flow を観察し、根拠ある小さな改善を提案する。初回 UX Audit は方針候補であり、文書追加と同時に UI 全体を改修する指示ではない。

| 対象 | 原則 |
|---|---|
| CSS / SCSS、Vue `<style>`、Semantic HTML、ARIA | 編集可 |
| Vue `<template>`、Layout、Presentational Component | 編集可 |
| `v-if` / `v-for` / `v-model`、Component の組み合わせ | **Application Semantics を変えない範囲**で編集可 |
| Vue `<script setup>`、Presenter、ViewModel | 原則 Developer が担当 |
| UseCase / Execution / Domain / Infrastructure / HTTP Schema | Designer は独断変更しない |

Designer が UX 上必要な動作変更に気づいた場合、問題点・提案・理由を共有し、Developer と実装を調整します。Command 実行条件、Form Validation の意味、Execution Lifecycle、Error Semantics、状態の二重管理は禁止事項として維持します。

Browser を使える場合は Desktop / Mobile、Keyboard / Focus、レスポンシブ、Loading / Error / Empty 表示、長文、Overflow、コントラストなどを確認します。**実際に観測していない画面検証を「実施済み」とは報告しません。**

同じ Vue SFC を Developer と Designer が同時に編集すると競合するため、同一ファイルは原則として作業順序を調整します。独立ファイルなら並列化できます。

## GitHub 操作と Bot Identity

Agent の会話 Thread と GitHub の投稿 identity は別です。専用の helper → `workflow_dispatch` → Actions 内で GitHub App installation token を発行する経路を使用します。

| 役割 | Bot | 主要な経路 |
|---|---|---|
| Developer | `gachakra-cdx-develop[bot]` | `cdx-develop.yml`、`scripts/cdx-develop*.sh` |
| Reviewer | `gachakra-cdx-review[bot]` | `cdx-review.yml`、`scripts/cdx-review*.sh` |
| Designer | `gachakra-cdx-design[bot]` | `cdx-design.yml`、`scripts/cdx-design*.sh` |

Developer の公開経路は `cdx-develop*` に統一しました。旧 `cdx-dev*` workflow / helper、旧 Actions 設定への fallback、実操作での旧 App slug 受け入れは廃止しています。過去のセッションは最新 Remote と `AGENTS.md` を読み直してから現在の helper を使って再開します。過去の Bot actor 名は履歴集計にだけ残し、公開操作の認可には使用しません。実操作の検証記録とマージ後の Actions 設定廃止手順は [Bot 移行記録](codex-github-app-migration.md) を参照してください。

独立した従来の Codex チャットでは、開始時の役割を固定します。**Coordinator 運用に限り、明示的に委譲した役割に応じて専用経路を呼び分けます。** Coordinator 自身に任意の Bot なりすまし権限を与える設計ではありません。

- GitHub App Private Key を Agent に渡さず、Actions Secrets だけで管理する。
- Commit / Push は、**対象 PR ごとにユーザーの明示的な許可**を必要とする。相談や実装依頼だけでは許可と見なさない。
- Workflow が対象 PR / Branch / HEAD SHA と許可済み Operation を検証する。Merge、APPROVE、REQUEST_CHANGES、任意 API 書き込みは追加しない。
- Bot の操作が失敗しても、別 identity や個人 token へ勝手に切り替えない。
- Designer 用 Workflow は `.github/`、`.codex/`、`scripts/`、ルート `AGENTS.md`、`docs/agent/` への変更を投稿できないようにする。これはレビューの代替ではない。

## 議論・履歴・継続コンテキスト

履歴は次の3か所に分けて保持します。

1. **Agent Thread**：調査や議論の途中経過、判断形成のための情報。
2. **GitHub PR Discussion**：確定したレビュー結果、重要な反論・判断待ち事項、修正理由、設計案・代替案。Coordinator 委譲 Reviewer の途中の往復は原則 Agent Thread に留め、最終報告（または保留報告）を GitHub に残す。
3. **Architecture / Agent Documentation**：確定した、継続的に適用する規則。

設計議論 PR と後続の実装 PR はリンクして、なぜその判断に至ったかを追えるようにします。Coordinator の要約だけを唯一の履歴にはしません。

`.codex/agents/*.toml` は**役割定義の永続化**であり、**サブエージェントの会話 Thread が PR をまたいで自動的に継続される保証ではありません**。実際に使用する Codex クライアントで再利用・スレッド閲覧・Browser/Tool 利用・共有 Workspace を検証し、確認できるまでは独立チャットも運用可能なまま維持します。

## Coordinator から Architect への引き継ぎ

最終報告には、PR / Commit リンク、実施したテスト、Browser で実際に確認した内容、各 Agent の独立した評価、採用した修正・代替案、残った異論、Architect の判断が必要な点を含めます。Coordinator が通常 PR Review を委譲した場合、Reviewer 専用 Bot の最終 Review / 保留報告が PR に記録されたことを確認し、その URL と対象 HEAD SHA を添える。

導入前後の効果は [Codex / GitHub の定量計測](codex-metrics.md) に従って比較します。計測のためだけに追加の Agent を起動したり、品質指標を単なるコメント件数だけで評価したりしません。
