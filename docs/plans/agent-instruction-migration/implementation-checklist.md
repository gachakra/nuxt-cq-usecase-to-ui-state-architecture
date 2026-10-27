# AGENTS.md Operational Rule Migration — 実装時の対照・検証表

**Status:** 移行準備中、Root の短縮未実施。**Base:** [`main@a3de36271527cb77e9796b7bd0a22232da49539c`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/a3de36271527cb77e9796b7bd0a22232da49539c)（PR #71・#73 の Merge 後）。

**Ownership:** GitHub write contract → [`docs/agent/github-operations.md`](../../agent/github-operations.md)、Role Coordination / Independent Review → [`docs/agent/codex-orchestration.md`](../../agent/codex-orchestration.md)、Bot 移行履歴 → [`docs/agent/codex-github-app-migration.md`](../../agent/codex-github-app-migration.md)。正式なコード/実装規則の優先順位は従来どおり `AGENTS.md` / `docs/agent/`。本書は一時的な確認記録で、Operational Rule ではない。

## 完了済み（第一段階）

- Root `AGENTS.md` の **Branch naming L465–472** と GitHub development / PR Conversation / PR Body / PR Lifecycle / Review / Delegated Reviewer の **L512–650** を**本文変更なしに複写**した（文書冒頭の説明は別）。`AGENTS.md` の既存規則は削除していない。
- `docs/agent/README.md` に正式 Owner 候補への導線を追加した。新しい Bot 経路・権限の追加や Workflow の変更は行っていない。
- 差分の原文一致は Source `main@a3de36271527cb77e9796b7bd0a22232da49539c` を基準に機械的に確認する。Root 起動時の Bytes が減少したとの主張はしない。

## Clause-to-owner / 必須の確認項目

| 移動対象・Rule ID | 原文位置（移行元の Base） | 新 Owner | 判定前に残す必要のある条件・例外 | Status |
|---|---|---|---|---|
| `BRANCH-01` | `AGENTS.md` L465–472 | `github-operations.md` §Branch naming | 4 Prefix。Docs 専用 Prefix 不要 | 原文コピー済み／意味レビュー待ち |
| `AUTH-01` | `AGENTS.md` L512–543 | `github-operations.md` §GitHub development operations | PR 単位の明示 Commit/Push 許可と持越し禁止。相談・実装のみでは許可不成立 | 原文コピー済み／Role 対照待ち |
| `AUTH-02` / `AUTH-03` | L512–543、L597–638 | `github-operations.md` §development / lifecycle / review | Bot Identity、main への直接公開禁止、Helper 失敗時の迂回禁止、App Secret 非露出、SHA Guard | 原文コピー済み／実装対照待ち |
| `PR-01` / `PR-02` | L544–596、L624–650 | `github-operations.md` §conversation / body / review | 進行状況は Comment、本文は Durable、相談時投稿禁止・Comment / Review Owner の例外 | 原文コピー済み／例外照合待ち |
| `PR-03` / `PR-04` | L597–623 | `github-operations.md` §task PR lifecycle | Ready 成立時の自動化、User Draft 維持・Blocker 例外、Merge / Approval 非含意、Task Ref/SHA Guard | 原文コピー済み／例外照合待ち |
| `REV-01` / `REV-02` / `REV-03` | L490–511・L639–650 と `codex-orchestration.md` | `codex-orchestration.md` §Reviewer / Early/Final | Review Target 不変と独立一時 Clone での検証可、検証再利用の条件、最終報告の例外 | 一部重複／整理待ち |
| `DOC-01` / `DOC-02` | Root 冒頭・Documentation priority | Root + scope-specific docs | Must Read は実際の事前読込。詳細参照だけで読了を仮定しない | 要検証 |

原文コピーであることは **Rule の網羅的な確認・認証安全性の検証を証明しません**。隣接する `codex-orchestration.md`、`codex-github-app-migration.md` にある権限・例外の意味も、それぞれの実装・Role TOML・Workflow と照合してください。

## Root を実際に短縮する前の Gate

1. `github-operations.md` が、公開・編集・Review・Named Operation・Role・制限・例外について**他の正式文書と矛盾しない**ことを独立 Reviewer / Architect が確認する。
2. `AGENTS.en.candidate.md` / `AGENTS.ja.candidate.md` と**最新** `main` の差を条文レベルで再確認し、変わった規則・新規追加（例: P2 冒頭案内）を保持する。単に 35 Rule IDs が一致するだけで完了としない。
3. 最終候補を選ぶ際、UTF-8 bytes と Tokenizer の Token 数（実測可能な場合）と Semantic Fidelity / 保守性を別に評価する。英語を無条件の既定にしない。
4. 新規 Root / Developer / Reviewer / Designer、nested cwd / 複数 Worktree で、作業別 Must Read・操作権限の判断を検証する。初期読み込み上限は累積値で評価する。
5. Source の条文から新 Owner への移行が完成するまで、**Root の GitHub 許可・禁止規則を削除しない**。短縮は本 PR の次の差分として独立確認を受ける。
6. 新規 Session の自動読込や利用量改善は実測がない限り「未確認」とする。Test/Build 回数制限や Reviewer の独立性の縮小は行わない。

## 初期ファイルの確認

- 源 `AGENTS.md` の Branch と GitHub 関連本文を完全に複製しており、新 Owner 文書の節・条文を省略しない。
- 新規 Owner の Markdown relative link と `docs/agent/README.md` のリンクを確認する。
- `AGENTS.md`、`.codex/agents/`、App の実装、GitHub Actions / Helper はこの段階で一切変更しない。
