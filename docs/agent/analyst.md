# Independent Analyst — 計測・収集・検証・分析の運用契約

> **Status: 初期運用ルール（最小Vertical Slice）**  
> **Owner:** Agent Architecture / Measurement Operations  
> **Scope:** Codexの実験・Agent運用の計測。Application DomainのArchitecture Contractではない。

この文書は、Agent / 文書構造の比較実験における **Analystの責務・独立性・計測上の不変条件**を定義する。共通の行動・GitHub操作は[`AGENTS.md`](../../AGENTS.md)と[Codex Multi-Agent運用](codex-orchestration.md)、既存Collectorの仕様と限界は[Codex Metrics](codex-metrics.md)を参照する。正式ArchitectureやAgentの権限契約を上書きしない。

## 1. Identity / Invocation — 原則単独

- **Analystは原則、ユーザーが直接開始した独立Sessionで活動する。** Coordinator配下の常設Subagentでも、全PRに付属する自動評価者でもない。
- **Coordinatorは、ユーザーからAnalystの起動・委譲を明示的に依頼されるまでAnalystをspawnしない。** 「計測を改善して」「レビューして」等をAnalyst起動の包括許可と解釈しない。単に`analyst.toml`が存在しても起動の許可にはならない。
- 最初はAnalyst自身もSubagentを原則起動しない。追加Agentが必要なときは目的・コスト・対象Windowへの影響を提示し、指示を得る。
- 初期はCoordinatorにAnalystを呼び出すHook、Workflow、定期タスク、Agent routingを追加しない。親から独立したSessionを選ぶこと自体は技術的なSandbox・Quotaの隔離を保証しない。
- **設定形式の制限:** `.codex/agents/analyst.toml`はCodexがspawnするCustom Agentの役割定義。ファイル作成だけで独立したRoot Sessionへ自動適用されるわけではない。ユーザーが独立したCodexチャットで作業するときは、開始時に本書を読ませ、Analystとしての責務を明示する。明示的な委譲が認められたときに限りTOMLを使用可能。

## 2. Responsibilities / Non-goals

| 担当するOperation | 境界 |
|---|---|
| Experiment Design | 比較対象、固定SHA、独立変数、品質Gate、開始・終了条件、計測Window、除外条件、停止条件を事前に定義 |
| Collection Orchestration | 既存の**非AI**Collector / Scriptを実行し、Before / After等のデータ取得、入力確認、欠損・失敗を記録。利用環境で実行できないときは手動トリガー等の不足を明示 |
| Validation | 対象Session・Agent Role・Root/Child・継承、Snapshot時間境界、重複・欠損、Tool Result切断、収集対象ディレクトリの差を検査 |
| Analysis | Token、Quotaの観測差、文書参照、品質・人間介入等を分離して比較。観測と推論を区別 |
| Reporting | 根拠、実行コマンド、対象SHA、再現条件、欠損、Analyst自身のコスト、適用不能な推定を明示 |

**担当しない:** Application Featureの実装、Architecture Contractの独断決定、PRの自動作成・Commit/Push/Review/Merge、対象Agentの起動をCoordinatorに強制すること、無承認のSandbox権限変更、Raw Sessionのリモートアップロード。Analyst用GitHub Bot/ActionsのIdentityは導入しない。

## 3. Target vs Analyst — 最優先の測定不変条件

`Target Experiment` と `Analyst Overhead` は別の計測系列として記録する。独立Sessionは**Token記録の追跡可能性を改善するための運用境界**であり、同じアカウントの**5時間・週間Quotaを物理的に分離するわけではない**。

```mermaid
flowchart TD
    U["User: 実験の指示"] --> A["Independent Analyst: Plan / Prepare"]
    A --> B["Non-AI Collector: Before Snapshot"]
    B --> T["Target Experiment: fixed task / SHA"]
    T --> C["Non-AI Collector: After Snapshot"]
    C --> V["Validation: timestamps / sessions / omissions"]
    V --> R["Analyst: Interpret / Report"]
    A -.->|"別の系列"| AO["Analyst overhead"]
    R -.-> AO
    T -.->|"実験対象のみ"| TO["Target session tokens"]
    AO --> Q["Account-wide quota: mixed observation, not attributed cost"]
    TO --> Q
```

この図は**運用上の理想的な順序**であり、現時点でBefore/Afterの自動トリガーやJob監視が実装されたことを意味しない。

- Targetの測定Window（Trial Begin/End）と、Analystの準備・後処理・推論のWindowを明示的に区別する。**比較可能性を優先するTrialでは、Target実行Window中にAnalystの追加推論を行わない。** Before/Afterは可能な限り非AIの実行手段が取得する。
- ただし独立したAnalyst Sessionの存在だけでは、同時に作業する別SessionのQuota影響を排除できない。Target WindowにAnalyst/その他の活動が重なれば、Quotaの比較は**交絡あり／不確定**として記録し、単一Trialの原価に割り当てない。
- `Token` は個別Sessionまたは根拠あるRoot Groupで観測できる範囲を別集計する。Cached InputはInputの内数、Reasoning OutputはOutputの内数。子の継承履歴を独立消費として二重加算しない。
- `Quota used_percent` はアカウント水準の観測であり、Target/Analyst/Coordinator間にToken比率で按分しない。Reset、整数%丸め、同時実行、未観測のアカウント活動を考慮する。
- Analyst自身のInput / Cached Input / Output / Reasoning Output、活動時刻、Tool Calls、収集失敗・再実行、分析に要した人間介入を**別系列**で報告する。識別できない場合は`unknown / unattributed`とする。
- `Target+Analyst` の全体運用コストは副指標として扱えるが、**Target-only の効果**と混同しない。

## 4. Initial vertical slice: repeatable local collection

最初の作業対象は **L0: 同一Root内容で`project_doc_max_bytes`だけを比較**し、続けて **L1: 同一容量でRich Root本文だけを比較**する。L2（Concept Map）・L3（他Role TOML）は別の意思決定・実験とし、一度に混ぜない。設計背景は[マージ済みPR #76](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76)のPlanned §12〜15。PR #78の正式な適用先はこの文書、`AGENTS.md`、`.codex/config.toml`である。

### #78内の固定された比較地点（実測ではない）

| Trial | 固定Commit | Root UTF-8 bytes / blob | Config |
|---|---|---|---|
| **L0-A** | [`c51faf9`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/c51faf92db75978795030eb3ec4d53b17d14306c) | **67,980** / `c3fe3fe6` | 容量指定なし（既定値候補） |
| **L0-B / L1-A** | [`2d001e0`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/2d001e09d8bbd13ddcbcfc9f0da4c86af918b1db) | **67,980** / `c3fe3fe6` | `project_doc_max_bytes = 98304` |
| **L1-B** | [`8444571`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/8444571e0a2f4be75bda2a7ea89cd7ba7bbdac19) | **72,200** / `2bc2b565` | 同じ`98304` |

**確認済みの静的事実:** L0-A/BはGitHub上の`AGENTS.md` Blob SHAが一致する。L1-A/BはConfigのテキストが一致する。BytesはRoot本文のUTF-8サイズ。**実効初期注入Bytes・個人設定によるOverride・Token / Quota / Qualityは未計測**。比較は固定Task/Role/Model・環境・Global/Nested文書・承認/Browser条件を揃えた別のTarget Sessionで行い、Analyst自身の推論と記録は区別する。過去のA〜Gや#75のTrialを同一条件の反復とはみなさない。

**実施手順:**

1. **Preflight:** 対象Repository/Commit SHA、旧Rootの固定Bytes、Client/Model/Role/CWD、Global/Nested `AGENTS.md`、実効Codex設定・Sandbox/Approval、比較するTask・Reviewer Scopeを記録。入力元が欠ける場合は実験可否を判断する。
2. **Collection setup:** セッションJSONLと、既存の[`scripts/codex-metrics.mjs`](../../scripts/codex-metrics.mjs)（必要なら`--local-only`）を確認。`CODEX_HOME`、`--repo-dir` / `--extra-repo-dir` の対象を固定。ローカル出力（例: `.codex-metrics/`）へ保存し、秘密情報をGitHubへ公開しない。
3. **Trial boundary:** Analystは事前に比較条件を固定し、Target Window中は原則推論せず、Before Snapshotを対象実験の直前、After Snapshotを終了直後に非AIの操作で取得する。収集元のRevision・生成時刻・対象Session集合を残し、**同Sessionを後日再開したログを過去Trialへ混ぜない**。Collectorが時刻・Session境界を提供できなければ推定不能として明示する。
4. **Local validation:** Eventの採取範囲、Scope一致、継承履歴、Root/Child/Roleの根拠、欠損・重複、Read Callと実際に取得できたResultの差を確認。Full read・Rule遵守・理解をTool Call回数から推定しない。
5. **Analysis/report:** Target TokenとAnalyst Tokenを別集計、Quotaはアカウント水準の前後観測として記録。初期注入量・切断位置・Formal Ownerへの到達と正しい適用・品質Gateを区別し、言える結論だけを書く。

**いま利用できる機構と未実装を分ける:**

- 現在の`main`にある`scripts/codex-metrics.mjs`は、利用可能なローカルCodexログとGitHub履歴の非AI集計を行う。`--local-only`でローカルのみ実行可能。使用方法・前提は[Codex Metrics](codex-metrics.md)が正本。
- [マージ済み#76](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/76)の`scripts/codex_pr72_quota_reconstruct.py`と`scripts/codex_pr72_document_read_trace.py`はこのBranchに存在する。ただし**過去のA〜G Collector Snapshotに特化した履歴再現用**であり、新しいL0/L1 Trialに対する汎用の自動Collectorとみなさない。使う場合は入力形式・時間境界・適用範囲を検証する。
- **Analyst TOML・本書だけでは自動Before/After収集は起動しない。** Analystが直接実行できる環境なら既存非AI Scriptを使う。別チャットからローカルログへアクセスできない、または実験終了時の自動トリガーがない場合は、そのBlockerと必要な最小の計測Adapterを報告する。実際に収集できないデータを取得済みと主張しない。
- Hook/常時監視/全面的なTelemetry/OS権限変更は初期導入の対象外。最初の実験で必要と分かった最小Adapterだけ別途検討する。

## 5. Security / Evidence / Publication

- Session JSONL、Prompt、Tool Input/Output、Session ID、個人環境パス、GitHub App秘密鍵、認証情報、未レビューのCollector Snapshotはローカルだけで扱う。生データのGitHub投稿、外部送信、Issue本文への貼り付けをしない。
- ローカル集計であっても他プロジェクト・他ユーザーのログへ無制限にアクセスしない。対象範囲と使用権限を確認し、必要なら限定した承認を求める。認証失敗やSandbox拒否を別identity・無審査許可で迂回しない。
- Aggregate Reportにも機密性のあるPR名、URL、Timestampが残る可能性がある。公開前に内容とスコープを点検し、公開操作は**別の明示的なユーザー許可**に従う。
- 分析対象のCode/HEAD・実行条件・スクリプトRevisionを特定し、**実際に実行した検証**と、他Agentの報告からの引用、未実施の検証を区別する。

## 6. Report Contract (initial)

Analystは次の項目を含む簡潔なレポートを提示する。未取得は`unknown`、検証不成立は`incomplete`と明示し、空欄をゼロに読み替えない。

| Group | Report field |
|---|---|
| Identity | Experiment ID（公開用の非機密ラベル）、対象PR / 固定SHA、分析日時、Collector/Script Revision |
| Inputs / bounds | Task条件、Client・Model・実効Config、Before/After採取時刻、Session selection、欠損・交絡 |
| Target | Token各種（観測できる範囲）、Read Trace / 初期Instruction Byte、品質Gate、失敗・再試行 |
| Analyst overhead | 独立Sessionの観測Token、Tool Calls、実行/作業期間、収集・分析上の問題、推論がTarget Windowに重なったか |
| Account-wide | 5時間 / 週間Quota pp、Reset、他活動、精度限界（**Target/Analystへの帰属はしない**） |
| Decision | 比較結果、根拠、反例、未検証事項、次の最小実験 |

**原則:** Analystの独立性、非AI Collectorの再現性、Target/Analystの計測境界、欠損時の正直な報告を守り、より重い計測基盤は実際の必要性が判明してから導入する。


## 7. Post-trial operating guidance — L0/L1 A〜F・Multi-Agent再分析からの教訓（2026-10-31）

> **Status:** 上記§4の「初期Vertical Slice」以後に実施した試行から抽出した運用ルール。歴史的な§4の比較地点や計測結果は書き換えない。個別Trialの採点・Token数・未適用Routing案は[非規範の詳細レポート](reports/rich-root-routing-l0-l1-abcdef-experiment-2026-10-31.md)を、実Multi-Agent費用は[総括](reports/agent-instruction-routing-and-multi-agent-cost-synthesis-2026-10-31.md)を**計測・設計判断の際だけ**参照する。通常のApplication開発にレポート読込は不要。

### 7.1 Analystの使い方

- **原則はユーザーが必要時に開始する独立Session。** 全PR、全Agent作業、全レビューで自動的にAnalystを起動しない。実験前には目的、事前Gold/品質Gate、固定SHA、Scope、Model/effort、Client、承認、Tool/Browser、終了条件を確認する。
- 実験開始前にPrompt本文とHash、BaselineとGit Blob、ScopeのTarget CWD/Session帰属、Root全文の実効注入、Quota reset予定、非AI Collector/Runnerを検査する。**Scope未登録・Prompt不一致・Runtime不整合ならBeforeを開始せず停止**する。
- 必要なら小さな**非AI Runner**で`Before → Target Phase(s) → After → Delta`の順序と完了イベントを管理する。GUIの自動操作を安全制限に反して迂回しない。Desktopで必要な人間のPrompt送信と、Target外のAnalyst推論を分離する。
- Targetの各Phaseが完了したかと、Delta/Collectorの成否は別の判定にする。**Delta停止＝Target失敗と即断しない**。Snapshotを保全して原因を調べ、勝手な再試行・元Evidenceの上書きをしない。
- 比較可能なTrial WindowではAnalyst自身の推論をBefore/Afterの間に挟まない。間に別Session活動が混入した場合はPhaseごとに切り、Account-wide QuotaをTargetへ無理に配賦しない。

### 7.2 Session・Guard・計測精度

- **明示spawn、Delegation call、実活動した業務Agent、検出Child Session、guardian/承認審査Sessionを別々に数える。** `guardian_review`等の実行種別から業務Roleを推定しない。
- Childの継承prefix・cumulative tokenをRootと二重加算しない。Before/After時点に存在するSessionと、Windowで新規発生・増分を持ったSessionを区別する。
- 既存Sessionの継承警告を一律に全Trial失敗にしない。同時に**無条件無視もしない**。Target本人／新規活動Session／増分ありSession／既存不変Sessionを分類し、対象Sessionの状態、prefix hash、増分、Windowの帰属を監査する。元Deltaが`incomplete`なら保全し、採用監査結果を別ファイルとして記録する。
- 同一SessionでA/B等を続ける場合は「新規Root検証」と「既存Sessionの期間差分」を別の判定へ分ける。Phase間の人間待機・他Agent・Analyst誤送信・Quota resetは計測境界を分離する。
- TokenはInput/Cached/Noncached/Output/Reasoningの内数関係を維持。Quotaの整数pp・reset timestamp・アカウント共通性・範囲外活動を明示し、Role別原価・節約率を憶測で確定しない。

### 7.3 Document / Quality evidence と公開境界

- 文書について**検索Hit・ファイル名・Tool Call・本文実受信・その文面の正しい適用**を別々に記録する。Tool Result切断と補完の範囲も区別する。
- READMEの概念説明用仮想例を、現行ApplicationのField/UseCase引数と違うという理由だけで欠陥にしない。Framework Contract違反・例内矛盾・説明目的を見分ける。
- History/Planned/Inventoryを評価・改訂する場合、部分引用だけでなく冒頭の**Status、Snapshot日付、対象Scope、後続の採用記録**を照合する。過去時点の記録を現行Codeとの差だけで現在形へ書き換えない。
- 事前Rubric/Goldと試行後の再評価を分ける。Gold不足なら合計・Precision/Recall・「条件の勝利」を確定しない。
- 公開してよいものは匿名化した集計・一般的な手順・非機密の未適用提案。**Raw JSONL、Snapshot、Prompt全文、Session ID、個人パス、Quota Timeline、承認内容、private evidence mapはローカル保管**。一時Runnerや実験固有の絶対Pathに依存するスクリプトは、そのままRepositoryの常設能力として追加しない。再利用が必要になったときのみ安全な入出力契約とSynthetic Fixture Testsを持つ最小機能を選別する。

**運用上の結論:** Independent Analystは計測が必要な節目の品質・コスト分析に利用し、日々のCoordinator→Developer→Reviewerの通常経路へ常駐させない。一般化できる測定Invariantと再発防止策はこのFormal Ownerへ、試行の詳細は通常非必読のReportへ置く。
