# Agent Instruction / Orchestration の再検討 — 3階層 + Analyst 案と実測評価

> **Status: Planned / Discussion Only — 2026-10-29 時点の検討起点**
>
> この文書は **採用前の論点・実測・代替案・未決事項を保存するための Planned** であり、現在の Agent 実行規則、GitHub 操作権限、Application Architecture Specification、`AGENTS.md`、`.codex/agents/*.toml` を変更しない。
>
> **「3階層 + Analyst」は構想段階**。3階層の正式名称、担当境界、Analyst の権限と接続位置、実行順、常設・任意起動の条件は**未決定**である。仮の図・問いを採用済み仕様として扱わない。
>
> 正式な運用規則は [Root AGENTS.md](../../../AGENTS.md)、[Codex Multi-Agent 運用](../codex-orchestration.md)、[GitHub Operations](../github-operations.md)、[Codex Metrics](../codex-metrics.md) が所有する。確定決定だけを正式 Owner へ反映する。

## 0. この文書の目的と PR の境界

- [PR #75 — Compact Root](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75) は、**初期 Instruction の短縮実装と A〜G の7試行による検証**を保持する専用 PR とする。2026-10-29 時点の Owner 判断は**採用保留 / Draft**。これは技術的な不成立や却下とは異なる。
- 本検討は #75 を引き継いで修正する PR ではなく、**Agent Architecture 全体の選択肢を比較する独立の議論**。本格的な実装は別 PR とし、議論の結論が出る前に #75 をマージしたり `main` の実行規則を変更したりしない。
- 検討対象は Codex / Agent の **Instruction Delivery、Responsibility / Authority、Orchestration、レビューの独立性、Execution Cost、運用品質**。Nuxt の Context / Kernel / Capability や Clean Architecture の「層」とは無関係である。
- この Planned の記述は PR Discussion / レビューの履歴を置換しない。数字や未検証事項は元のレポートを根拠とする。

## 1. 背景と時系列

1. **[#71](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/71)** — 長い Root 初期 Instruction の後半欠落リスクに対し、Coordinator に必読文書を明示的に開かせる入口を整備。
2. **[#73](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/73)** — Root を短い共通契約とタスク別 Must Read へ分ける候補、35 Rule ID の移行表、日英 Candidate を検討。
3. **[#74](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/74)** — GitHub Operations の規範 Owner と Designer `update-branch` 等の Operation 境界を整理。
4. **[#75](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75)** — Root `AGENTS.md` の実短縮（**67,227 → 10,125 UTF-8 bytes、約84.9%減**）、詳細 Owner への Routing、静的 Test、独立レビュー、A〜G の実運用比較。
5. **[#75 の7試行レポート](../reports/compact-root-ab-c-review-experiment-2026-10-28.md)** — 上記リンク先は #75 の Branch に存在する検討成果であり、現行 `main` 上のパスとして存在するとは限らない。実体の参照は [#75 のレポート（Commit 固定）](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/f84471b18d4cf0fb33a26ee73a33bb871c8782c3/docs/agent/reports/compact-root-ab-c-review-experiment-2026-10-28.md) を使う。
6. **2026-10-29** — 利用枠のアカウント水準の `rate_limits.used_percent` 記録を Session JSONL から後追い復元。独立 Reviewer / 分身 Architect による総括を受け、Owner が #75 の採用判断を保留し Draft に戻す。次の構成候補として「3階層 + Analyst」を検討する。

重要な発言：
- [#75・Reviewer の独立レビュー](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75#pullrequestreview-5685798495)
- [#75・分身 Architect による利用枠込みの独立総括](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75#issuecomment-6476340739)
- [#75・Architect / Owner の保留判断](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75#issuecomment-6476502779)

## 2. A〜G の比較条件 — 数値の意味を崩さない

- 対象はすべて [PR #72](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72) の同一 Base `a3de36271527cb77e9796b7bd0a22232da49539c` → HEAD `145df0036edd997b8622f71ad4be7781b68f0be6`（22ファイル）。
- 旧 Root の **A / D** は各1回、短縮 Root の **B / C / E / F / G** が計5回。**同一条件の7反復ではない**。
- **A/B/C:** Coordinator を起点とする委譲ありの試行。A/B は Root 1 + 子4、C は Root 1 + 子5。委譲人数と検証経路が C では違う。
- **D/E/F/G:** 直接 Reviewer を依頼、`agents.enabled=false` で起動したが、いずれもログに Root 1 + 子1を検出、明示的な `spawn_agent` は0。子 Session の発生機構は未確定。「子なし単独」とは呼ばない。
- 全 Root Session について独立 Reviewer は model `gpt-6.1-sol`、reasoning `xhigh`、主要 Sandbox / Approval の設定一致を記録。ただし内部条件や子の完全一致を証明しない。
- Worktree / Owner 文書は比較のため揃えたが、Browser 操作、ユーザー承認、エラー・再試行、追加質問、検証 Scope、過去の議論・Design 文書に接する順序は一様でない。
- E は初回レビュー後の追加対話を Usage に含み得る。F は Browser timeout と以前の比較結果の偶発表示。G はそれを避けたが極端に低い viewport を試験していない。B は Chrome 異常出力候補が1件。

### 2.1 Token Usage と利用枠使用率の実測

| Trial | Root | 方式 | Total Input | Non-Cached Input | Output | Reasoning Output | 5時間枠増分 | 週間枠増分 |
|---|---|---|---:|---:|---:|---:|---:|---:|
| A | 旧 | Coordinator | 11,200,485 | 430,693 | 26,391 | 8,766 | +24pp | +4pp |
| B | 短縮 | Coordinator | 13,043,818 | 414,442 | 25,592 | 9,063 | +27pp | +4pp |
| C | 短縮 | Coordinator | 21,993,466 | 636,922 | 36,079 | 13,230 | +40pp | +6pp |
| D | 旧 | Reviewer 直接 | 10,804,963 | 272,483 | 23,452 | 9,373 | +18pp | +3pp |
| E | 短縮 | Reviewer 直接 | 14,808,785 | 320,593 | 28,544 | 13,309 | +23pp | +4pp |
| F | 短縮 | Reviewer 直接 | 12,188,372 | 312,404 | 23,188 | 9,054 | +21pp | +3pp |
| G | 短縮 | Reviewer 直接 | 10,515,289 | 265,817 | 24,888 | 11,539 | +18pp | +3pp |

- **Cached Input = Total Input − Non-Cached Input**。Cache は Memory 設定と別であり、新 Session でも共通 Prefix 等をキャッシュ再利用し得る。Cached Input はゼロコストではなく、Total Input から単純除外して Codex Quota 消費量とは呼ばない。
- **Reasoning Output は Output の内数**。両者を追加で足さない。いずれもログ上の活動量で、Codex 利用枠の内部換算ではない。
- 5時間・週間枠の `pp` は **`token_count.rate_limits.used_percent` の初回→最終 Snapshot の整数百分率の差**。API の請求量・Credit 原価・Quota の内部 Ledger ではない。
- 利用者は**各 Trial 中のリセットなし / A〜G の試行中に他の Codex 実行なし**を確認。5時間枠のリセットは C と D の間。A/D の `reset_at` が数秒変わった初回の機械検出は実リセットと扱わない。
- B終了51% → C初回52%、E終了41% → F初回42% のような **境界の1pp差**がある。開始直前ではなく初回 Usage Event の値であり、初回記録前のコストや1pp未満の差は捕捉できない。勝手に各 Trial に配分しない。
- 旧→短縮の A→B は **5時間枠 +24→+27pp**、D→G は **+18→+18pp**。G は D より Total Input が **2.68%減**だが、利用枠整数%上の節約は観測できなかった。
- **短縮による安定した Token 削減・利用枠節約は実証されていない**。逆に、旧版の安定した優位性を因果的に実証したわけでもない。

### 2.2 Review 品質の観測

- A〜G はいずれも Loading Overlay のコントラスト不足を P2 として報告。
- 低い viewport の文言見切れは、A/C は P3、B は認識したが正式な指摘外、D は **P2**、E は P3、F は既存議論照合後の P3、G は **検証せず指摘なし**。
- D は 320×180 や 568×240 による根拠とスクロール不能を分析した。G が見切れを検証していないことを「問題なし」とは扱わない。
- Architecture / Execution について新規の違反は「報告なし」。これは不具合不存在の証明ではない。
- 各試行が 637 Test / Typecheck / Build 成功を自己報告したが、7回の結果をレポート著者が再実行したわけではない。重大問題の検出力と、同じ検証 Scope の達成は別に評価する。
- **旧 Root の方が今回の仕事では高効率かつ高品質だった可能性は残る**。逆の可能性も残る。検証条件が揃っていないため優劣を確定しない。

### 2.3 Instruction Delivery に関する独立確認

独立 Reviewer は保存済み初期 user-role の `AGENTS.md` メッセージと実ファイルを照合し、今回の CLI Root Session に限り次を報告：

- A / D（旧）：**先頭32,768 bytes** までしか初期指示に収録されていない。
- B / C / E / F / G（短縮）：**短縮 Root 全文**（境界改行を除く）と35 Rule ID が収録された。

これは短縮版の **初期 Instruction Delivery の改善**を支持する。ただし **全文収録 ≠ 必要な Owner を正しいタイミングで全文読む ≠ 正確に理解・遵守する ≠ Review 品質**。旧版も必要な後半を明示的に再読込できる。Developer / Designer 単独、nested cwd、他クライアント、GitHub Mutation 前の全経路の遵守は未確認。

## 3. 比較すべき設計オプション（いずれも採用決定ではない）

| Option | 概要 | 強みの仮説 | リスク / 未確認事項 |
|---|---|---|---|
| A. 旧 Root 維持 | 比較的長い共通規則を起動時に与える | 具体的な判断材料が早く揃い、詳細再読込が少ない可能性 | 今回の CLI 注入は32 KiBで切れた。末尾規則の発見性・メンテナンス |
| B. #75 短縮 Root | 最小共通契約 + Task 別 Must Read | 初期全文収録、Owner の明示、更新点の分離 | 追加参照、理解の統合、見落とし、実行 Cost 相殺の可能性 |
| C. 中間的 Root | 重要かつ頻用する判断規則を Root に保持、詳細 Owner へ委譲 | 初期 Context と情報量の均衡の可能性 | 何を Root に残すかの基準、二重記述と不整合 |
| D. 3階層 + Analyst | Agent の階層と調査責務を再設計する案 | 調査・判断・実行・レビュー等の責任をより明瞭にできる可能性 | 起動数・委譲・引継ぎ Cost、独立性、権限、具体構造が未決 |

これらは比較軸が同じではない。**Instruction Packaging（A/B/C）と Orchestration Topology（D）は組み合わせ可能**であり、「短縮 vs 3階層」の排他的二択にしない。

## 4. 「3階層 + Analyst」の検討入口

### 4.1 現在確定していること

- ユーザーは、現在の Coordinator / Developer / Reviewer / Designer 体制を前提に、**「3階層 + Analyst」**の構成を新たな検討候補として挙げている。
- 本文でいう **3階層は Agent の協働・指示・責務の検討概念**であり、アプリケーションの Context / Kernel / Capability や Presentation / UseCase / Infrastructure の Layer に読み替えない。
- 具体的な 3階層の名称や上位・下位方向、Analyst をどこに位置付けるか、どの Role に GitHub 権限を与えるかは、**本検討で確定させていない**。

### 4.2 決める必要がある問い（まだ回答ではない）

1. **各階層の Responsibility / Ownership:** 何を決定し、何を委譲し、何を検証し、何を他階層へ渡すのか。Coordinator / Architect / Reviewer との重複や責任の空白はないか。
2. **Analyst の目的:** Repository / Code の探索、変更影響の分析、計測と実験の分析、設計選択肢の整理のうちどの責務か。既存 Explorer と別の Named Role にするだけの意味はあるか。
3. **Analyst の独立性:** Reviewer の独立判断の前に結果を見せるか、証拠ポインタだけを渡すか。調査結果の再検証 Owner は誰か。
4. **Scope:** すべてのタスクに Analyst を必須とするか、複雑・横断的な判断だけに任意起動するか。簡単な Vertical Slice での Cost と Delay は許容範囲か。
5. **権限:** Analyst に Read-only 以外の GitHub mutation や Code Publication を許すのか。既存の PR ごとの明示許可、Role Bot Identity、Reviewer と Developer の境界はどう守るか。
6. **Session / Thread と引継ぎ:** 同じ Context をどこまで再利用できるか。巨大な Tool Result をそのまま転送せず、証拠へのポインタ・確定事項・仮説をどう保存するか。
7. **Instruction Ownership:** Root / Role TOML / 詳細 Owner をどの階層が読み、いつ読み直すか。重要な禁止事項の直接注入と Task Routing をどう調整するか。
8. **Failure / Escalation:** 調査不能、レビュー不一致、GitHub Action 失敗、未検証 Scope、Architecture の所有境界が曖昧な場合、誰へ判断を戻すか。
9. **費用対効果:** 多層化と Analyst 追加の Token / Quota / Approval / Browser / Human Intervention 増加が、品質・手戻り低減で相殺されるか。
10. **命名と規則化:** 役割が固まるまでは `.codex/agents/analyst.toml` 等の新規 Custom Agent・Workflow・大規模 Framework を追加しない。

### 4.3 比較時に維持したい不変条件

- **Architectural ownership を明示**し、Agent の役割名だけで Owner を曖昧にしない。
- **Independent Review** を保ち、Analyst / Developer の評価を Reviewer が単に代筆・追認しない。
- GitHub 操作は、依頼済みタスク・PR・Head SHA・Operation・Identity の制約に従う。役割追加が権限拡張を自動的に意味しない。
- Role ごとの必読資料、実測された Session の範囲、未検証条件を区別する。
- 共通 Instruction に含まれる重要な安全・権限制約を、単なる検索ヒントへ劣化させない。
- すべてのタスクに複雑な階層や Agent 数を強制せず、Vertical Slice に応じた必要十分な実行を検討する。

## 5. 評価方法：今回は確立した「測定できるもの」を次へ引き継ぐ

### 5.1 比較単位

- **同じユーザータスクを必要な品質まで完了した Root + 関連 Subagent 合計**で比較する。個別 Agent の使用量だけでは全体最適を判断できない。
- 複数 Role の起動条件 / 指示 / モデル / reasoning effort / 対象 Base・HEAD / Source / テスト環境 / Browser / Approval / 必須検証項目 / 時間窓を記録し、差があれば因果評価から切り離す。
- Review 品質は単なる指摘件数ではなく、真に重要な Issue の検出、False Positive、Severity の妥当性、検証 Scope、再現根拠、見逃し、独立性、手戻り、作業者の介入負担も見る。
- 実行順や Cache 状態の影響があるため、必要な場合のみ少数反復・順序入替を行う。#75 と同じ大規模レビューを漫然と増やさない。

### 5.2 Session JSONL による記録

- 既存 `scripts/codex-metrics.mjs` は `session_meta.payload.cwd` による Repository / Worktree への帰属と、`event_msg` / `token_count` の **累積値差分**を集計する。全部の累積値を単純加算しない。
- 観測可能な Token は **Input / Cached Input / Non-Cached Input / Output / Reasoning Output**、使用イベントと Root / Subagent の帰属、時間帯別の活動。Collector の対象 Directory を変えた Snapshot 同士を無条件に差分比較しない。
- 保存済み `token_count.rate_limits.used_percent` から **5時間 / 週間枠の初回・最終使用率**と `reset_at` を確認する。前後の整数 pp は観測であり、内部 Quota Cost そのものではない。
- `rate_limits` はアカウント単位。前後差を特定タスクに帰属させるには、他の Codex 実行なし・時間窓・リセット・初回ログ境界の確認が必要。
- Browser / Tool の Error・再試行、Approval の選択、子 Session の匿名・未帰属、Fork / Archive の履歴継承、Runtime / Model / Effort、Test・Browser の検証 Scope を併記する。
- **Memory OFF ≠ Prompt Cache OFF**。Cached Input の多さから Memory 設定を推定しない。Cached Input を課金や Quota 換算で無料とみなさない。
- Tool Log の Path Mention は全文読込・理解・実行の証明ではない。必要なら Session の初期 Instruction / 実際の読込 Tool Result を独立に照合する。
- Raw Session、会話本文、Session ID、絶対パス、秘匿情報は GitHub 公開文書へ貼らない。公開できる要約・集計・検証境界だけ記録する。

### 5.3 検証の最小ユースケース候補（未承認）

- **Small / Scoped:** 1件の既知 UseCase / UI 修正と限定 Test。短い Instruction、少ない委譲が有利か。
- **Cross-boundary:** Context / Kernel / CQ Execution / Presentation を跨ぐ契約変更。必要 Owner を正しく発見できるか。
- **Review / UX:** UI + Execution の欠陥を定めた viewport・Interaction / Accessibility ケースで独立に検証。レビュー Scope を揃える。
- **GitHub Operation:** Read-only の確認から mutation 前 Must Read / identity / SHA Guard まで。書込み E2E は別途明示承認のもと、専用安全な Test Branch 等を使用。

## 6. 決定事項 / 未決事項の台帳

### 確認済みまたは Owner が明示した事項

- #75 の短縮 Root は、今回の CLI Root 条件での初期指示欠落を軽減した（独立 Reviewer の保存ログ照合による限定的な結果）。
- #75 の利用枠削減、Token 効率向上、レビュー品質同等性は**実証されていない**。
- 旧 Root が実用上優れていたという見方は合理的な対立仮説として残す。
- #75 は採用保留として Draft に戻し、実装案・レポート・レビュー結果を保存する。
- 新しい設計検討は #75 の Branch からではなく、`main` から独立して始める。
- 「3階層 + Analyst」は今後の検討候補であって、実装指示・確定仕様ではない。

### 未決定

- 3階層それぞれの名前、方向、責務、Context の共有粒度と寿命。
- Analyst の責務、既存 Explorer との差、起動条件、Read-only/Write 権限、Reviewer との関係。
- Root Instruction を旧 / 短縮 / 中間のどれにするか、頻用する規則を最初に与える基準。
- #75 の短縮案を最終的に採用 / 修正 / 破棄するか。
- 新構成を評価するための代表タスクと最低限の品質・Cost 指標、必要な反復数。
- 現行の Codex CLI / Desktop / 他クライアントにおける Role・nested cwd・Worktree の適用差。

## 7. 次の議論の入り口

1. まず **「3階層」が何を分けるものか**（責務・意思決定・実行・Review・調査の関係）を図示し、採用候補と別案を並べる。
2. **Analyst の独立した責務**を、既存 Coordinator / Reviewer / Explorer から差分として説明する。新 Role / TOML を増やす理由と不要な場合を比較する。
3. 各 Role の Task Input / Output、引継ぎ情報、Error / 未検証時の Escalation、GitHub mutation 権限を具体例で確認する。
4. Root / Owner / TOML の文書境界と、必読 Contract が初期に欠けない方式を設計する。
5. 小規模の実務タスクで段階的に検証する。**Quota 使用率・Token・品質・人間介入**を並列に見る。
6. 採用判断ができたときだけ、正式 Owner と Agent Config を変更する実装 PR に進む。#75 の採否もその時点で決める。

---

**関連の正式資料:** [Codex Multi-Agent 運用](../codex-orchestration.md) / [Codex Metrics](../codex-metrics.md) / [GitHub Operations](../github-operations.md) / [#75 7試行レポート](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/f84471b18d4cf0fb33a26ee73a33bb871c8782c3/docs/agent/reports/compact-root-ab-c-review-experiment-2026-10-28.md)。

**履歴の取り扱い:** この Planned は「現時点で結論を急がない」こと自体を明示するためのもの。新たな議論・計測で解釈が変わる場合は根拠・日時・差分を残し、当時の実測値を遡って書き換えたり、未承認の案を既成事実化したりしない。
