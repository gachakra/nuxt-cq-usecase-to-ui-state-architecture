# Codex エージェント運用・効果測定

このディレクトリは、Repository の実装規則に加え、**Codex を利用した開発体制そのもの**の運用を説明する場所です。アプリケーションの Architecture Specification と、Agent の協働・GitHub 上の操作・開発効果の測定は別の責務として扱います。

## ドキュメント案内

| 文書 | 内容 | 主な読者 |
|---|---|---|
| [Design Principles / UX Guidelines](../../DESIGN.md) | 既存ビジュアルを活かした Interaction・User Flow・Visual Consistency の判断と UX Audit | Designer・Developer・Architect |
| [Codex Multi-Agent 運用](codex-orchestration.md) | Coordinator / Developer / Reviewer / Designer の責務、相談と実装の区別、議論・レビュー・履歴の扱い | Architect・全 Agent |
| [GitHub Operations（移行準備）](github-operations.md) | Branch 命名、PR ごとの公開許可、Bot / Workflow、PR Lifecycle / Comment / Review の恒久的な操作契約。現行 Root と原文照合中 | Coordinator・Developer・Reviewer・Designer |
| [Publication Security](publication-security.md) | Guard、Scope、Repository Binding、Trusted Workflow、Credential 移行と検証条件 | 全 Agent・Repository 管理者 |
| [UI Reference Handoff Guidelines](../ui-reference/handoff-guidelines.md) | 実装済み共通 UI Part の再抽出省略、画面固有仕様の伝達、Package / coordination の分離と独立 Review | Architect・Designer・Reviewer |
| [GitHub App / Bot 移行](codex-github-app-migration.md) | Develop / Design の現行経路、実操作の検証記録、旧 Dev 経路の廃止と Actions 設定の後処理 | Repository 管理者・Coordinator |
| [開発体制の定量計測](codex-metrics.md) | 追加の AI 推論を使わない Codex / GitHub 集計、実行コマンド、比較方法、計測の限界 | Architect・運用担当 |
| [Independent Analyst](analyst.md) | ユーザー起動の独立計測Agent。既存Collector実行、Before/After、Target/Analystコスト分離、証跡・権限の契約 | Analyst・Architect・Coordinator |
| [Architecture Rules](architecture-rules.md) | Domain / Application の設計原則 | 実装担当 |
| [Framework Rules](framework-rules.md) | Nuxt / Vue に関する規則 | 実装担当 |
| [Presentation Rules](presentation-rules.md) | UI / Presentation の責務と状態利用 | Developer・Designer |
| [Coding Rules](coding-rules.md) | 命名、Import、実装規約 | 実装担当 |
| [Documentation Rules](documentation-rules.md) | README / Architecture / Agent / Planned / Report の図表・Mermaid、段階的改善、Semanticsの正確性 | Architect・Developer・Reviewer・Designer |

**読み方:** 通常のApplication実装・Reviewは現行の正式Rules、Specification、Codeを起点とする。`reports/`と`planned/`は歴史的な実測・提案資料であり、通常業務のMust Readではない。明示された調査・履歴の採否確認・当該資料の編集/Reviewのときだけ、必要な範囲に限定して参照する。過去の結果で独立したレビュー判断を事前に誘導しない。

共通の入口はリポジトリ直下の [AGENTS.md](../../AGENTS.md) です。 Designer の UX 判断基準はルートの [DESIGN.md](../../DESIGN.md) に集約し、Codex の役割 / GitHub 権限と Presentation の実装規約とは分離します。アプリケーションの確定した設計仕様は [Architecture Specification](../architecture/README.md) を参照します。**本ディレクトリの運用文書は、確定済みのアーキテクチャ契約を上書きしません。**

## 導入状態

Codex のカスタムエージェント定義と GitHub Bot 用 workflow / helper は PR #47 で導入しました。PR #55 では Coordinator から Developer / Designer へ委譲し、実際の GitHub App 操作を確認して旧 Dev 経路を廃止しています。設定ファイルの存在と、未検証のクライアント特性は区別します。

- **実装済み**：3役の Agent 定義、役割別 GitHub 投稿経路、ローカル集計コマンドと単体テスト。Developer は `cdx-develop*` に統一し、旧設定への fallback を持ちません。
- **追加の役割定義（独立運用が原則）**：`.codex/agents/analyst.toml` と [Analyst運用契約](analyst.md)。これはCodexのCustom Subagent定義として解釈されるため、**独立Root Sessionへの自動適用・自動起動を意味しません**。Coordinatorによる起動はユーザーの明示指示まで禁止。2026-10-30までに独立SessionによるL0/L1試行A〜Fと非AI収集・監査を実施しました。ただし専用RunnerやScope監視が汎用の正式Collectorとして導入されたわけではなく、運用上の制約は[Analyst運用契約](analyst.md)に従います。
- **実操作を確認済み**：Develop / Design の Commit / Push、Develop の PR タイトル更新・新規 Draft PR 作成・Close、Design の COMMENT Review と保護パス拒否。実行・actor・対象 commit の証拠と、実施していない操作は [移行記録](codex-github-app-migration.md) に記載しています。
- **管理者の後処理**：Cleanup の main 反映と旧 revision の利用停止を確認してから、不要な旧 Actions 設定を廃止します。Secret 値を Agent に渡しません。
- **未検証の運用特性**：複数 PR をまたぐ Subagent Thread の継続、利用クライアントごとの Browser / Tool 提供、効果測定の有効性。Reviewer の行動上の読み取り専用指示を OS の書き込み禁止と混同しません。

既存の独立した Developer / Reviewer チャットを再開する場合も、最新の役割別 helper と規約を読み直します。効果測定は**実行を選べるローカル集計**であり、開発時の Agent 実行経路に常時追加される処理ではありません。
