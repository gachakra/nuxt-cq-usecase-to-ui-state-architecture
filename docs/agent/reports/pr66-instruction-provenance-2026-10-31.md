# PR #66 Instruction / Checkout provenance（2026-10-31）

> **Status: Observational audit / non-normative report.** ユーザーの再開指示に基づき、取得できた Session 記録、Git object、Remote ref を照合した。規範は現在の `AGENTS.md` / Formal Owner。初期注入の完全性、文書の理解・適用、Token / Quota の優劣を証明する報告ではない。時刻は特記なしに JST。環境固有の絶対パス・Session 識別子は公開に不要なため伏せ、原証拠との対応は非公開の監査記録で保持する。

## 再開時の環境

| 確認対象 | 2026-10-31 再開時の結果 |
| --- | --- |
| 共有 checkout | `<shared-checkout>` |
| Branch / HEAD | `proposal/capability-query-projections` / `18382ae1974b66bdf19e0b17476b8636ff147e53` |
| Working Tree | 未コミット変更なし |
| Remote | `git ls-remote` の PR branch と HEAD が一致。最新 main は `a239e515a7ef4ab8f229e5b9fe55cac27d13d183` |
| ancestry | main、PR #67 merge `e8749c8199ef0e1911addcbb8c2e0921d09d2c30`、同 head `c4c2c9958261b5e42eb51e09752b7ed40caa628c`、PR #78 merge `a239e515` を `git merge-base --is-ancestor` で確認 |
| 再開後の実装 clone | `<implementation-clone-resume>`。同 Branch / HEAD、初回 clean、Local / Remote 0 / 0 |
| 前回の実装 clone | `<implementation-clone-initial>`。再開時 HEAD は `19dbe822`、未コミット4ファイルを保持していた。今回の作業には使用しない |

再開後は共有 checkout の Branch 切替・Reset・Rebase・Merge を行わず、修正と依存導入を新しい隔離 clone で行う。共有 checkout と Remote の同期確認に、その後の Bot publication を含めた状態を推定しない。

## Coordinator の起動時規約

Root Session の識別子・元ログのファイル名と実パスは非公開の監査記録で保持する。公開版では以下の役割名と行番号で証拠を対応付け、Raw Session 本文は転載しない。

| 証拠 | 確認できた事実 |
| --- | --- |
| Session metadata（line 1） | 起動 CWD は共有 checkout。記録時刻は05:17:14 |
| 起動時 user instruction（line 8） | 05:17:15.348 に上記共有パスの `AGENTS.md` として提示。本文22,308文字は `git show 56fd1ee:AGENTS.md` の prefix に完全一致し、main / `18382ae` 版の prefix には一致しない。文の途中で終わり、全文ではない |
| 初回 tool read（lines 19–20） | 05:17:21.149 に同 CWD で `cat AGENTS.md`、同時に Git status を取得。HEAD は `56fd1ee`、tracked file の変更なし（未追跡 `.backup/` あり） |
| main の直接参照（lines 38, 48） | 05:17:32 から `git show origin/main:AGENTS.md`、05:17:36 に main の `codex-orchestration.md` を明示取得 |
| 隔離 clone（line 57） | 05:17:44 に PR branch の clone を作成。共有 checkout 自体は更新していない |

Git object として、`56fd1ee:AGENTS.md` は `84bb07869e880fe040ae4ca48cc32a9893ee2dc5`、main の同 file は `24960838babc80c80b96cd93cb637ae7f1e808f6`、`18382ae` は `49826290f4594e009d6686bf757945bc8ab1fe24`。`coding-rules.md` は旧版 `36d68cb0c555888e89f3d6df1025320af07bb34c`、main / `18382ae` は `274db0d470020e22c1ab72efaf3f5b8e70df70ff`。

これは表示された初期本文と tool read の証拠である。Client 内部の読込開始時刻・全 Instruction source・採用順序・全文がモデルへ有効に注入されたかを確定する追加 telemetry は取得していない。Git 更新による既存 Session instruction の自動更新も確認していない。

## main 取り込みと各 Agent の実読込

Visit Developer の本人 tool（子 Session line 54）に、**05:18:21.663、前回実装 clone で `git merge --no-commit --no-ff origin/main` を実行**した記録がある。Remote の参照だけではなく、作業 tree へ main を取り込んでいた。その内容は Developer Bot の二親 commit [`4ed0f42`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/4ed0f427f58f9f232ea6a5200ae1f07fdb05d1bb)（parents `56fd1ee` / `a239e515`）として公開された。

各子 Session の metadata CWD は共有 checkout で、親の初期 instruction / 会話を継承している。次表は **継承された tool history を除外し、子 Agent 本人の呼出しだけ**を抽出した。コピーされた過去の tool item の timestamp を本人の再読込時刻として数えていない。

| Agent | 前回の本人 tool による確認 | 作業範囲 / revision の限界 |
| --- | --- | --- |
| Visit Developer | 05:18:18 `git show origin/main:AGENTS.md` / orchestration、05:18:48 作業 tree の architecture / presentation / coding rules（本人ログ lines 49, 69） | 前回実装 clone。main 明示参照は `a239e515`。後続の working-tree 読込時の file hash は記録していない |
| Budget Developer | 05:18:31 main の architecture / coding rules、05:18:50 working-tree の関連 Owner、05:29:20 working-tree の AGENTS（本人ログ lines 53, 75, 316） | 前回実装 clone。本人の初回 AGENTS 読込を05:18と断定しない。親が取得した最新 Root は継承 context にある |
| Budget UI Developer | 05:18:46 main の AGENTS 末尾 / orchestration、05:18:50 coding / presentation / DESIGN、05:19:07 coding の Formatting 節（本人ログ lines 57, 64, 88） | 前回実装 clone。main 取り込み後の Owner を直接参照 |
| Designer | 05:25:18 working-tree AGENTS / DESIGN、05:25:23 presentation / orchestration（本人ログ lines 180, 187） | 前回実装 clone。main を基盤に PR #66 の Root 更新も入った作業 tree。読込時の hash は未記録 |
| Reviewer | 05:27:23 working-tree AGENTS / orchestration、05:35:51 検証 clone の AGENTS（本人ログ lines 216, 475） | Early は前回実装 clone の固定 tree、独立検証は `<verification-clone-initial>` の `1349881`、後に `19dbe82` |

一部の長い tool output は切断されている。呼出し・取得範囲・後続の対象を絞った読込と、全文理解や規約準拠は区別する。Coordinator の AGENTS 更新は05:20:41 / 05:24:15に作業 clone で行われており、その後の working-tree read を main の未変更 file と同一視しない。

## 期間別の成果と影響

| 期間 | 成果 / 検証 / 問題 |
| --- | --- |
| 起動時：共有 HEAD `56fd1ee` | 初期 Root は旧版 prefix。main を直接参照し隔離 clone を準備。共有 `.git/FETCH_HEAD` への書込が拒否されたため、承認された clone を使用 |
| 前回：共有 HEAD は旧版、実装 clone は main 取り込み済み | VisitId（`2e38086`）、Budgeting / CostEstimate（`1349881`）、AppError 系統修正（`19dbe82`）、削除後 focus 修正（`18382ae`）を Bot 公開。最終 tree `16e05169…` で Coordinator 全701 tests / build、UI Developer typecheck。独立 Reviewer は `19dbe82` の697 tests / typecheck / Root容量 check。これらの対象差を維持する |
| 前回中断 | Designer が取消 / 削除後 focus=BODY を実画面で発見し修正。修正版の Designer Browser 再確認と最終 Reviewer 検証・COMMENT は利用枠エラーで中断。旧 clone に公開済み差分が未コミットのまま残り、共有 checkout も当時更新されなかった |
| 再開後：共有 / 新 clone `18382ae` 以降 | 現在の Formal Owner を直接再読込。Developer は12:26:32、Reviewer は12:27:27に HEAD / rule blob を確認。PR #67 の Formatting・命名と Vue whitespace を再点検。特定最終 SHA の検証結果は PR Conversation / Review に別記 |

旧初期 Root を使用したことは確認できる一方、前回の全実装が PR #67 / #78 を欠く checkout で行われたとは示されていない。最新 main の実取り込みと Owner read の証拠がある。今回、3引数以上の改行・object 値整列等の準拠不足が見つかったが、**旧 instruction だけを原因とする因果関係は確定していない**。最新 Owner を読んだ記録があっても、適用・レビューの不足は起こり得る。

再開時の共有 checkout では `eslint` が未導入で最初の `npm run format:indent:check` が起動不能だった。共有依存を変更せず、新 clone の `npm ci` 後は同 check が成功した。ただし設定は indent のみを検査するため、値整列・引数改行・Vue 属性 / 意味ある whitespace の確認は別に実施する。

本記録のために Analyst は起動していない。Token 消費、利用枠、効率の因果比較は実施していない。同期前後という集計には、共有 checkout と実際の作業 clone の revision が異なる期間があることを考慮する。
