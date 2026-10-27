# AGENTS.md Operational Rule Migration — 実装時の対照・検証表

**Status:** 移行準備中、Root の短縮未実施。**Base:** [`main@a3de36271527cb77e9796b7bd0a22232da49539c`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/a3de36271527cb77e9796b7bd0a22232da49539c)（PR #71・#73 の Merge 後）。

**Ownership:** GitHub write contract → [`docs/agent/github-operations.md`](../../agent/github-operations.md)、Role Coordination / Independent Review → [`docs/agent/codex-orchestration.md`](../../agent/codex-orchestration.md)、Bot 移行履歴 → [`docs/agent/codex-github-app-migration.md`](../../agent/codex-github-app-migration.md)。正式なコード/実装規則の優先順位は従来どおり `AGENTS.md` / `docs/agent/`。本書は一時的な確認記録で、Operational Rule ではない。

## 完了済み（第一段階）

- Root `AGENTS.md` の **Branch naming L465–472** と GitHub development / PR Conversation / PR Body / PR Lifecycle / Review / Delegated Reviewer の **L512–650** を**本文変更なしに複写**した（文書冒頭の説明は別）。`AGENTS.md` の既存規則は削除していない。
- `docs/agent/README.md` に正式 Owner 候補への導線を追加した。新しい Bot 経路・権限の追加や Workflow の変更は行っていない。
- 差分の原文一致は Source `main@a3de36271527cb77e9796b7bd0a22232da49539c` を基準に機械的に確認する。Root 起動時の Bytes が減少したとの主張はしない。

## 第二段階 — Designer PR `update-branch` と旧操作契約の整合

第1段階の「Workflow / Helper を変更していない」は **`34a4231` 時点の履歴記録**であり、この PR 全体についての説明ではない。第二段階では `.github/workflows/cdx-design.yml`、`scripts/cdx-design-pr.sh`、`scripts/cdx-design-pr-apply.sh`、関連 Test と Orchestration 文書を変更した。

| 検証対象 | この段階の契約 | 状況 |
|---|---|---|
| Designer 専用 `update-branch` | GitHub の PR Branch 更新 API に限定。通常の Designer Patch Publication とは別経路 | 実装、静的確認済み |
| 権限 Scope | `update-branch` だけ `Contents: write`、`Pull requests: write`。App 全体の権限追加なし | Unit Test / CI を確認、実 App E2E は未実施 |
| Head の安全境界 | 同一 Repo・Base `main`・Open・未 Merge・**Ref と SHA 両方必須**・`head.ref=main/master` 拒否 | Fixture 回帰 Test を追加、独立レビュー再確認待ち |
| Task Authorization | Designer の作業 Task に属し、ユーザー許可のある PR かは呼出側が確認。Workflow は Repository / Ref / SHA 等のみを機械的に照合 | 運用文書と実際の保証範囲を明確化 |
| 保護パス | `.github/`、`.codex/`、`scripts/`、`AGENTS.md`、`docs/agent/` の通常 Patch Publication Guard を変更しない | 既存 Guard 回帰 Test を維持 |
| Remote-first / Local State | Remote PR で先に `main` 取り込み→成功と Remote SHA 確認→未 Commit UI 作業を守って同期。Local Merge Commit の自動 Push ではない | 手順記載、実操作 E2E は未実施 |
| 既存 GitHub Operation の原文 | `main@a3de362` の原文は Owner に保持し、追加 Named Operation と分ける | 文字列一致を確認、詳細 Ownership 照合は継続 |
| Root の本番短縮 | 旧 `AGENTS.md` の規則を削除せず、Must Read / 権限・例外の検証後に実行 | **未実施** |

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

## 初期ファイルの確認（第1段階時点の履歴）

- 源 `AGENTS.md` の Branch と GitHub 関連本文を完全に複製しており、新 Owner 文書の節・条文を省略しない。
- 新規 Owner の Markdown relative link と `docs/agent/README.md` のリンクを確認する。
- `AGENTS.md`、`.codex/agents/`、App の実装、GitHub Actions / Helper はこの段階で一切変更しない。

## 第三段階 — Compact Root（本実装 PR）

- Source Root: [`main@3ac9531d2685f59f094712404be410c0a9ede3cf`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/3ac9531d2685f59f094712404be410c0a9ede3cf)、670行。短縮版は日本語の [Candidate B](AGENTS.ja.candidate.md) を基本とし、**候補の未適用注記を除去して正式 Owner の存在と新規読み込み規則に更新**した。
- GitHub Operation の詳細条文は `docs/agent/github-operations.md`、Domain / CQ / Error、Framework、Presentation、Coding、Coordinator はそれぞれ正式な `docs/agent/` Owner に残す。古い Root は上記 Commit から追跡可能で、Draft の Candidate A/B 自体は引き続き非公式。
- `Root → Owner` の Must Read・35 Rule ID の一覧一致・GitHub 契約の旧 Root との本文一致・参照先 Path 存在・UTF-8 bytes 削減を静的に点検した。**この検査だけでは意味の完全同値性・実 Codex 読込を証明しない**。
- 英語 A と日本語 B は意味同等の候補として比較済み。元の Operational Rule と継続メンテナンスの主言語が日本語のため B を選択。両言語の差は数百 UTF-8 bytes 程度であり、同一 Model Tokenizer の計測結果がない限り Token 節約を理由に英語を優先しない。
- 新規 Codex Session（Root / Coordinator / Developer / Reviewer / Designer）、nested cwd、Worktree での Instruction 読込と Task-based Must Read、および GitHub Bot の実 E2E は **未実施の Gate**。独立 Reviewer / Architect の再確認も必要。
