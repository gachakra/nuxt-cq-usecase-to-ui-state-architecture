# Agent 向け文書構造・Analyst・Desktop Browser 運用の再検討

> **Status: 文書構造の設計方針は採用済み / 実装・数値設定は Planned — 2026-10-29**
>
> この文書は [#76](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76) の設計検討・引き継ぎのための記録。§13 で文書構造の設計方針を決定した。さらに §14 で横断的な Documentation Visualization ルールを導入し、その導線のために `AGENTS.md` 冒頭とREADME群を最小限更新した。**Rich Root の再構成、`project_doc_max_bytes`、Role TOML、Workflow、Application Code、GitHub 権限は未変更であり、次期 Agent 指示構造はまだ運用へ適用していない。**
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

## 2. 文書の3階層モデル（初期候補・§13の方針で更新）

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

---

## 10. 追記：文書構造・Rich Root・Role TOML の選択肢を全面的に保持（2026-10-29）

> **状態:** ここからの A〜E、Root サイズ、TOML、読込分析、Reviewer 提案はすべて **検討候補**。§2 の3階層を採用済みとするのではなく、2階層・知識グラフ・タスク別導線まで並列比較する。#75 の短縮 Root をそのまま採用・マージせず、この節の作成時点では `AGENTS.md`、`.codex/config.toml`、Role TOML、実効 Sandbox、Bot Permission を変更していなかった。後続の §14 では可視化ルールへの案内のみ `AGENTS.md` に追加するが、Root 全体の再構成や設定は引き続き未適用。
>
> **判断の優先順位:** (1) 規則遵守・欠陥発見・独立レビュー品質、(2) Codex の実際の5時間／週間利用枠、(3) Agent 全体の Token・待機・Retry・人間介入、(4) 文書整合・保守性。文字数削減や階層数の固定そのものは目的ではない。

### 10.1 文書構造の候補 A〜E

| 案 | 形 | 利点 | 問題・留保 |
|---|---|---|---|
| **A: 厳格な3階層** | Root → Summary → Detail | 背景→詳細を一貫した順序で理解しやすい | 小さな作業・GitHub Permission 確認も3ホップにすると冗長。Summary を読んだだけで Detail を読んだと誤認し得る |
| **B: 選択型3階層** | Root → Summary → 複数 Detail、または Root → Detail | 横断的な設計と直接的な操作規則の両方に対応 | Task の読込経路の判断・説明が必要。巨大なルーティング表にしない |
| **C: 充実した2階層** | Rich Root → Detail Owner | 初期知識が豊富で構造が単純。Summary の別保守がない | Root の肥大化・正本との意味的重複・初期収録上限を管理する必要 |
| **D: 知識グラフ型** | Root + Concept Maps ↔ Formal Owners（読込順序を固定しない） | 概念同士の横断的関係と正式契約の分離に最も自然 | Concept Map の粒度、説明の同期、過剰な分割に注意 |
| **E: Task / Workflow Guide 型3階層** | Root → Task Guide / 必要に応じ Skill → Formal Rules | 反復作業の再現性・検証手順の案内に有効 | Architecture の理解を機械的 Checklist に還元する危険。既存 Orchestration / Operations との重複 |

初期の構想は B に近い。設計上の第一候補として **D（規範の正本と概念の関係を区別）**、3層という整理を残す場合は **B** を比較する。一方、#75 の結果を踏まえると **C は排除できない有力対案**であり、Summary に実際の追加価値が確認できなければ C を選ぶのが自然。A を全作業に強制することや、E を Application Architecture の説明の代替にすることは現時点では勧めない。

**「3種類の文書」≠「常に3つの文書を順番に読む」**。GitHub の権限・PR 操作などの不可逆な変更は Root から正式 Owner に直行する。複数領域の設計変更・初めて扱う概念では Concept Map と複数 Owner を参照する。細かな CSS 変更なら Designer UX / 関係する Presentation の正式規則へ直接進んでよい。

### 10.2 Root / Concept Map / Formal Owner / Role TOML の責務

| 位置 | 主な情報 | 避けること |
|---|---|---|
| Root `AGENTS.md` | 重要な共通 Architecture の不変条件・具体的な罠・GitHub 等の安全ガード・情報の発見方法 | ただのリンク一覧化、正式 Owner の全詳細を無差別に複製 |
| Concept / Relationship Summary | 概念の意味、背景、理由、相互作用、変更時に影響する領域、複数 Detail への導線 | 独立した第二の正式契約、細かい例外の無断変更 |
| Formal Detail Owner | 禁止事項、条件付き許可、例外、実行 Semantics、契約の正本 | あらゆる Concept の横断解説を強制 |
| Role TOML | Developer / Reviewer / Designer 固有の判断視点、責務、相談と実装のモード、委譲選択を助ける説明 | 共通 Architecture 詳細のコピペ、別 Identity の権限付与を装う指示 |
| Workflow Guide / Skill（任意） | 再現が必要な具体的反復手順・実行資産 | Source of Truth のすり替えや無条件な Workflow 強制 |
| Planned / Reports | 未採用案・設計経緯・実験の結果と限界 | 正式に有効な規則のような命令 |

新しい Concept Map の初期試作候補は **Application / CQ Execution / UI State**（UseCase、Query / Command、Nuxt AsyncData、SSR / Hydration、Watcher、Form、Error、State Lifetime）と **Context / Domain Ownership**（Context、Kernel / Capability、Domain、Repository、Infrastructure、Presentation）。将来必要なら **Agent Collaboration / Governance** や **Presentation State / Lifecycle** を追加する。1 Concept = 1 File は強制しない。既存 `docs/architecture-motivation.md` と重複する場合は新ファイルありきにせず既存文書の説明 Owner を見直す。

Concept Map には、Central Question、Concept / Rationale、Relationship、Design Consequences、Formal Owner への参照、Non-goals を持たせる案。例えば QueryExecution の Concept から `architecture-rules.md`、`framework-rules.md`、`presentation-rules.md`、必要時の `coding-rules.md` へ接続する。Concept の「関係」は意味・判断の関係であり、禁止された Kernel → Capability 等の Source Dependency を緩めない。

Summary の意図的な説明上の重複は認めるが、**規範の正本は一つ**に保つ。Formal Owner を変更する PR で対応する Root / Concept Map の陳腐化を同時に点検する。Link / Rule ID の静的検査と、契約の意味・例外を照合する Review を区別する。

### 10.3 Root `AGENTS.md` の情報量と収録上限を再検討

#75 の旧 Root **67,227 UTF-8 bytes** は初期 CLI Instruction に **先頭32,768 bytesのみ**収録され、短縮 Root **10,125 bytes** は全文収録された。しかし A旧→B短縮の5時間枠は **24→27pp**、D旧→G短縮は **18→18pp**。短縮による実利用枠節約も品質同等性も確認されていない。逆に旧 Root 優位を因果的に証明したわけでもない。

このため **上限をなるべく使って初期の共通知識を充実させる**仮説を追加する。ただし「無意味な文章で上限を埋める」ことは目的としない。Root に残す候補は、Context / Kernel / Capability、Query / Command と Execution、Command の invocation-specific completion と aggregate Pending、`clear()` 非 cancellation、State-driven UI と Watcher の限定用途、Error cause / Zod HTTP Boundary、明示 Import・Domain-first Naming、Review の独立性、GitHub / Consultation-only の安全ガード等。

| Root 試行案 | 概要 | 検証の焦点 |
|---|---|---|
| R0: #75 短縮 | 約10 KiB・Task-based Owner Routing | 初期全文収録と後続の必要 Detail 読込 |
| R1: 32 KiB以内の Rich Root | 重要契約と設計関係を具体的に初期提示 | 規則の発見・判断品質・後続 Tool Read と Quota |
| R2: `project_doc_max_bytes` 拡張 Root | 旧 Root 全文や最適化した約64 KiB超候補 | 全文収録と実効品質の変化、Context / Quota の負担 |
| R3: 上記 Root + Concept Maps | B または D の知識導線を追加 | Summary が独立の価値を持つか |
| 対照: 現行旧 Root | 67,227 bytes、32 KiB初期切断 | 実際の旧 Root 条件を維持した比較 |

Codex の設定リファレンスには `project_doc_max_bytes` があり、通常の上限を増やす設定を **試行候補**にできる。旧 Root の67,227 bytesは 65,536 bytes（64 KiB）では収まらず、例えば `project_doc_max_bytes = 81920` を `.codex/config.toml` のトップレベルで試す案がある。**設定の採用・効果・Client 間の再現性は未検証**で、Home / Root / nested `AGENTS.md` 等の合計・設定の読み込まれ方を実 Session で確認する。最適 Root サイズは決め打ちしない。Root の初期収録、Owner の追加読込、契約遵守、品質、Quota は別指標。

### 10.4 Agent TOML 活用案（共通 Root と別軸）

現行 `.codex/config.toml` は Multi-Agent 有効化と同時数3、`.codex/agents/{developer,reviewer,designer}.toml` は主に `name`、`description`、`developer_instructions` を使用している。候補：

| 設定 | 検討内容 | 留保 |
|---|---|---|
| `description` | 「どんなタスクで委譲すべきか」「委譲すべきでないか」を明確にし、役割選択を助ける | 実装上の強制的な Routing ではない |
| `developer_instructions` | 各役割の専門的な判断視点・独立評価・確認観点を強化 | 共通 Detail をそのまま複製せず、現在の Permission / Isolation / Publication 契約を削除しない |
| `model` | 必要な役割だけ適切なモデルを選ぶ比較 | Root 実験と同時に変えて因果を混同しない |
| `model_reasoning_effort` | 深い Architecture Review と軽微作業で異なる設定を比較 | 高強度の常時固定が最適とは限らない |
| `sandbox_mode` | 役割に応じた実効制約の検討 | 親 Session / Client の Sandbox・Approval が優先・再適用され得る。TOML は絶対的な権限境界ではない |
| `mcp_servers` | Designer の実ブラウザ、必要な調査 Tool 等を役割別に整理 | 記述だけでは Tool は提供されない。権限・Context・Retry・Client 差を確認 |
| `skills.config` | 反復 Workflow で必要な Skill の範囲を調整 | Formal Architecture Contract を Skill の内部に閉じ込めない |

**Developer:** Application Meaning と Execution / Presentation の責務、テスト・形式的契約の更新、Designer と重なる SFC 編集の調整を考える。**Reviewer:** 独立した根拠形成、Contract / Security / Error / Concurrency / Regression、複数 Owner の交差影響、異論の有無と証拠、Early / Final SHA Verification を考える。**Designer:** `DESIGN.md` に基づく UX、Accessibility、実 Browser（Focus・Keyboard・Overflow・Loading / Error / Empty）、Application Semantics 変更の Developer との調整を考える。いずれも Role TOML の変更だけで GitHub App 権限を増やさない。

Reviewer の `sandbox_mode = "read-only"` は特に注意。Review Target の共有 Checkout / Branch を変えない契約と、固定 SHA の一時 Clone / Worktree に書き込んで検証する能力を区別する。Sandbox を厳しくして `npm ci` / Test / Build の独立検証を阻害しない。実行時制約・承認・隔離は現行 Contract を守り、実機確認の後に調整する。最初は `description` と `developer_instructions` の質を評価し、モデル・Sandbox・Tool 構成は独立した比較軸にする。

### 10.5 A〜G の「文書を何からどの順で読んだか」の事後調査案

既存 #75 レポート §Local Session Tool Call 監査は、対象 Session に限定した **Document Path / Tool 名 / Timestamp / Role / Browser 診断候補**を抽出済み。例として B は委譲前の複数 Owner の `possible-read` を観測した。一方、`possible-read` や `search/partial` は **Path 言及・Command 形状からの推定**であって、全文受信・理解・遵守の証拠ではない。初期 Root 注入については別の独立 Reviewer が A〜G の収録範囲を確認している。

**優先手順:** (1) A〜G の既存 Raw Session JSONL / Snapshot をユーザーのローカルで保全し、調査を始める前の状態を確定する。(2) Root / 子 Session ごとに時系列で Tool Call と Result を対応付け、実際に指定した File / Range / Command、成功・失敗・途中切断、初回参照と再参照を可能な範囲で抽出する。(3) Prompt の自動注入と Agent による能動的 Read を分離し、既存の公開集計と照合する。(4) なお不明な「なぜその文書を選んだか」「何を読み落としたと認識したか」を、開いている A〜G のチャットへ任意で同一質問として聞く。

**Chat 質問は補助資料:** 本人の自己報告は Tool Trace より弱く、Compaction・記憶・終了後の追加対話で変わり得る。追質問による新規 Token / Quota と Log の混入を既存 Trial と混同しない。必要なら同一の短い質問を送り、回想と確実な Tool 証拠を区別させる。新たな質問に対する回答を、当時の未検証ログの代替としない。

**公開範囲:** GitHub に Raw 会話、Tool Result 全文、ユーザーのローカルパス、Session ID、認証情報を掲載しない。公開は安全に要約した Trial 別の「自動注入／直接 Read 候補／読込成功を確認できた範囲／未検証」まで。現行 Collector が時系列の**完全な読込証明**を提供しているとは認定しない。汎用ログ解析ツールを先回りで追加せず、まず小さな調査で必要性を検証する。

### 10.6 Reviewer 追加提案：localhost 待受テストと Sandbox Approval

[#76 Reviewer 提案](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76#issuecomment-6478072855)を検討に追加する。PR #72 の独立レビューでは、`server.listen(0, '127.0.0.1')` を使う6テストファイルが `listen EPERM: operation not permitted 127.0.0.1` で失敗。その他486件は成功し、同一 HEAD を承認された Sandbox 外で実行すると **39ファイル・637件成功**した。これは Node / Vitest の実 HTTP テストであり、Desktop Browser と CLI Chrome の選択だけでは解消しない。

**提案する条件付き規則（未採用）:** 同一実行環境・Sandbox 設定で localhost 待受拒否が確認済みなら、対象コマンド・作業場所・必要性と既知制限を明示し、初回から所定の実行承認を申請する。権限エラーを再現するだけの「通常実行→既知 EPERM→再実行」を機械的に繰り返さない。環境・設定が変われば適用条件を再確認する。承認拒否時は迂回せず、実行不可の検証を明記する。

- **Root:** 確認済み環境制限では無駄な失敗往復を避け、適切な実行承認を求める短い原則。
- **Concept Map（必要なら）:** Browser UI 確認、Node HTTP Server Test、独立隔離環境、Sandbox / Approval の異なる責務と関係。
- **Formal Owner:** `codex-orchestration.md` の独立検証手順を第一候補に、権限確認・拒否時・対象 SHA の不変性を持たせる。
- **Non-goals:** `npm test` の永久無審査許可、Full Access 化、Sandbox の自動迂回、Reviewer の共有 Checkout 変更。Command Rules で `npm test` を許可することは「localhost 待受だけを開く」のと同義でない。任意の Test / Dependency Code の Sandbox 外実行を許す影響を区別する。

### 10.7 実験設計・段階的導入（採用前の Plan）

1. 現行 Root、Detail Owners、`architecture-motivation.md` の説明・規範・重複と参照関係を分類する。既存の決定・例外を消さない。
2. Application / CQ Execution / UI State の **Concept Map 1件** を試作し、既存 Owner と実際に相互参照できるか評価。効果が弱ければ C（Rich Root 2階層）に戻る。
3. Root の **現行旧版 / #75 短縮 / 32 KiB以内 Rich / 上限拡張 Rich** を比較する候補を作る。ただし設定・Root 情報量・Concept Map 有無・モデル / 推論強度を一斉に変えない。
4. Role TOML の **Routing Description と Role-specific Judgment** を小さく改善する対案を作り、共通 Root の契約を二重保守していないか点検。モデル・Sandbox・MCP・Skills は別の試行へ分離する。
5. A〜G の Read Trace をまずローカルログで事後検証。古い Chat への補足質問はログで分からない点だけに限定し、Trial 本体の計測から分離する。
6. Reviewer の localhost Approval 提案を独立した運用改善として評価し、Client / Sandbox 環境条件を確認してから正式 Owner への導入要否を決める。
7. 試行時は HEAD、同一 Task Scope、Reviewer の独立性、検証項目、Browser / Approval、Quota の開始前後 Snapshot、Root+子の Token、品質・再試行・人間介入を可能な範囲で固定・記録する。Collector → 必要なら Analyst の事後分析。#75 の7試行を同条件7反復とみなさず、巨大な8回目を機械的に追加しない。
8. 方式決定後に、正式 Rules / Root / Role TOML / Config / Skills へ **別 Scope で**反映する。#75 Draft を現時点でマージ・Ready 化しない。#76 Draft は設計候補・実験設計の記録として維持する。

**未決のまま維持する事項:** Root の最適サイズ・`project_doc_max_bytes` の有効値 / Client 別適用、Summary の有無と粒度、A〜E からの選択、TOML の具体的変更、Analyst 導入、Desktop Browser の優位性、A〜G の文書読込の実態、localhost Approval の正式規則化、#75 の採用判断。上記は既存 §8 の未決事項を拡張する記録であり、採用宣言ではない。


---

## 11. A〜G Document Read Trace の保存（2026-10-29 / #76）

#75 の Root 短縮実験に対する追加計測として、**#75 で作成済みの A〜G 比較レポートを本 #76 Branch へ取り込み、同じレポートの末尾に新しい調査結果と全124件の時系列を追補した**。#75 自体は Draft / 採用保留のままであり、その Branch / HEAD は変更していない。2つの PR へ同じレポートを別々に更新し続ける計画ではなく、#76 の計測・次期構造検討の入力として #75 の固定版を保全した。

- **[A〜G 比較レポート＋Document Read Trace 追補](../reports/compact-root-ab-c-review-experiment-2026-10-28.md)**: #75 固定 HEAD `f84471b` の元本文に、v2 の時系列、Root / Subagent の分類、継承履歴の除外、Tool Result 切断兆候、比較解釈を追加。
- **[ローカル Document Read Trace 抽出スクリプト](../../../scripts/codex_pr72_document_read_trace.py)**: A〜G の Before/After Collector Snapshot ZIP とローカル Codex JSONL から、文書パスへの参照候補・時刻・結果メタデータを抽出。**Historical A〜G 専用の暫定ツール**であり、正式な汎用 Analyst Collector ではない。
- **[合成ログ Regression Test](../../../tests/scripts/test_codex_pr72_document_read_trace.py)**: JSONL の Tool Call / Result 対応、結果なし、`ordinal` による継承判定、ZIP Snapshot の Trial 選択、機密情報の非出力を確認。ユーザーの実セッションを Fixture に含めない。
- **調査対象:** 24 Session / 146参照候補。22件を親から子への継承と判定して独立候補は **124件**。v2 ではそれらの Tool Result テキストが検出でき、**43件**に切断文字列の兆候。A旧24件・B短縮25件、D旧11件・G短縮14件。これらは文書単位の全文到達や理解の証拠ではなく、コマンド全体の出力文字数や検索・パス言及を含む。
- **Privacy:** Raw JSONL、Snapshot、元の Session ID、Command / Tool Result 本文、個人環境パス、認証情報は GitHub に保存しない。時刻・対象文書パス等を安全な集計として残す。

### 次期 Analyst / 文書構造への引き継ぎ

今回のスクリプトを恒久的な計測基盤とみなさず、正式導入時に **自動注入 vs 能動的 Read、親の継承履歴 vs 子の独立操作、Tool Call vs Result、単一文書 vs 複合コマンド、切断の発生 vs 各文書への実際の到達範囲**を分離する。特に `result_character_count` は **Tool Result 全体**であり、個々の文書に配賦しない。依存する Codex JSONL Schema と Client の差、ログ欠落、Role 不明、Snapshot の境界を明記する。

**今回の比較は、旧 Root と短縮 Root の優劣、Quota 削減、レビュー品質の同等性を証明しない。** 個別 Tool Output の切断と `AGENTS.md` の初期自動注入上限も別問題。Analyst へ統合する時期・汎用 API・追加の運用フックは未決であり、この Commit では新しい Agent や権限を有効化しない。

---

## 12. A〜G Document Read Trace を踏まえた文書 Architecture の改訂案（2026-10-29）

> **Status: §12.2 の Rich Root + Selective Routing + Optional Concept Maps を§13で設計方針として採用。実装・数値の最適化は未決定。** §10 の A〜E / Root R0〜R3 は比較検討の履歴として保持する。**この節の追加では `AGENTS.md`、`.codex/config.toml`、Role TOML、Formal Owner、権限を変更しない。** #75 / #76 の Draft を維持する。

### 12.1 実測が更新した判断

[#75 由来の比較レポート＋#76 文書トレース追補](../reports/compact-root-ab-c-review-experiment-2026-10-28.md)では、A〜Gの24 Session / 146 Tool Call参照候補から、子Sessionが継承したと判定できる22件を区別し、**124件の独立した参照候補**を確認した。Tool Result全体の出力切断文字列が検出されたものは **43件**。特に D旧Rootは11件中4件、G短縮Rootは14件中10件の切断兆候がある。A旧24件 / B短縮25件のように、**Root短縮が必ず大量の後続Readを引き起こすという単純な構図も観測されない**。一方で各 Tool Call の文書単位到達範囲、内容理解、独立した欠陥発見の差はまだ測定できない。

この結果から、次の3つを**別の設計変数**とする必要がある。

1. **Instruction Placement:** Rootに何を初期提供し、Role TOML / Concept Map / Formal Ownerに何を残すか。
2. **Instruction Delivery:** `project_doc_max_bytes`、Global / Project / Nested `AGENTS.md`、Client / Worktree / Trust条件により何バイトが実際に注入されたか。
3. **On-demand Document Retrieval:** Tool Callのファイル読込、部分取得、検索、複合コマンド、結果の切断、再取得、親履歴の継承。**初期注入上限と Tool Output の切断は別問題**。

#75 の「短縮すればQuota節約」という目的は実証されていない。これに加え、**「階層を増やせば参照が必ず効率化される」も未実証**。根拠のない強制3ホップではなく、用途別の読込経路を試す。

### 12.2 更新された第一候補：Rich Root + Selective Routing + Optional Concept Maps

```text
Codex Instruction Delivery / Config  [容量は独立に検証]
    └─ Rich Root AGENTS.md              [共通意味・不変条件・安全ガード・必要時の導線]
          ├─ Narrow / explicit task ────────→ Formal Detail Owner
          ├─ Cross-cutting architecture ────→ Concept Map ─→ multiple Formal Detail Owners
          └─ Privileged GitHub operations ──→ Github Operations formal Owner (direct Must Read)

Role-specific TOML (Developer / Reviewer / Designer)
    └─ 上記経路を各Roleの責務・独立性・確認観点に応じて使う別軸
```

**Rootは「薄い目次」ではなく共通の意味・判断基準を持つ。** 特に Context / Kernel / Capability依存方向、UseCaseとExecutionの責務、QueryのAsyncDataと独自CommandExecution、Concurrent Commandのinvocation completionとaggregate pending、clearの非取消、State-driven UI / Watcher用途、Error cause chain、明示的Imports、Review独立性、GitHub mutation安全境界などを必要な具体性で記述する。Rule ID・正式Ownerの参照も併記する。**初期収録の余地は意味のある情報に使い、満杯まで文章を増やすこと自体を目標にしない。**

**Formal Ownerは規範の正本であり続ける。** Rootに説明を重複させても、例外・条件付き許可・詳細Semanticsの正本はFormal Ownerに集約し、変更時に意味の同期を確認する。Rootには「毎回全部の文書を読む」と命じず、タスクの影響範囲と危険度で読込対象を判断させる。

**Concept Mapは必要な横断的関係がある場合だけ1〜2件試作する。** 第一候補は `Application / CQ Execution / UI State`、第二候補は `Context / Domain Ownership`。既存 `docs/architecture-motivation.md` が説明Ownerとして十分な内容を持つなら流用する。Concept Mapは第二の規範的Ownerにも、全Taskの中間Mandatory Gateにもならない。評価時は Rich Root → Formal Owner の2階層対案を必ず残す。

**Role TOMLは文書階層外の専門的視点。** Reviewer は独立検証・Risk・Confidence・固定SHA、DesignerはDESIGN / Accessibility / Browser、DeveloperはApplication MeaningとTest。共通Architectureを全Roleへ複製しない。実際のSandbox / Approval / Bot権限と指示文書を混同しない。

### 12.3 詳細取得を「確実にする」運用契約の検討（未採用）

今回の切断兆候を受け、**多数の大きなOwnerを一括で出力することを初期設定として強制しない**。必要な文書をTask別に選び、長い文書は見出し / Rule ID / 問題範囲を先に確認して、必要箇所を範囲指定して取得する。Tool Outputにtruncation bannerや失敗があれば、失われた可能性のある範囲を分割して読み直す。検索Hit / File名言及 / Tool Call成功を文書全文確認と同義にしない。権限・不可逆操作に関するFormal Must Readは該当の条件付き許可と禁止規則を実際に確認する。

「細切れに読む」ことが常に最適とも限らず、複数回のTool Call / Roundtripのコストや理解の断片化を含めて判断する。**結果切断の兆候43件はTool Result全体であって、どの文書が欠落したか、実際のモデルの理解が阻害されたかを示す数字ではない。** 将来のAnalystでは Tool Call × Document の対応、抽出範囲、Output切断、再読込を精密化する。

### 12.4 `AGENTS.md` のサイズ制限緩和も第一級の比較対象にする

OpenAIの[Codex公式設定リファレンス](https://learn.chatgpt.com/docs/config-file/config-reference)に `project_doc_max_bytes` があり、[AGENTS.mdの説明](https://learn.chatgpt.com/docs/agent-configuration/agents-md)では、**複数の自動収録文書の合計サイズ**がデフォルト **32 KiB** に達すると追加収録を止めるとされる。信頼済みProjectの `.codex/config.toml` はOverride可能だが、実際に当該Client / 起動条件で採用されたかは、Session JSONLの初期Instructionを検証する必要がある。

**実験候補（未適用）:**

```toml
# .codex/config.toml のトップレベル。既存 [agents] より前に置く
project_doc_max_bytes = 81920

[agents]
enabled = true
max_concurrent_threads_per_session = 3
```

`81920` bytes（80 KiB）なら旧Root **67,227 bytes** 単体は収容可能。ただしGlobal / Nested指示の合計が残容量を超えれば全文注入を保証しない。必要に応じて **`98304` bytes（96 KiB）** も候補に含める。**リポジトリの実効上限設定とRootの分量は別の意思決定**とし、上限を拡げたからといって同じ量だけ文章を追加することを正当化しない。Unicodeを含む文字数でなくUTF-8 bytesを計る。

| 比較 | 固定するもの | 変えるもの | 主に分かること |
|---|---|---|---|
| **L0** 旧Root・既定32 KiB vs 同一旧Root・80/96 KiB | Root内容、Owner、Role、Task / SHA | `project_doc_max_bytes` のみ | 初期Instructionの欠落解消自体の効果 |
| **L1** 旧Root全文 vs 再編集したRich Root（両方全文注入可能） | 上限、Task、Role、モデル等 | Rootの構成・分量 | 有用な共通知識の配置と冗長性の差 |
| **L2** Rich Root + 直接Formal Owner vs 同Root + 1 Concept Map | Root内容・上限・正式Owner | Concept Mapの提供 / Routing | 中間の概念説明が横断Taskで意味を持つか |
| **L3** 同構成でRole TOMLの指示改善あり / なし | Root / Map / Owner / 上限 | Role TOML | 役割別判断と読込品質の差 |

**L0を優先する。** 過去の旧Rootは初期32,768 bytesで切断されていたため、まず **内容を変えずに制限だけ拡張する**比較が重要。次に Rich Root の改稿と Concept Map の効果を分離する。全比較を一度に実施する必要はなく、小規模・固定Scopeで実証価値の高いものから始める。

### 12.5 判定基準と残留課題

**測定する:** 初期自動注入されたRoot / Global / Nestedの実バイト、Session毎のRead Trace（ParentとChildを区別し継承イベントを除外）、複数文書同時取得・truncationと補完、実際のRule適用・レビュー検証Scope、独立発見欠陥、同じTask / SHA条件での全体Input/Cached/Output、Codexの5時間・週間枠 `used_percent` の試行前後とReset/丸め、Browser/Approval/人間介入の交絡。Quota ppはアカウント水準でありChildへ按分しない。D/GのようなViewport検証Scopeの違いを無視して品質同等としない。

**判定保留:** Rootの適正bytes（32 KiB未満 / 40〜65 KiB / 旧Root全文など）、拡張上限80 KiBか96 KiBか、Concept Mapの追加価値、Role TOML強化の効果、各Client・Worker環境での設定有効性、Quota / Qualityへの因果効果。**Rootの「全文注入」だけで最適化成功と判定しない。**

**Source of Truth:** この章は設計仮説を整理するPlannedであり、[#75 / #76 の実測レポート](../reports/compact-root-ab-c-review-experiment-2026-10-28.md)が観測値、各Formal OwnerがArchitecture契約の正本である。実行設定の変更は別Scope・実機検証を伴って決定する。

---

## 13. 決定：Rich Root + Selective Routing + Optional Concept Maps（2026-10-29）

> **Decision: Adopted as design direction（実装は未適用）。** A〜G の追加 Document Read Trace を踏まえ、固定の3階層を全Agent / 全Taskへ強制する方針は採らない。Root を有意義な共通知識で充実させ、作業に応じて Formal Owner へ直接進むか、任意の Concept Map を経由する構成を**採用する**。Root 初期注入上限の緩和を設計上の選択肢として正式に残す。
>
> **この決定が確定する範囲:** 文書構造の責務・Routingの原則・Root容量拡張を試験対象とする方針。
> **まだ未決定:** Root 具体的bytes / 内容の確定、`project_doc_max_bytes` の値・適用、Concept Map の有無・数・文面、Role TOMLの変更、Tool Retrieval 規則の詳細、Analyst の実装、最終Quota / 品質優劣。
>
> **この決定時点の現状:** #75 / #76 は Draftで、Root / Config / Role TOML 等の構造変更は未適用。その後の §14 は Documentation 表現ルールの新設と案内の追加であり、Rich Rootの再設計やInstruction容量の実験を行ったものではない。

### 13.1 GitHub Markdown 上の文書構造（Mermaid）

GitHub は Markdown の `mermaid` fenced code block によるダイアグラム表示をサポートしている。これは **文書参照・判断の経路**であり、Context / Kernel / Capability のソースコード依存関係を表す図ではない。

```mermaid
flowchart TD
    CONFIG["Codex Config<br/>Instruction capacity"] -.->|"experiment with higher limit"| ROOT["Rich Root<br/>AGENTS.md"]
    ROOT -->|"Direct task-specific read"| OWNER["Formal Detail Owner<br/>Normative source of truth"]
    ROOT -->|"Cross-cutting decision"| MAP["Concept Map<br/>Optional explanation"]
    MAP -->|"Read relevant contracts"| OWNER
    ROOT -->|"GitHub mutation must-read"| GITHUB["GitHub Operations<br/>Formal permission and safety rules"]
    ROLE["Role TOML<br/>Developer / Reviewer / Designer"] -.->|"Role-specific judgment"| ROOT
```

**解釈:** 上段の `Codex Config` は文書の第1階層ではなく、Root の **Instruction Delivery の設定**。`Role TOML` も文書階層の別Levelではなく、役割別の判断方針・権限境界を明記する別軸。Concept Map は Formal Owner の正本性を置き換えず、単純な Task では省略する。GitHub 操作のように安全上の Must Read が必要なものは、Root から該当 Formal Owner を直接確認する。

### 13.2 採用方針の具体化

- **Rich Root:** 初期Instructionに保持したい共通の意味・不変条件・Architectureの要点・安全ガード・明示的な文書導線を充実させる。ただし、容量を使い切るためだけの記述や、Detail Ownerの全規則複製は行わない。
- **Formal Owner:** 規範の Source of Truth を維持する。RootやConcept Mapに説明が重複しても、詳細契約・例外の意味を同期させる。
- **Selective Routing:** Taskに関係するOwnerを必要な粒度で確認する。全員一律に Root → Summary → Detail を義務付けない。Read時の切断を検出し、必要範囲を補完する。
- **Concept Maps:** Application / CQ Execution / UI State などの横断的理解に有用な場合だけ少数試作。Rich Root → Formal Owner という2層経路も主経路として残す。
- **Role TOML:** Developer / Reviewer / Designer の判断視点、分担・独立性を表す。共有規則の複製や権限付与の代用にはしない。
- **容量拡張:** 既定32KiBを前提にRich Rootを不自然に削らない。`project_doc_max_bytes` の **80KiB / 96KiB** 候補を含め、まず**旧Rootの内容を変えず容量だけ変える L0 試験**を優先する。初期収録の実バイト、他の`AGENTS.md`との合算、後続Tool切断、Quota・品質を区別する。

**実装に進む際の順番:** (1) 設定のみのL0比較で初期収録を検証、(2) その結果を踏まえてRich Rootを編集、(3) 直接Ownerルートを基準にConcept Mapを小さく試作、(4) 必要時にRole TOMLやAnalystへ段階的に反映。検証条件は§12.4〜12.5とA〜G追補を参照し、複数の設計変数を同時に変更して因果を混同しない。

**過去の案の扱い:** §2 の「3階層モデル」は検討経緯であり、以後の実装の採用済み構造ではない。§10 のA〜Eは比較候補、§12は実測に基づく判断の根拠、**本節が現在の採用済み方向性**。どの文書も正式Architecture Ownerに優先する新規運用規則ではない。

---

## 14. Documentation Visualization の横断方針とレビュー準備（2026-10-29）

> **Decision: Documentation の可視化方針は正式Ruleとして導入。** この節は §13 の Rich Root + Selective Routing + Optional Concept Maps の設計方向を変更しない。**Diagram化は Architecture Contract を置き換える操作ではなく、その正確な理解を促す表現上の改善**である。

### 14.1 Formal Owner / 適用範囲

- **Formal Owner:** [Documentation Rules](../documentation-rules.md)。Markdown / Architecture Documentation におけるMermaid、表、Flowchart、Sequence / State Diagram、段階的な既存文書改善、図とContractの整合を所有する。
- **Agent-facing Routing:** [Root AGENTS.md](../../../AGENTS.md) 冒頭に正式Ownerへの参照を追加。[Agent文書索引](../README.md)にも記載。これは **Documentation Ruleへの導線だけ**の変更であり、旧RootからRich Rootへの実体変更ではない。
- **Repository-wide application:** [トップREADME](../../../README.md)、[Architecture Specification入口](../../architecture/README.md)、Architecture各Detail、Planned、Concept Map、Agent文書、実測Report、その他Markdown説明で、関連修正・レビュー・調査のたびに改善できる図表を発見したら検討する。
- **First vertical slice:** READMEのCore IdeaとArchitecture入口のCore FlowにあるASCII説明を、Query / Command 別Execution とUI reactionの区別を保つMermaidへ段階的に移行した。両方とも意味を説明する文章を併置している。残りのASCII図や記述の一斉置換は行わない。
- **制限:** 図によりConcurrent Commandのinvocation completion / aggregate pending / latest snapshot、Context内のCapability → Kernel依存、SSR / Hydration、Error trace、GitHub Must Read等を誤った単純化で削除しない。図の矢印の意味と正本への導線を明示する。

今後のREADME・Architecture・Agent文書・横断的Concept Mapの更新時も、**関連箇所での図表化機会を見つけ次第、意味を検証しながら置換・追加する**。変更対象外の全ファイルを一度に図表化する作業は採らない。

### 14.2 分身 Architect と独立 Reviewer の初回レビュー論点（実施済み・回答は§15）

ユーザーはこの**新しい文書構造案と検証方法**について、分身Architectと単独Reviewerから独立した意見を得る予定。この節は当初の依頼前チェックリストを記録した履歴である。**初回レビューは実施済み**であり、結果・修正・再レビュー未実施の境界は§15を参照する。両者には [§12（A〜G実測からの提案）](#12-ag-document-read-trace-を踏まえた文書-architecture-の改訂案2026-10-29)、[§13（採用された設計方向）](#13-決定rich-root--selective-routing--optional-concept-maps2026-10-29)、[A〜G 追加実測](../reports/compact-root-ab-c-review-experiment-2026-10-28.md)、[Documentation Rules](../documentation-rules.md)を入力とする。

**Architect（設計の妥当性と代替案の探索）:**
1. Rich Root / Selective Routing / Optional Concept Maps / Formal Owner / Role TOML の分離は、責務の重複、正本の分裂、Ownerへの導線の欠落を生まないか。特に **Concept Map のない2階層**で十分なケースと、横断Mapが必要なケースの判断基準は適切か。
2. Rootの共通知識と各Detail Ownerの説明的な重複は何を許容し、どこから同期コストやドリフトが問題になるか。文書容量を増やしても情報を増やすこと自体が目的にならないか。
3. `project_doc_max_bytes` の **L0（Root同一で上限だけ変更） → L1（Root内容変更） → L2（Mapあり/なし） → L3（Role TOML）** の順序は妥当か。他により小さく有意義な実験があるか。
4. GUI / Desktop / CLI / Roleでの適用差、nested AGENTS、Coordinated Reviewの独立性を保ちながら、次期構造をどう検証するのがよいか。

**Independent Reviewer（証拠・再現性・失敗モード）:**
1. L0は旧Rootの**固定内容・固定SHA/固定タスク**で比較し、Documentation Ruleへの案内を追加した現在のRootをそのまま「同一Root」として扱わない。Global / Nested 指示を含む初期注入の実効byte数を、どう証拠化するか。
2. A〜Gの**124独立参照候補・43切断候補**はTool Call / Output単位のヒューリスティックであり、実際のファイル単位到達・遵守・Review品質の因果効果ではない。この限界を計測・結論へ反映できるか。
3. 5時間・週間のQuota pp、Rootと子のToken、Tool Result切断、Issue / PRの固定Scope、Browser/Approval、独立欠陥発見、再試行・人間介入をどう別指標として比較するか。前提差のあるA〜Gを同条件反復として扱っていないか。
4. Mermaid化したREADME/Architecture図に、依存方向の誤読やQuery/Commandの意味の変化がないか。図表と文章・正式Ownerを同期する仕組みは十分か。
5. 実装・設定・権限の変更をReview前に進めていないか。**Documentation可視化ルールの導入と、未実装のRoot/Config実験を分離**して評価できるか。

### 14.3 Review の受け入れ基準・次の進め方

- **Review対象の固定:** Reviewerが参照する #76 HEAD SHA、#75の元実験結果、比較予定のRoot内容を記録。Review途中の新Commitは再確認対象とする。
- **Architecture correctness:** Diagram/Root/Map/OwnerとApplication ArchitectureのSemanticsに明確な矛盾がない。Normative Source of Truth、Role責務、GitHub権限の境界が追える。
- **Experiment integrity:** L0はRoot本文の同一性を確保し、上限値のみ変え、各環境で設定が実効化されたことを確認。L1/L2の比較では他の変数を固定し、まず探索的測定と因果の推定を区別する。
- **Operational scope:** このReview準備自体で専用Reviewer Bot、Role TOML、Workflow、Config変更を始めない。Review結果を受け、必要性が明らかになった変更のみ別Scopeで適用する。
- **Visualization quality:** 表や図がGitHubで読め、矢印・条件・例外・注記が正確であることを確認。未描画のものを描画確認済みとしない。

**現在の結論:** §13 の文書構造は**採用済みの設計方針**。本節の図表利用も**正式なDocumentation表現方針**。一方、Rootの再設計・上限拡張の実行・Concept Mapの具体化・Analystの採用・新Agent運用変更は **Review と必要な追加検証を待つ**。#75 / #76 のDraftを維持し、別の採用決定があるまで既存Agent運用を変更しない。

*2026-10-29追記: 上記は初回レビュー前の判断。レビューに基づく修正は§15、次の判断には修正HEADの検証が必要。*

---

## 15. 独立2レビューへの対応と実験設計の精緻化（2026-10-29）

> **Status: 指摘への修正と検証計画の追記。** [分身 Architect の Review](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76#issuecomment-6490516613) と [単独 Reviewer の Review](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76#pullrequestreview-5694262818) を受けた。両者は §13 の方針を概ね支持したが、正式契約の表現・歴史的試行境界・リンク切れを指摘した。修正後の再ReviewやL0〜L3の品質・Quota改善が検証済みという意味ではない。

### 15.1 P2 / P3 修正

| 優先度 | 指摘 | 対応 |
|---|---|---|
| P2 両者 | Documentation Rule が Kernel → Kernel の条件付き許可を欠落 | [Documentation Rules](../documentation-rules.md)で、Capability → Kernel は許可、Kernel → Capability は禁止、必要な Kernel → Kernel の公開Domain Concept参照は正式 [Architecture Rules §3](../architecture-rules.md#3-context-boundary) の条件に従い許容とした。Capability → Capability は未採用のPlanned Proposalのまま |
| P2 Reviewer | 過去Trialに同一Sessionの後続会話を含めてしまう | [Quota Script](../../../scripts/codex_pr72_quota_reconstruct.py) と [Document Trace Script](../../../scripts/codex_pr72_document_read_trace.py)でCollectorのBefore/After `generated_at` を用い、`before < event <= after` に固定。境界欠落・逆転ではTrialをSkipしてWarningを出す。最初のToken EventをRead Traceの開始に使わない |
| P3 Reviewer | 移植レポートの#76で解決しない相対リンク | [Report](../reports/compact-root-ab-c-review-experiment-2026-10-28.md)の証跡を#75固定Commitの絶対URLへ修正 |
| 非Blocker | UseCaseからInfrastructureへの破線が必須依存に見える | トップREADMEとArchitecture入口の図の説明で、Repository/Transportは必要に応じた背後のI/OでありUseCaseの必須Scaffoldではないと明記 |
| 非Blocker | Root / Concept Map / Formal Owner の説明的重複のDrift | Formal Owner変更時に関連Root / Concept Map / 図を **要更新・確認済み変更不要・未確認** と分類する軽量Reviewを[Documentation Rules](../documentation-rules.md)に追加 |

**Regression:** [Quota Test](../../../tests/scripts/test_codex_pr72_quota_reconstruct.py) / [Document Trace Test](../../../tests/scripts/test_codex_pr72_document_read_trace.py)に、After Snapshotを固定したまま後続の同Sessionイベントを追記しても過去Trial結果が変化しない合成ケースを追加。終了後に到達したTool Resultは当時の取得結果として計上しない。変更コードを実ユーザーのRaw A〜Gログで再解析したわけではなく、既存の公開レポート数値は再確定していない。

**限界:** Collectorの生成時刻は厳密なAgent開始・終了ではなく、観測境界の近似。並行Session、ログ時刻・収集時刻の誤差、継承履歴、終了時点にまだ完了していない処理は別に考慮する。Trialを固定しても、Quota ppのAccount-wide性や文書到達・理解の推論限界は残る。

### 15.2 Concept Map の導入条件

**Ownerが複数あるだけではMapを必須にしない。** 導入価値があるのは、(a)必要な契約を発見するのが非自明、(b)複数Invariantの組み合わせで初めて正しい設計判断になる、(c)SSR / watcher / Form / Error / Cache等で過去に部分的な判断ミスがある、(d)初見の設計者に変更影響と反例を伝える必要がある場合。

最初は **1つのDecision Question**（例: Query DataのSSR/Hydration、Form Replacement、Watcher ReactionをいつDeclarative/Imperativeに分けるか）を題材とする。候補Mapの最小構成は `Central Question / Why Concepts Interact / Key Constraints & Counterexamples / Multiple Formal Owner Links / Non-goals`。リンク集だけにも第二のNormative Ownerにもせず、既存 [Architecture Motivation](../../architecture-motivation.md)を再利用できるか先に確認する。意味が増えなければ Rich Root → Formal Ownerの直接経路を維持する。

### 15.3 L0〜L3 と実験の追記

- **L0:** 旧Rootの固定SHA/同一Bytesで上限のみ32KiB → 80/96KiBへ変更。最初に実効注入Bytes / 切断位置を検証し、品質・Quota改善とは区別。Global / Nested AGENTS、cwd、Client、Trust、実効Configを記録。
- **L1:** Full-injected旧Root vs Rich Root。Model、Role、Task SHA、Scope、Browser/Approval等を可能な範囲で固定し、Rich Rootが必ず勝つとは考えない。
- **L2:** 事前に具体的な横断判断と正しいFormal Owner・Invariant・反例を定義。**Mapが存在 / 提供 / 実際に読まれた / 判断に適用された**を分けて観測。未読Trialを恣意的に除外せず、Mapの提供効果と利用時の効果を分ける。保守価値が小さければ2階層のままでよい。
- **全比較:** 質のGate・終了条件・比較順・反復・計測期間を事前固定。Tokenと5時間/週間Quota ppを別指標とし、整数ppの解像度以下の差を1試行で断定しない。Browser / Approval、Human Intervention、再試行、独立欠陥発見、Tool切断、Root / Childの履歴継承を交絡として記録する。
- **別軸:** Role TOML（L3）、Analyst、Desktop Browser、Node localhost待受の実効権限を文書構造変更と混ぜない。既知のlocalhost失敗での無駄な再試行回避は、無審査の権限拡張とは別の検討事項。

### 15.4 Review境界

2件のReviewは元のHEAD `c52bc48` を対象とする。この追記とスクリプト修正が**再レビュー済みとは主張しない**。今回の変更ではRoot/Role TOMLの再構成、Codex Config、Workflow、App Code、GitHub権限は変更していない。#75と#76のDraft、Root容量・Concept Map・Analystの実運用未採用を維持し、修正HEADでのFocused Reviewが必要なら別に実施する。

---

## 16. #76マージ後の次期Vertical Slice — #78 Analyst / Rich Root（2026-10-29）

> **Status:** #76（Documentation Rule・設計方向・履歴解析補助）は[通常のMerge Commit `66804e3`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/66804e3c801d75a3d6b85ea547fc06f9c07cfa7a)として`main`へ反映済み。この§16はその後の#78の**実装準備と計測計画**を記録する。§1〜15の当時のDraft・未導入という記述は履歴として残し、現在の状態は本節を優先して読む。

### 16.1 #78に集約する具体的なScope

- **Independent Analyst:** `docs/agent/analyst.md`と`.codex/agents/analyst.toml`を追加。Analystはユーザー直接起動の独立Sessionを原則とし、Coordinatorは明示指示なしに起動しない。計測準備・非AI Collectorによる収集・検証・解釈・報告を担当するが、Custom Agent TOMLだけで独立Root Sessionが自動生成されるわけではない。
- **Rich Root:** `AGENTS.md`の既存Architectureの説明・具体例・GitHub安全契約を維持し、Task別のFormal Owner直接参照、横断Concept理解の任意経由、切断時の補完、見落としやすい不変条件を明示する。Formal Ownerの全文複製や固定3ホップはしない。Concept Mapの新規導入は今回のScopeに含めない。
- **Capacity Trial:** `.codex/config.toml`に`project_doc_max_bytes = 98304`（96 KiB）を**試験候補**として設定。実効化・最適値・Token/Quota節約は未実証。ユーザー環境やGlobal/Nested Instructionの影響を確認する。
- **Measurements:** Target/Analyst/OtherのSession別Tokenと、Account-wide Quotaを分離する。Raw Logと機密Snapshotはローカルのみ。#76で追加されたA〜G解析Scriptは過去Trial再現用であり、新しいL0/L1用の自動Collectorが完成したことを意味しない。

### 16.2 変更を分離した検証用Commit

| Phase | Target commit | 比較する変更 |
|---|---|---|
| L0-A | [`c51faf9`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/c51faf92db75978795030eb3ec4d53b17d14306c) | #76を取り込んだAnalyst契約あり・初期容量設定なし・Root 67,980 UTF-8 bytes |
| L0-B / L1-A | [`2d001e0`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/2d001e09d8bbd13ddcbcfc9f0da4c86af918b1db) | **RootのBlob SHA同一**、設定のみ96 KiBに変更 |
| L1-B | [`8444571`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/8444571e0a2f4be75bda2a7ea89cd7ba7bbdac19) | **容量設定は同一**、RootにSelective RoutingとDecision Guideを追加（72,200 UTF-8 bytes） |

上記のGitHub Blob/Config整合は静的確認済み。**新しいCodex Trialや初期注入・実効Quota計測を実施した記録ではない。** 計測では固定Task/SHA/Role/Model、独立したTarget Session、Client・Trust・Working Directory・Global/Nested Agent指示・Browser/Approval条件を記録し、測定時間帯にAnalystの推論が重なった場合は交絡として扱う。

### 16.3 次の判定

**最初に見る:** 実効的なRoot初期注入Byteと切断位置、Formal Ownerの到達・必要なContractの適用、対象SessionとAnalyst自身のToken、Review品質・未検証事項、Account-wide Quotaの観測差。容量を増やしただけで品質が改善するとは判断しない。

**適用後の判断:** 96 KiBの維持 / 縮小、Rich Rootの説明量、任意Concept Mapの追加価値、Analyst Collectorの不足と最小Adapterは実測に基づき決める。#75は引き続き採用保留。今回の変更を理由にCodex Browser/Approval/GitHub Bot権限を拡張しない。


---

## 17. #78のレビュー後に正式化したAgent運用変更（2026-10-31）

> **Status: 本PRに実装済み・Focused Review待ち。** §10.6の「未採用」は当時の検討状態を示す履歴であり、ここでは採否を事後追記する。§16の固定L0/L1 Baselineをこの変更後のRootと同一視しない。

- [#76のlocalhost待受・Approval提案](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76#issuecomment-6478072855)を、`docs/agent/codex-orchestration.md`の条件付き検証Preflightとして採用。Rootには短い原則と正式Owner導線を残す。既知の`listen EPERM`を機械的に再発生させず、必要なコマンド・作業場所・理由・実効権限を明示して所定の承認を求める。**無審査許可やSandboxの自動昇格ではない**。
- 2件の[#78分身Review](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/78#issuecomment-6529402551)・[Independent Reviewer](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/78#pullrequestreview-5716396431)のP2を受け、RootのQuery Optionを公開`initial / lazy / deep`と内部Nuxt`server / immediate`に区別。
- [96 KiB・Routing重複排除の決定](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/78#issuecomment-6529539652)に従い、`project_doc_max_bytes=98304`を採用。Root単体のUTF-8サイズ上限を98,304 bytesとし、軽量な回帰テストを追加。**Global / Nestedを含む実効注入・Quota節約を保証しない**。
- Root冒頭のFormal Owner一覧を一つ維持し、Task別／Role別の選択的Decision Guideを文末へ移す。E型の直接Owner到達、F型の条件付きExploration/検証往復を取り入れるが、各Roleの参照範囲を制限せずReviewerの独立判断を保つ。
- これらは**採用案を文書・Configへ実装した状態**であり、新RootでのCodex Target実験・全ClientのInstruction収録検証・Quota改善・Browser/localhost承認経路の実行を新たに検証したわけではない。修正HEADを2名が独立にFocused Reviewしてから採用・Mergeの最終判断を行う。
