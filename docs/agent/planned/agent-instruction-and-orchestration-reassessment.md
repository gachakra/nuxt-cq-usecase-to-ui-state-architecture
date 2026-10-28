# Agent 向け文書の3階層化・Analyst・Desktop Browser 運用の再検討

> **Status: Planned / Discussion-only — 2026-10-29**
>
> この文書は [#76](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76) の設計検討・引き継ぎのための記録。現時点で `AGENTS.md`、正式 Agent Rules、`.codex/agents/*.toml`、Workflow、Application Code、GitHub 権限を変更しない。**採用済みの新規運用契約ではない。**
>
> **訂正履歴:** この PR の初回文書・PR 本文は、本来の継続アーキテクトチャットへの依頼を誤って別の「分身アーキテクト」チャットへ送ったことで作成された。初版は「3階層」を Agent の役職・責務階層と誤解していた。**本来の3階層は「Agent 向け文書の3階層」であり、Analyst は独立した構想**。同じ Draft PR 上で誤解を訂正し、判断経緯を残す。
>
> **#75 の位置づけ:** 短縮 Root による初期収録の切断回避は観測されたが、最優先目的だった Codex 利用枠節約は**成功していない**。技術的な成立と最適化達成を分ける。[#75](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75) は Draft / 採用保留、未マージ。

## 1. なぜ次の設計を検討するか

Repository の Architecture は、Context / Kernel / Capability、CQ UseCases、Query / Command Execution、SSR / Hydration、Error、Presentation、UI Feedback、Infrastructure、Coding、Agent 運用等の多くの側面に分かれている。だが**設計判断の背景と意味は各領域を横断してつながっている**。QueryExecution の一つの修正でも、SSR / Hydration、Watcher、State Lifetime、Error 表示、Form などが判断の前提になる場合がある。現実の PR も複数領域を跨ぐことが多い。

Root を極端に短くして個別 Owner への Task-based Routing だけにすると、必要な背景・横断的な関係を見落とす危険がある。一方、軽微な修正まで全正式文書を最初に読む方式では、Context・Quota の負担や重要情報の埋没が懸念される。この間を探る。

Root へ残す原則の**候補**：

> この Repository の Architecture は複数の責務領域に分かれているが、**各領域の設計判断は互いに関連している**。個別の規則だけで結論を出さず、関連する設計概念・判断背景・正式契約を横断的に確認する。

「互いに関連する」とは**判断・説明の意味的な関係**。`Kernel → Capability` など禁止されるソース依存方向の緩和を意味しない。

## 2. 文書の3階層モデル（候補）

```text
Level 1: AGENTS.md
    ├─ 初期 Instruction 収録上限に十分収まる規模
    ├─ 共通必須不変条件・GitHub 等の安全ガード
    ├─ 設計判断が領域横断で関連するという原則
    └─ Task に適した Summary / 必須 Detail の案内
         │
         ▼
Level 2: Concept / Relationship Summary
    ├─ 設計概念の要旨・背景・関連性・主要な不変条件
    ├─ 詳細 Owner の意味ある説明を意図的に重複してよい
    ├─ 1つのファイルに複数項目を含めてよい
    └─ 1項目から複数 Detail へ案内できる
         │
         ▼
Level 3: Formal Detail Owner
    ├─ architecture-rules.md
    ├─ framework-rules.md
    ├─ presentation-rules.md
    ├─ coding-rules.md
    ├─ codex-orchestration.md
    ├─ github-operations.md
    ├─ codex-metrics.md / DESIGN.md / 関連する正式仕様
    └─ 禁止、条件付き許可、例外、詳細な理由の Source of Truth
```

**3階層とは Agent 数・指揮系統・権限順序の階層ではない。** Context / Kernel / Capability や Clean Architecture の Layer とも無関係。

### 2.1 Summary はリンク集ではなく「理解のための中間層」

Summary は以下を担う。

- 概念の定義と実務上の意味、設計判断の理由や経緯を簡潔に説明する。
- A を変更するとき B / C のどの不変条件に影響しうるかを説明する。
- 読むべき詳細 Owner を**複数**提示し、必要なときに詳細へ進む。
- 必要なら同じ詳細 Owner を複数 Summary から参照する。
- 1項目1ファイルに固定せず、結び付きの強い項目を同一 Summary にまとめてよい。

**説明的な重複は意図的に許容する。** Summary が「細かな例外まで独立した第二の正式契約」となることは避ける。意味的な重複に対しては、詳細 Owner 変更時に関連 Summary を**同じ変更で**確認・同期する。

例：`QueryExecution` の変更で `architecture-rules.md` の Query/Command 意味、`framework-rules.md` の AsyncData・SSR、`presentation-rules.md` の Watcher・Form・Error UI、`coding-rules.md` の責務配置を同時に案内してよい。参照数やファイル数を恣意的に制限しない。

### 2.2 重複の棚卸しと Ownership

- 現行 Root / Owner 間の重複を「意味を補う説明」と「陳腐化して危険な重複」に分類する。**重複全削除はしない**。
- Detail Owner に規則の正本を持たせ、Summary が詳細の例外や禁止を黙って変更しない。
- Summary と Detail のリンク・意味上の整合をレビューする。リンクの有無だけの Regression Test に完全性を期待しない。
- 作業上の安全ガード（GitHub 投稿前の正式 Permission Check 等）は、**Level 1 から Level 3 を直接読む経路**も許可し、すべてを強制的に3ホップにしない。
- 正式 Architecture Specification / Additional Rules の Source of Truth と、Agent 向け案内・Operational Rule の区別を維持する。確定した Source of Truth の優先関係は実際の Repository 契約を確認する。

### 2.3 Read Strategy と Session Strategy は別に考える

すべてのタスクで全詳細文書を初回読込することは要求しない。Task に応じて関連 Summary を確認し、必要な**複数**Detail を横断して読む。

設計議論や同じ PR に属する作業では、可能な範囲で**同一 Session を継続**して歴史・判断経緯を再利用する。ただし長期 Session の Context Compaction と Freshness の問題がある。正式 Owner や PR HEAD が更新されたら、新旧の差を再確認する。初回独立レビューで他 Agent の結論を先に見るかどうかも慎重に設計する。**継続の効率と Reviewer 独立性を混同しない。**

## 3. Analyst は独立した第二の検討軸

Analyst は文書構造の3層目を担当する Agent ではない。現行の Coordinator / Developer / Designer / Reviewer と別の、**計測設計・計測データ監査・事後分析**という専任責務を候補とする。

### 3.1 計測目的の明示と Analyst を導入する動機

#75 では、利用者が一番知りたかった **Codex の5時間枠・週間枠の使用率消費**ではなく、当初は Token 比較を中心に計測していた。後から保存済み Session JSONL の `token_count.rate_limits.used_percent` を抽出して復元した。**実験の成功条件・計測できる指標・計測手順を開始前に確定する責務**を Analyst に担わせる意義がある。

Analyst 候補の責務：

1. **事前:** 仮説、主要評価指標（Quota pp と品質）、タスク/HEAD/SHA、モデル/推論設定、Agent 数、Browser 経路、Approval、比較条件、終了条件を明記。
2. **計測:** 既存 `scripts/codex-metrics.mjs`、必要なら簡潔な非 AI 補助 Script で Token / Session / Quota を集計。計測だけの AI 推論を最小化。
3. **監査:** Root・子 Session の帰属、Role、Fork / Archive / 履歴継承、Quota reset / 他の Session 混入、時間窓、Cache / Output の内数関係を点検。
4. **評価:** 検証 Scope、実欠陥の検出、重大度、False Positive、Browser retry、ユーザー介入とコストを合わせて解釈。因果が不明な結果を断定しない。
5. **報告:** 再現可能な手順、要約された数値、確定事実と推測、欠落・リスクを報告。Raw 会話 / Session ID / 認証情報を公開しない。

既存の `explorer` はコード探索用、Reviewer はコード・Architecture の独立品質判断、Coordinator は全体統合。Analyst にレビュー判断や GitHub の汎用書込権限を自動的に移管しない。Custom Agent TOML の必要性は実際の Vertical Slice で検証する。

### 3.2 Analyst 自身の Token と Quota の分離

**推奨する実験実施順序:** 対象 Trial を実行 → 非 AI Collector が終了時 Snapshot を確定 → Analyst が事後分析。

- 実験対象の Root+Developer/Designer/Reviewer の Token は **work**、Analyst の追加 Token は **analysis overhead**、双方の合計は **end-to-end** として区別する。
- 独立 Session の Role がログから確定しない場合は推測で割り当てず `unattributed` と記載する。
- 同じアカウントの5時間枠・週間枠の使用率は**アカウント単位**。Token 比率で Analyst に Quota pp を配賦しない。
- Analyst を計測対象の作業中に同時実行すると混入するので、基本的には時間を分離する。並列が必要なら Quota の試行帰属は困難であることを報告する。
- Collector 自体の CPU / I/O / GitHub API 負荷は別に考える。新規常設 Agent・専用 DB・巨大 Framework は不要なら導入しない。

## 4. Desktop App 内蔵 Browser の E2E 検証を候補にする

ユーザーは、CLI / Chrome での Window 誤表示・Browser crash 候補・承認再試行・Playwright timeout による検証条件の乱れを受け、**可能なら Desktop App を主な Agent クライアントに使いたい**と考えている。Desktop App の内蔵 Browser は、ページ閲覧・クリック・入力・Screenshot などの探索的な UI 確認に適する可能性がある。

**安定性の優位性はまだ実測されていない。** Client ごとのブラウザ Tool の提供状況、localhost への到達、App / Codex の Session JSONL と Role 記録、Approval 挙動、Worktree、スクリーンショット、閉じた Tab 状態を実機で検証する。

- **Browser 操作の実行主体:** Developer / Designer / Reviewer のいずれか、タスクに応じて決める。
- **Analyst の責務:** Browser のエラー・再試行・確認範囲を計測・分析する。Analyst を E2E Tester の代わりにしない。
- **回帰テスト:** 手順が固定された再現可能な E2E は Playwright 等の自動 Test を併用。内蔵 Browser にすべて置き換えない。
- **比較方法:** CLI と Desktop で同じ Test Scope と検証環境を固定し、失敗・承認・実操作・時間・Quota を計測する。Desktop のみの好事例を実証と呼ばない。

## 5. A〜G 比較の証拠と解釈（#75 に帰属する実測）

固定レビュー対象は [PR #72](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72) Base `a3de36271527cb77e9796b7bd0a22232da49539c` → HEAD `145df0036edd997b8622f71ad4be7781b68f0be6`（22ファイル）。A/B/C は Coordinator 委譲あり、D/E/F/G は直接 Reviewer を依頼（`agents.enabled=false`、明示的 `spawn_agent` 0ながら子 Session 1件ずつ）。モデル等の主要設定一致を Reviewer は確認したが、個々の検証 Scope は同一でない。

| Trial | Root | 実行形式 | Root + 子 | Total Input | Non-Cached Input | Output | Reasoning（Output内数） | 5時間枠増分 | 週間枠増分 |
|---|---|---|---|---:|---:|---:|---:|---:|---:|
| A | 旧 | Coordinator | 1+4 | 11,200,485 | 430,693 | 26,391 | 8,766 | +24pp | +4pp |
| B | 短縮 | Coordinator | 1+4 | 13,043,818 | 414,442 | 25,592 | 9,063 | +27pp | +4pp |
| C | 短縮 | Coordinator | 1+5 | 21,993,466 | 636,922 | 36,079 | 13,230 | +40pp | +6pp |
| D | 旧 | 直接 Reviewer | 1+1 | 10,804,963 | 272,483 | 23,452 | 9,373 | +18pp | +3pp |
| E | 短縮 | 直接 Reviewer | 1+1 | 14,808,785 | 320,593 | 28,544 | 13,309 | +23pp | +4pp |
| F | 短縮 | 直接 Reviewer | 1+1 | 12,188,372 | 312,404 | 23,188 | 9,054 | +21pp | +3pp |
| G | 短縮 | 直接 Reviewer | 1+1 | 10,515,289 | 265,817 | 24,888 | 11,539 | +18pp | +3pp |

- 初回から7回を計画したのではない。B の Browser 異常で C、Coordinator の委譲差を避けたく D/E、E の Browser 承認／**初回後の追加対話2回**で F、F の Browser Timeout・過去結果の誤表示で G へ至った。**同条件7反復ではない**。
- B終了51%→C初回52%、E終了41%→F初回42% の境界に1pp差。Session 内の使用率は整数で、開始前の消費を過不足なく捉えたわけではない。A/D の数秒の `reset_at` 変化は実リセットでなく、ユーザーは全 Trial の途中の実リセットなしを確認。5時間リセットは C と D の間。
- ユーザーは A〜G 中に他 Codex を実行しておらず、Desktop App の独立レビュー2回は **G 終了00:44 JST以降の同日00:57 JSTから**だったと確認。Account-wide Quota の他 Task 混入リスクを狭めるが、内部 Quota Ledger が得られたことではない。
- **利用枠節約の観測結果:** A旧→B短縮 は5h **24→27pp**、D旧→G短縮 は **18→18pp**。短縮の利用枠削減は**確認できず、最適化として成功ではない**。
- **Quality:** A〜G は全て Loading Overlay のコントラスト不足 P2 を報告。低 viewport 見切れは A/C P3、B リスク認識（正式指摘外）、D P2、E P3、F は過去 PR の議論照合後 P3、G は**その viewport を未検証**。D と G の品質同等性を主張できない。全 Trial 637 Test / Typecheck / Build を自己報告し、独立した7回の再実行ではない。
- **初期指示:** 後続の独立 Reviewer が A/D の旧 Root は初期メッセージに**先頭32,768 bytesのみ**、B/C/E/F/G の短縮 Root は**全文**収録と確認。旧 Root は 67,227 bytes、切れた位置は約357行目 `Composable placement` の途中。これは Initial Instruction Delivery の事実であり、**作業中に残りを明示的に読むことはできる**。また全文収録は理解・遵守やレビュースコープの十分性を示さない。
- Cached Input は Total Input の内数、Reasoning は Output の内数。重複加算しない。Memory OFF は Prompt Cache OFF と違う。**Quota 消費を Token 数だけで換算しない**。

詳しい計測条件と限界は [#75 のレポート](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/f84471b18d4cf0fb33a26ee73a33bb871c8782c3/docs/agent/reports/compact-root-ab-c-review-experiment-2026-10-28.md) と [独立 Reviewer](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75#pullrequestreview-5685798495) を参照。個別 Trial の Token 帳票は比較の公開済み証拠であり、請求量の断定ではない。

## 6. 設計の独立軸と代替案

| 軸 | 候補 | 判断点 |
|---|---|---|
| Instruction Packaging | 長い旧 Root / #75 短縮 Root / 中間 Root / Root+Summary+Detail | 初期具体性、関連性の発見、Owner の保守、初期切断 |
| Read Strategy | 初回全読 / Task Owner 直読 / Summary-first・複数 Detail 横断 | 読み漏れ、背景把握、Context、Tool Read 回数 |
| Session Strategy | PR 単位 / 関連作業の継続 / Review の独立新規 Session | 経緯再利用、Context Compaction、Freshness、独立性 |
| Agent Roles | 現行 Roles、計測のため任意 Analyst | 比較前の指標確定、追加 Token、責務重複 |
| Browser / Client | CLI+外部 Chrome、Desktop+内蔵 Browser、Playwright | 検証安定性、Approval、独立環境、再現性 |
| Measurement | Token / Account Quota pp / Quality / Browser Retry / 人の介入 | 成功条件の事前決定、因果上の限界、Reporting |

**Agent 文書の3階層と Analyst は独立した設計軸。** 「3階層 + Analyst」の語を1つの Agent 指揮系統と解釈しない。Analyzer Role の追加は Instruction Packaging の優劣を直接決めない。

## 6.1 追加：利用枠復元方法を #76 に実際に保存した（2026-10-29）

利用者の明示依頼により、次チャットへ引き継ぐだけでなく、**今回の計測方法を現在の Draft PR #76 に保存した**。これは、採用候補となる Analyst / Summary Layer の実装や通常の計測 Hook の有効化ではなく、再現性・引き継ぎを目的とする**計測資産の保存**である。

- **[正式 Metrics 文書](../codex-metrics.md):** 5時間・週間枠の `rate_limits.used_percent` の扱い、最初/最後の記録に含まれない可能性のある消費、数秒の `resets_at` 揺れ、実リセット／他利用の確認、非公開ログの扱い、ローカルでの実行方法を追記した。
- **[A〜G 専用の再現スクリプト](../../../scripts/codex_pr72_quota_reconstruct.py):** 既存 Collector の Before/After Snapshot とローカル Session JSONL から、Quota のメタデータだけを抽出する。A〜G の固定 Snapshot ファイル名を使い、通常の汎用 Collector にはまだ統合しない。
- **[Regression Tests](../../../tests/scripts/test_codex_pr72_quota_reconstruct.py):** `resets_at` の3秒ずれ、実際のリセット時刻の跨ぎ、使用率急落、リセット時刻の大きな変化、秘匿 Text を結果に含めないこと、Synthetic End-to-end を検査する。
- **公開しない情報:** Raw Codex Session、実際の Collector Snapshot、Session ID、ユーザーの絶対パス、認証・Token、個別の実使用 Timeline / `resets_at` を含む出力 JSON / Markdown。公開された A〜G の**集計値**は #75 のレポートに保持する。
- **留保:** 元の v2 Python から、Repo へ保存するための安全注記・出力名・曖昧なリセットの表現を整理した。**正式な汎用 Quota API や内部消費量の推定器ではない**。60秒の `reset_at` 許容は今回用のヒューリスティックであって製品仕様ではない。実際のユーザーログは GitHub に追加しておらず、この PR で新たにユーザー環境の再実行を実施したことにはしない。

## 7. 先行しすぎない進め方

1. 現行 Root / 主要 Owner 間の意味上の重複と参照関係を棚卸しする。これには設計背景を説明する**許容したい重複**が含まれる。
2. Summary Layer をいきなり全面実装せず、例えば QueryExecution・CommandExecution・Agent GitHub Operations の**横断的な数件**を題材に Summary の最適情報量・リンク先・例外案内を検討する。
3. Analyst の具体的責務・入力/出力・実行時刻・Session の識別方法、測定指標と利用枠の境界を設計する。専用 Bot や Workflow は実際に必要になるまで作らない。
4. Desktop App で最小限の Browser 検証を行い、CLI との差を把握する。安定性を無条件に仮定しない。
5. 同一 Scope・適切な品質 Gate・Quota を事前固定した小規模試行を必要に応じて設計。**#75 と同じ大規模レビューの8回目を機械的に行わない**。
6. 採用判断が固まった後に正式 Rules や Role TOML の変更を別 Scope で行う。#75 は Draft・保留のまま、旧・短縮・3階層案の比較記録として保持する。

## 8. 決定済み／未決事項

**決定・確認済み:**
- このチャットで提案された3階層は**文書の階層**。Agent の上下・役職階層ではない。
- Summary はある程度説明し、**意図的な重複を許容**。1項目1ファイルは必須でなく、1 Summary → 複数 Detail は可能。
- すべての詳細を毎回初期読込する案は保留。Task を起点に必要な複数文書へ進む。
- Analyst は別の Role の検討案。**本来の最優先計測指標は Quota 消費**。
- #75 は**利用枠節約の成功ではない**。初期メッセージの収録改善は確認、Quality と費用対効果は未確定。
- #75 / #76 とも**Draft・未マージ**。#76 は純粋な設計検討 PR。

**未決事項:**
- Summary の正式ファイル名・配置・粒度、初期 Root の具体的記述、詳細 Owner との整合 Regression 方法。
- どの作業でどの Summary / Detail を必読にするか、PR / Session の継続・Compaction 対処。
- Analyst TOML を作るか、権限（原則 Read-only）、Coordinator / Reviewer と資料をいつ共有するか。
- Collector の具体的変更（Role 分離、Quota 前後、Desktop Session 採取）、レポートの構造、分析自体のコスト評価。
- Desktop App の Browser と E2E の実際の成功率・Approval・ログ形式・実行できる Roles。
- #75 の実装を将来改変して採用するか、別 PR で3階層へ進むか、旧 Root を維持するか。

## 9. 関連記録

- [#75 — 短縮 Root の検証・保留](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75)
- [#75 — 利用枠の総括（分身からの誤依頼投稿という経緯を追記済み）](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75#issuecomment-6476340739)
- [#75 — Draft 化・採用保留判断（同上）](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75#issuecomment-6476502779)
- [#75 — 継続アーキテクトの補足](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75#issuecomment-6476940608)
- [#75 — 7試行 Reviewer 検証](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75#pullrequestreview-5685798495)
- [#76 — 次期 Agent 指示構造と Analyst の議論](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76)

**変更判断の Source of Truth:** 今後も、適用済みの正式 Architecture Specification / Agent 運用文書を確認する。Planned は、未決を確定したことにするための文書ではない。
