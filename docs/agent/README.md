# Codex エージェント運用・効果測定

このディレクトリは、Repository の実装規則に加え、**Codex を利用した開発体制そのもの**の運用を説明する場所です。アプリケーションの Architecture Specification と、Agent の協働・GitHub 上の操作・開発効果の測定は別の責務として扱います。

## ドキュメント案内

| 文書 | 内容 | 主な読者 |
|---|---|---|
| [Design Principles / UX Guidelines](../../DESIGN.md) | 既存ビジュアルを活かした Interaction・User Flow・Visual Consistency の判断と UX Audit | Designer・Developer・Architect |
| [Codex Multi-Agent 運用](codex-orchestration.md) | Coordinator / Developer / Reviewer / Designer の責務、相談と実装の区別、議論・レビュー・履歴の扱い | Architect・全 Agent |
| [GitHub App / Bot 移行](codex-github-app-migration.md) | Developer Bot の `dev → develop` リネーム、Designer Bot の準備、Actions 設定と移行順序 | Repository 管理者・Coordinator |
| [開発体制の定量計測](codex-metrics.md) | 追加の AI 推論を使わない Codex / GitHub 集計、実行コマンド、比較方法、計測の限界 | Architect・運用担当 |
| [Architecture Rules](architecture-rules.md) | Domain / Application の設計原則 | 実装担当 |
| [Framework Rules](framework-rules.md) | Nuxt / Vue に関する規則 | 実装担当 |
| [Presentation Rules](presentation-rules.md) | UI / Presentation の責務と状態利用 | Developer・Designer |
| [Coding Rules](coding-rules.md) | 命名、Import、実装規約 | 実装担当 |

共通の入口はリポジトリ直下の [AGENTS.md](../../AGENTS.md) です。 Designer の UX 判断基準はルートの [DESIGN.md](../../DESIGN.md) に集約し、Codex の役割 / GitHub 権限と Presentation の実装規約とは分離します。アプリケーションの確定した設計仕様は [Architecture Specification](../architecture/README.md) を参照します。**本ディレクトリの運用文書は、確定済みのアーキテクチャ契約を上書きしません。**

## 導入状態

Codex のカスタムエージェント定義と GitHub Bot 用 workflow / helper は PR #47 で導入を検討しています。設定ファイルの存在と、実際の Codex クライアントでの振る舞いを混同しないでください。

- **準備済みの実装**：3役の Agent 定義、役割別 GitHub 投稿経路、既存 Dev Bot との移行互換、ローカル集計コマンドと単体テスト。
- **別途実施する設定**：GitHub App の作成・リネーム、Client ID / PEM の Actions 設定、ローカルでの Codex クライアント確認。
- **未検証の運用特性**：複数 PR をまたぐ Subagent Thread の継続、利用クライアントごとの Browser / Tool 提供、実際の Bot Identity での一連の操作、効果測定の有効性。

今回の導入を理由に、既存の独立した Developer / Reviewer チャットを即座に廃止しません。効果測定も最初は**実行を選べるローカル集計**であり、開発時の Agent 実行経路に常時追加される処理ではありません。
