# Codex Coordinator / Multi-Agent Token 消費調査（2026-10-27）

> **位置づけ:** ローカル Codex JSONL の活動測定と Coordinator の振り返りを突き合わせた運用調査。利用枠の内部換算、課金額、Agent 品質の数値評価ではない。**確定した運用ルールは [Codex Multi-Agent 運用](../codex-orchestration.md) が所有する。**

## 調査の背景と期間

2026-10-27 **03:51–04:18 JST** の依頼で、ユーザーは5時間利用枠表示が約98%から0%へ減ったことを観測した。他の時間帯も利用枠の減少が速かったため、この27分を唯一の異常期間とは扱わない。

計測は `scripts/codex-metrics.mjs` の `--local-only --since 2026-10-26 --timezone Asia/Tokyo` により、通常 Repository と既知の Codex Worktree を含む同じ条件で行った。基準 Snapshot は **2026-10-27 17:19:09 JST**、追加質問後の Snapshot は **17:42:34 JST**。ローカル JSON / JSONL 原本は Repository に追加していない。

## 1. 27分と重なる30分の観測

5分 Bucket の全量を採用したため、表は正確な27分ではなく **03:50–04:20 JST の30分間**を表す。

| 指標 | Token |
|---|---:|
| Input | **56,877,877** |
| うち Cached Input | 55,795,456（98.10%） |
| Non-Cached Input | 1,082,421 |
| Output | 106,053 |
| うち Reasoning Output | 39,981 |

| 系統 | Input | 比率 |
|---|---:|---:|
| Root（会話状況から Coordinator と対応付け） | 16,893,796 | 29.7% |
| Developer / Cicero（明示 Role） | 26,827,171 | 47.2% |
| Reviewer / Schrodinger（明示 Role） | 8,537,509 | 15.0% |
| その他 Subagent（Role 未特定） | 4,619,401 | 8.1% |

すべて Root Session `01a1770e-b3a2-7e03-9a17-c13766de7bcc` の系統に属する。Root の `role` は Collector 上 `null` であり、Coordinator との対応は周辺状況に基づく。Role 未特定の子を便宜的に Reviewer / Developer と呼ばない。

| JST Bucket 開始 | Input | 観測 Session 数 |
|---|---:|---:|
| 03:50 | 4,890,634 | 4 |
| 03:55 | 7,411,494 | 3 |
| 04:00 | 7,468,851 | 3 |
| **04:05** | **16,198,545** | **7** |
| 04:10 | 10,711,449 | 5 |
| 04:15 | 10,196,904 | 6 |

Reviewer / Schrodinger の最初の Usage は **04:05:05 JST**。同じ Bucket に複数 Session が現れたことだけで、5分間ずっと同時に推論していたとは断定できない。

## 2. 約24時間の活動

**10/26 16:00–10/27 16:00 JST** の Input は **213,112,933**、Cached **208,049,024（97.62%）**、Output **404,098**。問題の30分の Input は24時間全体の **26.69%**。26日21時台には **47,671,638**、27日10時台には **32,160,583** Input が観測され、単独の27分だけの現象ではない。対象 Coordinator 系統はこの24時間の Input の **207,846,159（97.53%）**。

## 3. Coordinator による履歴ベースの振り返り

以下は **Coordinator の自己報告**であり、個々の Tool Trace 原本を独立に再照合したものではない。

- **巨大 Tool 出力:** Find Commit `0163f80`（04:03:26 JST）公開後、最終レビュー投稿（04:16:18 JST）までに、Coordinator が `github_fetch_commit` と `github_fetch_workflow_run_jobs` の応答を全文 `text()` へ渡し、`original token count: 105848` の打ち切り表示が発生。その後、SHA / 作者 / Workflow 状態等へ絞り直した。**105,848 を実際に課金・利用枠で消費した Token と同一視しない。**
- **Reviewer の中間・最終検証:** Find が公開された時点では UI Support 移動後の最終 HEAD / Tree が未確定だった。新 Reviewer は中間版で588テスト・型チェックを行い、最終候補でも588テスト・型チェック・Build を実施。早期の静的・Contract・Risk Review は合理的だが、Full Validation の実施段階を整理できた可能性がある。
- **Coordinator の統合検証:** Browser / Build / UI操作による Cross-boundary 検証を担当。Developer / Reviewer と目的が異なる検証まで「重複」として削る根拠はない。
- **Session 継続:** 既存 Reviewer を再開可能か確認した記録はない。ただし、新設の是非は独立性・Scope・Context の鮮度を踏まえて評価すべきで、新設を禁止する根拠はない。

## 4. 追加質問前後の実測差分

同条件 Snapshot（17:19:09 → 17:42:34 JST）の増分は **Coordinator Root だけ**で観測され、既知の Subagent は増分0。

| 指標 | 増分 |
|---|---:|
| Input | **338,254** |
| Cached Input | 338,048 |
| Non-Cached Input | 206 |
| Output | 4,607 |
| うち Reasoning Output | 3,624 |
| Usage Event | 1 |

長期 Session への短い問いでも大きい Cached Input が計上され得る。ただし、Snapshot 間で同一 Root が他タスクを処理していないことが前提であり、Cached Input を利用枠消費へ変換できない。Session を新しくすれば同量が必ず減るという因果も確認できていない。

## 5. 判断と改善実験

**優先して変更する運用:**

1. Commit / Workflow の照合は **metadata-first** とし、必要な Diff / Log は対象 Hunk / 失敗文脈へ絞る。証拠の内容を隠すのではなく、モデルへ流す無目的な全文を避ける。
2. Reviewer は **Early Review** と **Final Candidate Validation** を区別する。独立判断と最終 SHA の検証は必須であり、中間でも Risk が要求するなら Full Suite を実行する。検証回数に一律の上限を置かない。
3. Coordinator は担当ごとの検証 Scope / Evidence / 未実施項目を整理し、同一目的の再実行だけを減らす。Cross-boundary Browser E2E、Security / Concurrency、GitHub Authorship 等の独立検証は維持する。
4. 長期 Context、継続 Agent、Verified Handoff は次の Vertical Slice で観測し、必要な判断・規約を失うような機械的 Session Reset を設けない。

**次回の評価条件:** Root + Subagent 合算の Input（Cached / Non-Cached 別）、Output、完了時間、重要指摘と見逃し、手戻り、未検証リスク、User の進行負担。規模の異なる PR 間の Token 差だけで効率化成功としない。

## 6. 留意事項・非目標

- 収集元は Codex ローカル Session JSONL であり公式の5時間利用枠 Ledger ではない。Input と Cached Input、Reasoning Output を二重計上しない。
- 当初の対象 Worktree を欠いた Before / After の差分0は、「質問が無償だった」証拠ではない。Collector Revision と Directory 群を揃えた Snapshot で比較する。
- 既知の観測限界：`checked_session_files=116`、不正 JSONL 15行、重複 Session File 3件、継承イベント除外5件。利用できた96 Session のうち対象期間の正の Input を持つのは42 Session。
- **独立 Reviewer の廃止、必要な Test / Security 検証の削減、Bot 権限の拡大、Architect の判断の代行は提案しない。**

関連文書: [計測仕様](../codex-metrics.md) / [Multi-Agent 運用](../codex-orchestration.md) / [共通 Agent 規則](../../../AGENTS.md)。
