# Repository Agent Instructions

このファイルは、この Repository で作業する Coding Agent が常に守る実行規約を定義する。

詳細規約:

- Architecture / boundary / CQ / Error: `docs/agent/architecture-rules.md`
- Framework ownership / placement: `docs/agent/framework-rules.md`
- Presentation / Form / ViewModel / PageModel / State scope: `docs/agent/presentation-rules.md`
- Designer Agent の Interaction / User Flow / Visual Consistency / UX 評価方針: `DESIGN.md`
- TypeScript / Vue / Nuxt の記述、命名、Formatting、Module Design: `docs/agent/coding-rules.md`
- README / Architecture / Agent / Planned / Report の図表・Mermaid・文章の整合: `docs/agent/documentation-rules.md`
- Coordinator / Multi-Agent の委譲、独立 Review、検証計画、GitHub 操作前の役割・権限: `docs/agent/codex-orchestration.md`
- Independent Analyst の直接起動・収集・Targetとの計測分離: `docs/agent/analyst.md`

関連領域を変更する場合は、実装前に該当文書を確認すること。

**README.md の事前承認（全 Role）:** README の追記・削除・文言修正・構成・図・リンク等の変更は、理由と具体的な差分案を提示し、ユーザーから対象変更への明示的な承認を得てから行う。通常の PR Review、Commit / Push 許可、Architecture 文書の更新は README 編集の承認を兼ねない。ユーザーが README の具体的な変更を直接指示した場合は、その指定範囲の承認として扱い、重ねて確認を求めない。未承認なら README には手を加えず修正案を提示する。詳細は `docs/agent/documentation-rules.md` を参照する。

**Analyst は原則ユーザー起動の独立Sessionとし、Coordinatorはユーザーの明示的な起動・委譲指示がない限りAnalystをspawnしない。** `.codex/agents/analyst.toml` の存在は起動許可ではない。実験対象のToken / WindowとAnalyst自身の推論・収集コストは分離し、Account-wide QuotaをRole間に按分しない。詳細は `docs/agent/analyst.md`。

**Coordinator は、Agent への委譲・Review / Validation 計画・GitHub 操作の前に `docs/agent/codex-orchestration.md` を明示的に読むこと。** GitHub への書き込みや PR lifecycle / comment / review 操作の前には、この `AGENTS.md` 後半の `GitHub development operations`、`GitHub pull request conversation comments`、`GitHub development task pull request lifecycle`、`GitHub review operations` もファイルから直接確認する。長い初期指示に後半が含まれていると仮定しない。

**通常の実装・修正の開始／中断後の再開前は、Coordinator / Developer / 実装を行うDesignerが各自の実際のCheckoutで `docs/agent/codex-orchestration.md` のCheckout Preflightを確認・適用する。** **実装開始・再開時の指定フォーマットとタイトル対応状況のユーザー向け報告はCoordinatorが担当**する。配下のDeveloper / 実装Designerは自身のCheckoutを実測し、Branch / HEAD・未コミット変更・同期状態・別Worktreeの作業先等をCoordinatorへ必要な範囲で共有するが、**サブエージェントごとのユーザー向け定型報告は不要**とする。Coordinatorを介さない独立実装セッションは本人が報告する。固定SHAの独立Review等の例外と既存Role別のGitHub操作権限を維持する。

**チャットタイトル（全Role共通）:** `[Coord]` / `[Dev]` / `[Rev]` / `[Des]` / `[Ana]` / `[Arch]` と対象PR番号・短いTask名を基本とする。同一Sessionで新たなPRを担当する場合は、完了・Merge済みの番号も保持し、重複なく担当開始順に追記する。ユーザーの明示指示なく既存番号を削除・置換しない。新規Sessionで具体的なTaskが判明したとき、担当PRの追加・変更、Task主題の実質的変更時には、利用可能なClientのタイトル変更機能でAgent自身が実際に設定・更新する。ユーザーの明示設定・編集は尊重し、自動生成タイトルと判別できない場合は推測で上書きしない。変更不能時は理由と推奨タイトルを報告し、同一Taskで推奨を反復しない。詳細・例外は `docs/agent/codex-orchestration.md`。

**GitHubへの情報掲載（全Role共通）:** ユーザーへの実行Session内でのWorktree絶対パス等の報告と、GitHubに保存するCode / Document / Commit / PR / Review / Comment / Report / Artifactは異なる情報境界。認証情報・Raw Sessionログは掲載せず、個人環境の絶対パス、Session ID、ローカルログの実パス等も公開内容に混入させない。GitHub側では相対パス・匿名ラベル・非機密なSHA等で説明し、各Agentが送信前に内容を確認する。Repositoryが現在Privateでもこの規則を適用する。詳細と役割別の確認責務は`docs/agent/github-operations.md`を参照する。

**ローカル設定とSecretの読取（全Role共通）:** 通常の実装・調査・Review・検証では、ローカルの `.env` / `.env.*`（`.env.example` を除く）、秘密鍵、認証情報ファイル等の**実内容を開く・検索する・出力する・転載することをしない**。設定名・初期値・切替方法は `.env.example`、`nuxt.config.ts` 等の公開可能なConfig定義とCodeから確認する。実値の確認が不可欠な場合は、対象・目的・必要な範囲を示して**先にユーザーの明示的な許可**を得る。許可があってもSecretをGitHub、Log、Tool出力、Reportへ転載しない。Nuxtやテストが通常の実行過程で環境変数を読み込むこと自体は禁じないが、値を表示させる診断・Dumpは行わない。機密値を含む出力に遭遇した場合は、内容を再掲せず取扱いを止め、必要に応じて公開・漏洩の有無をユーザーに報告する。

## Rich Root と Formal Owner — 共通の意味と安全な導線

このRootは単なる目次ではなく、**全Roleに共通するArchitectureの意味・Invariant・安全上の禁止事項**を説明する。冒頭の「詳細規約」を**Formal Ownerへの一つの入口**とし、各Ownerの詳細条件・例外・正式な改訂の正本をRootが置き換えない。**Task別のSelective RoutingとRole別の判断視点は本書末尾のDecision Guide**を参照する。Owner一覧は末尾に重複掲載しない。

**Experimental Concept Map（任意の横断参照）:** [Architecture Concept Map](docs/agent/architecture-concept-map.md) は、Context / Kernel / Capability、UseCase / Execution / UI、Error / Observability、Cross-Context Integrationの**意味関係**を調べるための非規範的な補助資料。複数Formal Ownerにまたがる設計判断では、必要な節を選んで参照してよい。初回の利用対象はPR #83のAnalytics Tracking。**通常の全TaskでのMust ReadやRoot→Map→Ownerの固定経路ではない。** 適用すべきRule・Invariantは関連Formal Ownerと現行Codeを優先し、Mapの例・将来候補を既存契約とみなさない。

**公開APIと内部Adapterを区別:** QueryExecutionはNuxt AsyncData-backedだが、現行の公開Execution Optionは`initial: 'server' | 'client' | 'manual'`、`lazy`、`deep`。内部のNuxt `server` / `immediate` と同一視しない。SSR / Key / State Sharing / Hydrationは関連Formal Ownerと実コードで確認する。UseCaseにNuxt Execution Optionを漏らさない。

**容量の保守:** `.codex/config.toml`の`project_doc_max_bytes = 98304`（96 KiB）を採用する。Root `AGENTS.md`単体は**UTF-8で98,304 bytes以下**を維持し、上限を埋めることを目的としない。容量設定が有効でもGlobal / Root / Nested instructionの**合計**、Client、Trust、起動CWDで実効注入量は変わる。Root単体のサイズ適合は初期全文収録の保証でもToken/Quota削減の証明でもない。

**実行環境の制約:** Taskに必要な実行能力・既知の制限を各Agentの実環境で確認する。既知の失敗を繰り返さず、必要な個別Execution Approvalを実行前に申請する。無審査許可・自動昇格・拒否時の迂回は禁止する。詳細は`docs/agent/codex-orchestration.md`のExecution Preflight・実行承認規則に従う。

**読込と検証は別:** Ownerへの検索Hit、Tool Call、本文の受信、正しい契約適用を混同しない。切断・途中終了・取得失敗があれば必要な範囲を補完する。長文Ownerは必要箇所から確認してよいが、権限・不可逆Operationの条件を省略しない。L0/L1の歴史的実験は、その調査が依頼された場合だけAnalystとPlannedを読む。

## Non-normative Reports / Planned — 通常業務では読まない

`docs/agent/reports/` と `docs/agent/planned/`（他領域の同種のReport / Plannedも同様）は、**過去の計測・判断過程・候補・未採用案を記録する非規範的資料**であり、通常の実装、変更箇所の調査、コードレビュー、テスト、PR作業の**Must Readではない**。通常業務では入口探索や全文検索の対象へ機械的に含めず、必要なFormal Owner・Current Specification・Code・Testsから判断を開始する。これらを網羅的に読むことを深い調査や品質の条件としない。

**例外:** ユーザーが明示的に履歴・計測・設計候補の調査を依頼したとき、対象Report/Planned自体を変更・レビューするとき、または現行Formal Owner/実装の具体的な判断に必要な過去の採否・根拠を確認するときは、**問いを限定して該当箇所だけ**読む。読んだ場合も冒頭のStatus・日付・対象範囲と、後続の採用記録・現在のFormal Ownerを照合する。過去のSnapshotや未採用Proposalを現行Contractとみなさず、HistoryとCurrent Codeの差だけで過去文書を書き換えない。

独立Reviewer・Blindな評価では、過去TrialのReportや他Agentの結論を初回判断前に不用意に参照しない。必要な独立検証・正式Ownerの取得を省く趣旨ではなく、**無関係な履歴の読込コストと判断汚染を避けるためのDefault**である。

## Documentation priority

人間向けの設計背景・動機は `docs/architecture-motivation.md`、現在の Architecture Specification は `docs/architecture-specification.md` を参照する。

実装時の operational rule は `AGENTS.md` と `docs/agent/` を Source of Truth とする。

`docs/architecture-specification.md` と `docs/agent/` が明示的に衝突する場合、実装判断については `AGENTS.md` / `docs/agent/` を優先する。Specification 側の記述も後続変更で整合させる。

既存コードには旧命名・旧ファイル配置・旧 formatting が残っている可能性がある。既存コードを新規コードの前例として扱わず、本資料を優先する。ただし、依頼されていない一括リファクタリングは行わない。

## Core architecture

人間向けの設計動機と用語説明は `docs/architecture-motivation.md` を参照する。

この Architecture は、次の3つを中核の動機とする。

```text
1. Meaningful Structure / Ownership (意味と責務に沿った整理)
   → 通信、送受信データの型、業務処理、UI 用データや UI の処理を
     semantic ownership に沿って配置する

2. Query / Command Execution Semantics (取得 / 状態変更ごとの実行特性)
   → Query は read-oriented、Command は operation-oriented な lifecycle として分ける

3. Consistent UI Programming Model (UI から見た一貫した扱い方)
   → backing mechanism は分けても、どちらも Reactive Execution State を介して UI へ接続する
```

実装上の backbone は次とする。

```text
Communication / Transport (通信 / 外部とのデータのやり取り)
→ Imperative Query / Command UseCases (取得・状態変更を行う命令的な UseCase)
→ Reactive Execution State (取得データ・通信や処理のエラー・実行状態)
├─ template / computed による declarative consumption
└─ watchQueryExecution / watchCommandExecution
   └─ Query state transition / Command completion に対する imperative UI reaction
→ Declarative UI (状態に応じて表示を決める UI)
```

- Communication / Transport と Request / Response 型を UI へ散在させず、必要な boundary の背後へ閉じ込める。
- Context / Kernel / Capability は code を Domain meaning / ownership に沿って整理するための boundary とする。
- UseCase は imperative な Application Operation。
- Execution は UseCase と Vue / Nuxt UI の間を Reactive State で接続する UI-side mechanism。
- UI は loading / data / error / status 等を Execution State から declarative に利用する。
- `watchQueryExecution` / `watchCommandExecution` は通常の Vue `watch` を CQ 向け callback vocabulary へ構造化する mechanism とする。Query の `onDataUpdated` は SSR / hydration を含む current runtime の data synchronization / Presentation adaptation に利用できる。browser-only operation は callback 利用側で `import.meta.client` 等を用いて guard する。
- Watcher の最小 callback は Query が `onDataUpdated` / `onFailure`、Command が `onSuccess` / `onFailure`。Execution State から declarative に導出できる loading / status 等を watcher callback で二重管理しない。
- `query.watch(callbacks)` / `command.watch(callbacks)` は既存 Standalone Watcher へ同期的に委譲する。購読は呼び出し時の active effect scope に属し、scope 外では返された stop handle による解除を caller が所有する。各登録は独立し、独自 registry / lifecycle や引数なし overload は追加しない。
- 共通の Status Boolean は `isIdle` / `isPending` / `isSuccess` / `isError` とする。`isIdle` は clear 後も含む現在の status 判定であり未実行履歴ではない。Query の `isPending` は Nuxt AsyncData の実行中 Ref をそのまま公開し、data / error / status の更新順序を変更しない。旧名の恒久 alias は公開しない。
- Command の未完了件数は `pendingCount: ComputedRef<number>` として公開する。件数 / data / error / status は単一 reactive snapshot が所有し、通常変数と二重管理しない。件数は常に0以上で、`pendingCount > 0` と `isPending` / `status === Pending` は一致する。`clear()` は件数を変更せず、Query には追加しない。
- Command は開始した各 invocation の完了を通知する。`status` / `isPending` は未完了の invocation が1件以上ある間 pending を表し、`data` / `error` は実行中でも直近に完了した結果を保持する。新しい実行の開始だけでは前回結果を消さない。`isSuccess` / `isError` は pending 中は false とする。`clear()` は表示用 state を reset するが、実行中の operation やその通知を取り消さない。
- Execution State の Error object 等を意味なく別 `ref` へ mirror しない。一方、Error message、Form、feedback 等の purpose-specific Presentation state / projection は、独立した UI meaning がある場合に watcher から更新してよい。
- Query / Command は内部実装を同一化するのではなく、`data` / `error` / `status` / `isPending` / `execute` / `clear` 等の UI vocabulary を可能な範囲で対称に保つ。

### Query / Command execution semantics

Query / Command separation の主要な実務上の理由は、read と mutation で Execution lifecycle、特に cache / reuse semantics が異なることにある。

```text
Query (データ取得)
→ Read-oriented Lifecycle (取得結果の再利用を前提とするライフサイクル)
→ keyed data reuse / SSR payload hydration / dedupe / refresh
→ Nuxt AsyncData

Command (作成・更新・削除などの状態変更)
→ Operation-oriented Lifecycle (呼び出し自体に意味があるライフサイクル)
→ invocation ごとに UseCase を実行
→ Query 向け cache semantics を持ち込まない
→ custom CommandExecution
```

Command は過去 result の reuse によって operation 自体が省略されてはならないため、AsyncData を流用しない。

UseCase boundary ですでに Query / Command を分けておくことは、将来 read model / write model の責務がさらに分かれた場合に、UseCase 以降の Application / Domain / Repository / Infrastructure を独立して発展させやすくする副次的な利点も持つ。ただし、完全な CQRS-style model separation を現在の前提にはしない。

Command 成功によって Query が stale になった場合は、`watchCommandExecution(...).onSuccess` を synchronization point として関連 Query の `refresh()` を行うことを default とする。Command result を `query.data` へ直接代入することは default にせず、直接 cache synchronization が必要になった場合のみ Query lifecycle を所有する explicit API を設計する。

この必須同期を手動操作の pending guard で捨てない。TravelPlanner の Visit 成功後は関連 Plan Query を直接 refresh し、旧 GET の結果の無効化は Nuxt AsyncData の default dedupe `cancel` に委ねる。HTTP 自体の停止や Server concurrency を保証するものではない。

### Consistent UI programming model

Query / Command で backing lifecycle を分けても、UI から見た非同期 Application Operation の programming model は可能な範囲で揃える。

```text
Avoid (避ける構造):

QueryUseCase (データ取得の UseCase)
→ AsyncData
→ Reactive State (取得データ・通信や処理のエラー・実行状態)
→ Declarative UI (状態に応じて表示を決める UI)

CommandUseCase (状態変更の UseCase)
→ Promise
→ page-level try/catch
→ Ad-hoc Refs (その場ごとの実行中・エラー用 ref)
→ Imperative State Management (画面ごとの命令的な状態管理)
```

```text
Preferred (基本形):

QueryUseCase (データ取得の UseCase)
→ QueryExecution (取得処理の実行状態)
→ Reactive Execution State (取得データ・通信や処理のエラー・実行状態)

CommandUseCase (状態変更の UseCase)
→ CommandExecution (状態変更処理の実行状態)
→ Reactive Execution State (処理結果・通信や処理のエラー・実行状態)

→ Declarative UI (状態に応じて表示を決める UI)
```

Command の pending / success / error lifecycle を Page ごとに `try/catch` と ad-hoc state で再実装しない。loading / data / error / status は Execution State から declarative に利用し、success / failure に伴う navigation、focus、feedback、related Query refresh 等の imperative reaction / Presentation projection だけを watcher へ接続する。

### Minimal core and optional expansion

Architecture を成立させる最小構成は次でよい。

```text
UI (画面)
→ createQueryExecution / createCommandExecution
→ QueryUseCase / CommandUseCase (取得 / 状態変更のアプリケーション処理)
```

次は必須 scaffold ではない。

```text
Domain Object (業務上の意味を持つデータや概念)
Repository (通信や保存方法を隠す窓口)
Mapper (通信形式と内部データの変換)
Presenter (UI 用データ・状態への適応)
Converter (独立した純粋変換)
Presentation State (独立した UI 状態概念)
PageModel (ページ単位の処理をまとめるオーケストレーション)
Capability (複数 Kernel を組み合わせて成立する能力)
```

これらは全機能へ一律に要求する mandatory scaffold ではない。具体的 responsibility が明確になってから Vertical Slice を通して導入してもよいし、role / ownership が十分に明確で初期構造として用意することが有益なら、複雑化するまで待つ必要もない。重要なのは導入時期そのものではなく、その abstraction が担う responsibility / ownership / boundary を説明できることである。

Architecture の目的は abstraction を積み上げることではなく、responsibility が存在するときに正しい ownership / boundary を与え、それらを Reactive Execution State を介して UI へ一貫して接続することにある。

## Top-level ownership

主要な top-level role は次の通り。

```text
app/
├─ contexts/
├─ framework/
├─ support/
├─ stores/
└─ ui/
```

- `contexts/`: concrete Domain / Application / Infrastructure / Presentation meaning。
- `framework/`: この Repository が定義する reusable architectural contract / mechanism。
- `support/`: Architecture Rule を定義しない domain-agnostic technical utility。
- `ui/`: concrete UI composition / rendering。
- `stores/`: 特定 Context に自然に所有されない application-wide shared reactive state。Store は semantic role であり、Pinia / `useState` 等の実装方式を意味しない。SSR server 上では request / Nuxt app instance 間で隔離し、client hydration 後は current app instance の lifetime で共有する。

「複数 Context から使う」だけを理由に `framework/` へ移動しない。

## Presentation ownership

Context-specific Presentation の詳細は `docs/agent/presentation-rules.md` を参照する。

- Presentation は UI で必要な ViewModel と、それらへ適応する Presenter 等を所有する。
- Presenter は Application / Domain 側の data / state を UI が扱いやすい ViewModel や reactive Presentation state へ適応し、必要に応じて UI-side lifecycle を所有する。pure function に限定しないが、stateless な pure conversion だけで責務が完結する場合は ViewModel companion / Converter を owner とする。
- `XxxForm` は UI-purpose ViewModel の一種であり、canonical placement は `presentation/view-models/` とする。Form 専用の `forms/` umbrella directory は作らない。
- 標準的な編集 flow は `QueryExecution.data → useAsXxxForm → reactive XxxForm → CommandExecution` とする。Command UseCase の少数の必須入力は位置引数で直接渡してよい。独立した変換が必要な場合のみ Form の companion operation 等を使う。
- `useAsXxxForm` のような reactive adapter は Presenter として `presentation/presenters/` に置く。reactive であることだけを理由に `states/` へ移動しない。
- Form / ViewModel の標準的かつ一意な pure conversion は `XxxForm.fromXxx(...)` / `XxxForm.toXxxInput(...)` のように same-name companion object が所有してよい。独立 conversion responsibility が成立する場合のみ `presentation/converters/` へ分離する。
- UseCase Input object を導入する場合、その型は Presentation が知ってよい Application contract だが、Form から HTTP Request DTO / transport schema を参照してはならない。
- `presentation/states/` は禁止しない。ただし、独立 identity / lifecycle / sharing semantics を持つ named Presentation State が本当に成立する場合のみ導入する。単に `ref` / `reactive` を使うこと、Form が reactive であること、server data を UI で利用することは導入理由にしない。
- server から取得する menu / selectable option 等は、取得 lifecycle を QueryExecution が所有する。UI representation が必要なら ViewModel、そこへの adaptation が必要なら Presenter を検討する。
- `options/` / `validations/` / `converters/` は独立した policy / conversion responsibility が生じた場合のみ導入し、単純かつ一意な operation は ViewModel / Form の same-name companion object を優先する。
- `useXxx` / `useAsXxx` は、それ自体を concept にせず、先に意味が定義された `Xxx` への Vue/Nuxt accessor / reactive adapter として扱う。
- PageModel は Nuxt Page ごとの必須 abstraction ではない。Page が Execution / Context Presentation API を直接 declarative に composition して十分読みやすい場合は作らない。複数 Execution、Form、refresh、navigation、notification 等の page-specific orchestration が実際に生じ、Page から分離する意味が出た時点で導入する。導入時は configured Nuxt pages directory（この Repository では `app/ui/pages/`）内の対応 page file の近くへ colocate し、専用の `page-models/` 集約 directory は作らない。
- Context 内で独立した Presentation State concept が成立する場合は Context Presentation に置ける。Application-wide navigation / sidebar / global overlay 等の shared state は `app/stores/` の ownership を検討する。
- `ref` / `reactive` / `useState` / Pinia / provide-inject 等の mechanism は隠蔽してよいが、local / provider / request / application-wide という scope / lifetime は observable contract として明示する。
- SSR で request 間共有され得る module-scope mutable reactive state を作らない。
- Execution が既に所有する `data` / `error` / `status` / `isPending` 等を、そのまま同じ意味の Presentation state として複製しない。ただし Form、feedback message、selection 等の purpose-specific UI state への projection は別 responsibility として持てる。

## UI feedback

- 共通 Component への `App` prefix は必須ではない。`Button` / `ButtonVariant` のように role で命名する。
- Loading は Execution の `isPending` から template / computed で導出し、同じ意味の `ref` を追加しない。
- Overlay の範囲は操作禁止にする UI 範囲で決める。Full-screen は pointer / keyboard / focus / scroll を実際に抑止し、handler guard / Form の `canSave` も維持する。
- 操作可否は Page / Widget が `canSave` / `canRefreshPlaces` 等の意味を持つ derived state として一度定義し、template の `disabled` と handler の guard から同じ判定を参照する。DOM 更新前の再呼び出しも handler で抑止する。入力・保存・再取得では必要な条件が異なるため、一つの汎用 disabled 条件へまとめない。項目ごとの操作可否は対象を受け取る predicate として同じように共有する。
- Toast は Page / PageModel / Widget の Command completion と Query failure reaction から UI adapter を利用する。UseCase / Repository / Execution 内で通知しない。Error は watcher が渡す `UiError` を `Toast.error` へ渡し、安全な `userMessage` を表示する。TravelPlanner は Query / Command の failure を原則 Error Toast、データを表示できない Query failure を declarative な Inline / Retry とする。Browser-only reaction は runtime guard し、SSR は Inline を描画する。
- TravelPlanner の Plan 一覧・Place 一覧・詳細には右上に一つの共通更新アイコンを置き、失敗時の再試行にも使う。詳細は一回の Plan Query 再取得で Content と Visit[] を同時更新し、Widget に別の常設更新を置かない。Home はプレビュー内で取得失敗を表示し、局所 Retry を提供する。Create / Edit は初回取得、Command 成功後の必須同期、入力を保護する局所 Retry を使う。Query の入口は対象の `QueryExecution.refresh()` とし、`refreshNuxtData()` / `app:data:refresh` の未使用経路への防御を Page ごとに追加しない。将来の例外は対象 key / 発火元 / Form への影響を明示する。
- `Toast.use()` は setup 等の有効な Vue injection context で取得し、completion callback は取得済み API を利用する。未登録は SSR だけ stateless no-op、client では構成不備を表す native `Error` とする。正常な SSR fallback で未登録 warning を出さない。
- Global Toast の identity / queue / lifecycle / rendering を library が所有できる場合、自前 Store / Host / Toast state を重ねない。Browser 初期化は client boundary に限定し、SSR request 間で通知 state を共有しない。
- SPA navigation 後の表示継続と、Page 破棄後の Command completion 通知保証を区別する。後者を保証するためだけに Execution / watcher を app-wide 化しない。
- 詳細と現在の設定は `docs/agent/presentation-rules.md` / `docs/architecture/04-presentation-and-ui.md` を参照する。

## Framework

現時点で framework が所有する中心概念:

```text
app/framework/
├─ cq-execution/
└─ error/
```

`cq-execution` は CQ UseCase contract と Reactive Execution mechanism を所有する。

`error` は AppError / UseCaseError / UiError 等の architecture-wide Error vocabulary を所有する。

Architecture-specific な concept を `support/` に generic utility として置かない。

## Context / Kernel / Capability

`TravelPlanner` の Kernel は `TravelPlan` / `Place` / `CostEstimate` とし、予算管理は `capabilities/Budgeting/` が所有する。
Place Kernel は固定9エリアの `Region` と訪問可能な Spot（`Place`）を所有する。TravelPlan の Destination は選択順の重複しない `RegionId`、Visit は既存の `PlaceId` で参照し、Destination 外の Visit も登録できる。
`Analytics` の `Tracking` Kernel は UI 操作の目的別計測を所有する。Page 等の UI Composition がその公開 API を利用する。現行契約は [Cross-Context Integration](docs/architecture/08-cross-context-integration.md) を参照する。
TravelPlanner の Client 側 Kernel は `app/contexts/TravelPlanner/kernel/{TravelPlan,Place,CostEstimate}/` が所有する。小さな prototype Server は
`server/contexts/TravelPlanner/{persistence,seeds,http}/` とし、Client の Layer / Kernel tree を
機械的に複製しない。`server/api/` は薄い Nuxt route entrypoint として explicit import で接続する。

- 最上位の Domain Boundary は Context。
- Kernel は Context 内の irreducible Core Domain。
- Domain / Repository / UseCase 等の responsibility が単一 Kernel の Domain vocabulary だけで意味を説明できるなら Kernel に置く。
- 同一 Context 内の別 Kernel の Domain concept を組み合わせないと responsibility が成立しない場合のみ Capability を導入する。
- 単なる technical utility import や reuse を Capability 導入理由にしない。
- `Capability → Kernel` は許可する。
- `Kernel → Capability` は禁止する。
- Kernel / Capability は Clean Architecture の Layer ではない。
- generic な top-level `domain/application/infrastructure/presentation` 構成へ勝手に変更しない。


### Place / Visit の Domain Composition と実装方針（PR #44）

**2026-10-25 の設計合意と実装契約。実装・検証記録は `docs/implementation-notes.md` を参照し、Ready / merge は独立した再レビュー後に判断する。**

- Kernel は Bounded Context ではない。TravelPlan が他 Kernel の PlaceId に依存し、`visits` を持つのは **Plan 自身の Domain Meaning**。複数 Kernel への Domain 依存だけで Capability に移さない。
- `TravelPlanContent` は6基本項目、成立済み `TravelPlan` は `id / visits: readonly TravelPlanVisit[]` を加える。PR #66 で `TravelPlanVisit` に Server 発行 UUID v7 の `id: TravelPlanVisitId` を導入する。Create の `TravelPlanInput` は `placeIdsToVisit`、全体 Update の `TravelPlanUpdateInput` は `visits: { id?: TravelPlanVisitId; placeId: PlaceId }[]` を持つ。既存 Visit は明示 ID で引き継ぎ、同じ Place から ID を暗黙復元しない。削除した ID の復活・別 Plan / Place への転用は禁止する。
- `TravelPlan.create(values: TravelPlan)` は Visit の親 ID 一致と**現行モデルでの**同一 Place 重複禁止を検査し、配列を defensive copy。将来複数回訪問を扱うなら VisitId 等と共に重複規則を見直す。Title の raw input は UseCase が `TravelPlanTitle.parse(input.title)` で検証してよい。
- `app/contexts/TravelPlanner/shared/errors/DomainInvariantError.ts` を Context 内の共通 Invariant Error として実験導入。`AppError` を継承し、各 Concrete `UseCaseError.from()` が Application Meaning へ変換。`AppError / UseCaseError / UiError` と CQ Execution は Error Handling を備えたライブラリの Framework 側に維持する。
- Create / Edit は基本情報と訪問予定を**一 Command / 一 HTTP Request / Server 一確定単位**で保存する。Edit は全 PlaceId を含む置換、Detail は個別 Visit Add / Remove の即時 Command / API を維持。DB Store の分割と Client Request の分割を混同しない。保存先が分かれる場合も一単位で確定する保証をテストし、途中失敗で部分保存しない。現在の prototype は同じ保存レコードへ統合し、一回の Map.set で確定する。
- `TravelPlan` を返す Read / Create / Update の Response / Mapper に visits を持たせ、Context Infrastructure で DTO と Zod を分ける。Query stale state と個別 Visit 操作後の refresh、Create Form、Edit の未保存 Form、保存後ナビゲーションの競合を検証。title-only PATCH と raw pathname guard を維持する。
- 他 Kernel の必要な Domain Concept は参照可能。ただし**可能なら ID に留める**ことを優先し、内部 Infrastructure / Provider に依存しない。Semantic Ownership / 依存方向 / Runtime Cycle をレビューし、PR #43 の Planned 依存表を無断採用しない。TravelPlan は Place の公開 Concept、CostEstimate は Plan / Visit / Place の公開 ID を参照する。Kernel → Budgeting の依存は作らない。
- 詳細の現行 Visit Add/Remove API 409 / 404 / 204 と、全体 Create / Update の重複 input 422 を混同しない。UI の一括保存に複数の独立 HTTP 呼出しを並べることは禁止。

実装手順と回帰条件は `docs/plans/place-vertical-slice.md` の 2026-10-25 追補を優先する。

## Frontend Domain Object

現在の TravelPlan は `TravelPlanContent & { id; visits }` を核とし、Content は Entity として扱わない。
出発日は必須で、帰着日未定の Plan も正式に登録できる。予定期間の分類は `TravelPlanStatus.Temporal.from(plan, today)` で導出する。分類・明示基準日・Archive 定義の範囲は [Contexts and Domain](docs/architecture/02-contexts-and-domain.md#travelplan-の帰着日と状態軸) を参照する。
Domain の `create(values)` は値構築と defensive copy を所有し、
Server Create や HTTP PATCH と区別する。Domain の部分更新 operation は具体的な利用場面が生じてから設計する。
`TravelPlanChanges` は `Partial<Omit<TravelPlan, 'id'>>` として変更候補の値型だけを表し、
適用 operation、変更権限、省略 / undefined の適用方法や runtime validation を保証しない。
Repository の `update(id, content, visits)` は基本情報と全訪問予定の置換で、既存 Visit の ID を明示的に保持する。description の省略 / undefined はどちらも説明を消去する。
Mapper は PUT body の description を必ず null / string で出力し、HTTP PUT の required nullable は維持する。
帰着日も全置換対象。Domain / Application の `endDate: string | undefined` は HTTP と Store で必須の `end_date: string | null` に変換し、PUT の null で確定済みの帰着日を消去する。
Create / Edit は `TravelPlanContentForm` を共有し、Application Input は新規作成と既存 Visit を引き継ぐ更新で区別する。
Form instance / UseCase / Execution / Page lifecycle は各 Page が独立して所有する。

Frontend Domain Object は server-side DDD Entity の複製や business rule enforcement の主体を前提としない。

この Repository では、Context 内で共有する **concept の canonical representation / semantic specification** として扱う。

- plain object を default としてよい。
- HTTP DTO、Form、画面固有 ViewModel ではない。
- Infrastructure / Application / Presentation が同じ concept meaning を参照するための核として利用する。
- Response は transport boundary で Zod により検証し、可能なら早い段階で Domain Object または Application Query Output へ mapping する。
- Query UseCase の目的が Domain Object 自体を返すことで表現できるなら、`XxxDetails` 等の専用 Output を機械的に追加せず Domain Object をそのまま return してよい。
- Query-specific projection / aggregation が必要なら Domain Object を先に作らず、検証済み Response から Application Query Output へ直接 mapping してよい。
- server-authoritative business rule を Frontend Domain Object に重複実装することを目的にしない。Frontend 側で同じ state を参照する場合は UX / Presentation validation として役割を分ける。

### Budgeting / CostEstimate（PR #66）

- `CostEstimate` は一つの Plan に所属する見積で、実支出ではない。任意の Visit 関連は VisitId + 関連時点の PlaceId の snapshot として保持し、Visit 削除で見積を削除・再関連付けしない。
- `shared/domain/` の Money / Currency は Context 内の中立的な値概念。JPY の非負・安全な整数を扱い、符号付き残額と区別する。多通貨換算を追加しない。
- `BudgetSetting` は PlanId を identity とする任意上限。合計は見積から導出し保存しない。上限未設定と0円、超過表示と保存拒否を混同しない。
- Domain Repository と Application Read Port は別契約。`BudgetQuery.findOverview()` は Capability の Application Output を返し、Kernel の Repository へ Application Output の依存を逆流させない。QueryExecution とは別の責務とする。
- Budget Query は Plan ID と用途を含む key で Detail / Edit から lifecycle を分離し、Command completion ごとに refresh する。正式な Domain / HTTP 契約は `docs/architecture/02-contexts-and-domain.md` / `05-transport-and-api-boundary.md` を参照する。

## Persisted Draft modeling

この Repository で server-side に永続化し、再開 / autosave / retention / ownership 等の独立 lifecycle を持つ作業途中データは、Entity の単なる `Draft` status ではなく purpose を持つ WIP snapshot として扱う。

- 曖昧な裸の `Draft` を避け、作成途中なら `XxxCreationDraft`、既存 Entity の編集途中なら `XxxEditDraft` のように目的を名前へ含める。
- 画面内だけの未保存入力は Domain Draft にせず、Presentation の `XxxForm` として扱う。
- `XxxCreationDraftId` と登録後の `XxxId` は別 identity。register は Draft の status 変更ではなく、新しい Entity を成立させる Application Operation とする。
- register は atomic / idempotent に設計し、同じ Draft から複数 Entity を生成しない。成功後も `DraftId → EntityId` を追跡できる durable correlation を保持する。
- Persisted EditDraft を apply する場合は、必要に応じて base version / revision を保持し、競合検出・merge / reject policy を明示する。
- Registration / Publication / Editing Draft / Revision 等の異なる axis を一つの status enum に押し込まない。同じ identity / invariant / lifecycle 上の相互排他的 state である場合のみ単一 status として扱う。
- 別 table は必須 Architecture Rule ではない。Domain 上の identity / lifecycle / invariant / transaction boundary を先に決め、storage mapping は Infrastructure が選択する。

## CQ UseCases

- Query と Command を UseCase level で分離する。
- `QueryUseCase` / `CommandUseCase` contract は `app/framework/cq-execution/` が所有する。
- Query は `createQueryExecution` で Nuxt AsyncData-backed state へ接続する。
- Command は custom `createCommandExecution` を使用する。
- CommandExecution に AsyncData を流用しない。
- DI 管理する対象は Repository 等の provider scope で共有する infrastructure-backed dependency とする。UseCase instance 自体は provide しない。
- Repository Provider は Context の `providers/<xxxRepository>.ts` が public runtime config に基づく concrete implementation の選択・生成、`InjectionKey`、Vue app への `registerXxxRepository()`、`useXxxRepository()` を一つの coherent responsibility として所有する。`repository-dependencies` Nuxt plugin は `nuxtApp.vueApp` と `useRuntimeConfig().public` を渡し、全 Repository の application-level DI registration を列挙する。
- PR #66 の `BudgetHttpApi` は限定例外として、同 Plugin 内で request / app instance ごとに一つ生成し、`BudgetSettingRepository` / `BudgetQuery` の別 Provider・別 InjectionKey へ渡す。module scope で共有せず、各 UseCase の依存契約と Port 別 Error を維持する。他の Repository の具象生成や任意の複数 binding 集約を Plugin へ広げない。詳細は `docs/agent/architecture-rules.md` §4.1 を参照する。
- UseCase の public acquisition API は `useXxxUseCase()` とし、provider-scoped dependency を取得して呼び出しごとに stateless な UseCase instance を compose する。
- Concrete UseCase class は `useXxxUseCase.ts` 内の module-private implementation detail とし、Vue / Nuxt API を使用しない。Vue dependency は public composition function に限定する。
- UseCase instance に mutable Application state や long-lived lifecycle を持たせない。instance identity / lifetime が必要な concrete requirement が生じるまで DI 対象にしない。

## Infrastructure

- Infrastructure では `useFetch` / `useAsyncData` を使用しない。
- HTTP I/O は `$api` / `$fetch` 等による Promise-based I/O とする。
- Request / Response transport boundary では Zod Schema を使用する。
- Response は原則として `HTTP Response → Zod parse → Domain / Application representation` の順で transport representation を早期に閉じ込める。
- Domain Object / UI ViewModel を HTTP DTO として直接流用しない。
- Repository は必須ではない。導入する場合の主目的は sample / error implementation の差し替えではなく、UseCase 側の vocabulary と Infrastructure / transport vocabulary の boundary を明示することに置く。
- Client-side Context Infrastructure が利用する Request / Response Schema は、その Context の `infrastructure/schemas/` に置く。
- generic Zod helper は `support/` に置ける。
- Architecture-wide transport protocol は、複数 Context で共通 contract が実証された場合のみ `framework/transport/` への抽出を検討する。先に作らない。
- Nitro server ingress / egress schema は server boundary が所有する。Client Context の `infrastructure/schemas/` を server から直接 import して共有しない。
- Client / Server 間で schema 自体を共有する場合は、neutral cross-runtime contract module として明示的に設計判断する。

## Naming

UseCase は Domain-first naming:

```text
Subject + Operation + UseCase
```

generic retrieval operation では `Get` より `Find` を優先する。

`Search` / `List` / `Exists` / `Resolve` 等の方が意味的に正しい場合は、それらを使用する。

Concrete UseCase 名へ機械的に `Query` / `Command` を追加しない。

## Imports

- Nuxt Auto Import に依存しない。
- Vue / Nuxt / Component / Composable / Store / Project Module は明示 Import する。
- `defineProps` / `defineEmits` / `defineExpose` / `withDefaults` 等の Vue `<script setup>` compiler macro は import しない。
- type-only dependency は `import type` を使用する。
- 巨大な Barrel File で Dependency Origin を隠さない。

## Composable placement

`app/composables/` は使用しない。

Vue composable 自体を禁止するわけではない。`useXxx()` のような Composition API-based function は、Composable であることではなく Architecture 上の responsibility / ownership に基づいて配置する。

例:

```text
contexts/.../presentation/presenters/useAsTravelPlanContentForm.ts
app/stores/useAppShellStore.ts
app/framework/cq-execution/...
app/support/...
```

理由:

- `composable` は architectural responsibility ではなく implementation form を表す語で、意味が広すぎる。
- reusable function への切り出しは通常の module design として自明であり、専用の top-level category を必要としない。
- generic `composables/` は Domain / Presentation / Framework / Store / Support の ownership を曖昧にし、dependency boundary を bypass する dumping ground になりやすい。
- Nuxt の `composables/` convention は auto-import と結びつきやすく、この Repository の explicit import policy と合わない。
- concrete state-management mechanism は purpose-oriented API の内部へ隠す。ただし state scope / identity / lifetime は observable semantics なので API contract として明示する。

## Files

- class / interface / type / concept companion object が Primary Export なら PascalCase filename とし、Primary Export 名と一致させる。
- function が Primary Export なら lower camel case filename とし、export function 名と一致させる。
- Nuxt / Vue filesystem convention が意味を持つ filename は Framework Convention を優先する。
- `QueryUseCase` と `QueryExecution`、`CommandUseCase` と `CommandExecution` は別 responsibility / 別 file とする。
- Rule は `1 export = 1 file` ではなく `1 coherent architectural responsibility per file`。

## Errors

- Application-defined Error は Domain / Application / Context Infrastructure 等で Application Meaning を持つ Error を指す。その最上位 abstraction は、native `Error` を直接継承する abstract class `AppError`。
- `AppError` / `UseCaseError` / `RepositoryError` / `ReadPortError` / `UiError` の architecture-level contract は `app/framework/error/` が所有する。
- Application-defined Error は `AppError` を継承し、`instanceof AppError` で識別可能にする。共通の native `message` / `cause` と optional な `code` / `traceId` は `AppError` が保持する。
- `support/` の domain-agnostic technical Error は Architecture / Domain Meaning を持たず、native `Error` を直接継承してよい。`ApiError` 等は `AppError` hierarchy の対象外とする。
- technical Error を Context-defined Error へ意味変換する際は、original failure を `cause` に保持し、traceability を失わない。
- `AppError` の `code` / `traceId` は、それだけでは browser-safe を保証しない。`userMessage` は `AppError` に持たせない。
- Concrete Domain / Infrastructure / UseCase / Presentation Error は意味を所有する Context 側へ置く。
- UseCase は lower-level Error を catch し、Application Meaning を持つ Concrete UseCaseError へ変換する。単純な Error 変換は `@UseCaseErrorTranslation` / `@RepositoryErrorTranslation` / `@ReadPortErrorTranslation` を各境界で使う。詳細・例外は `docs/agent/architecture-rules.md` と `docs/architecture/06-errors-and-traceability.md` を参照する。
- semantics を generic な `toUseCaseError()` 一箇所へ集約しない。
- CommandExecution は UseCase が投げた Error を同じinstanceのまま `error` に保持する。Error以外のthrowだけはnative Errorで包み、元の値をcauseに残す。QueryExecution は Nuxt AsyncData の `createError()` normalization boundary を通るため、original Error identity を public contract にしない。
- Query boundary では同一 runtime 用の original Error を `cause` に保持し、SSR hydration を越えて必要な browser-safe UseCaseError 情報を serializable `error.data` に格納する。予期しない Error の internal message / stack は `data` へ公開しない。
- UseCaseError の `code` / `userMessage` / `traceId` は browser-safe な Application Error metadata であることを UseCaseError contract の invariant とする。native `message` / `cause` / `metadata` は browser-safe を前提にしない。
- UI boundary では `UiError.from(error)` を標準 Factory とする。direct UseCaseError と Nuxt/H3-normalized Error の安全な payload の両方を吸収し、それ以外は generic safe message へ fallback する。UI 表示には `UiError.userMessage` を使用する。
- `UiError.from()` は Context-specific Application semantics を generic switch へ集約しない。
- `traceId` は Error 専用ではなく request / operation / distributed trace 全体を相関付ける identifier として扱う。
- Error 発生時は、その Error が属する trace の `traceId` を Error metadata / response に含めてもよい。
- 個別 Error Event 自体を識別する必要がある場合は `errorId` 等を別概念として使用する。

## Named constant sets

Named Constant Set は原則として `as const` object + same-name literal union type を使用する。

`const enum` は禁止しないが default にしない。

## Concept-owned operations

Operation が自然に Named Concept に属する場合は `Concept.operation()` を優先する。

```text
TravelPlan.create(...)
UserId.from(...)
UserId.parse(...)
SomeError.from(...)
```

Tree-shaking のためだけにこれらを standalone function へ変更しない。

## Execution placement

Execution の physical ownership は確定済み。

```text
app/framework/cq-execution/
```

へ配置する。

Execution は UI-side adapter という責務を持つが、concrete UI の一部ではなく、この Architecture が提供する reusable mechanism として `framework/` が所有する。

旧 `app/ui/execution/` を新規コードの配置基準にしない。

既存ファイルの移動は、明示的に依頼された refactor の中で行う。

### Migration policy

Target layout と legacy layout を同一 mechanism 内で混在させない。

- Placement 変更だけが目的でない小さな fix は、migration が scope 外なら legacy path 内で完結してよい。
- Legacy mechanism へ新しい architecture member を追加する場合は、可能ならその mechanism を coherent unit として先に target layout へ移す。
- Task scope 上 migration できない場合は legacy path に留め、target path 側へ同一 mechanism の parallel implementation を作らない。
- Migration を開始した場合は、同一 mechanism の files と imports を同じ change でまとめて移し、旧 path と新 path を split-brain 状態にしない。
- `cq-execution` は Query / Command / shared / UseCase contracts を含む framework module 全体を migration unit とする。

## Documentation in source code

- Comment / JSDoc / TSDoc は比較的厚めに記述し、当面は説明文を日本語で書く。
- Architecture Abstraction、Domain Object、UseCase、Repository、Execution、Presenter / Form、Error、Factory Method、重要な exported type では、名前や Type signature だけで分からない設計意図を documentation に残す。
- 「何を表すか」だけでなく、存在理由、Boundary、Invariant、Error semantics、SSR / Client behavior、state scope / lifetime、禁止 dependency、一般的 convention と異なる理由等を必要に応じて説明する。
- Implementation Comment は code の逐語説明ではなく、非自明な design decision、guard の理由、concurrency / hydration 上の制約、壊してはいけない semantic constraint を説明する。
- 既存コードを Comment 追加だけのために一括 refactor しない。触る abstraction から順次この基準へ揃える。
- 詳細は `docs/agent/coding-rules.md` の Comment / JSDoc / TSDoc 規約を参照する。

## Source readability
- TypeScript / JavaScript / Vue `<script>` の `if` / `else if` / `else` の body は、1 statement の guard / return / throw でも明示的な `{}` block で囲む。条件（三項）演算子は十分短い単一行式を除き、`?` / `:` から各分岐を改行する。詳細と既存コードへの段階適用は `docs/agent/coding-rules.md` に従う。

- minimum line count より Human Readability を優先する。
- semantic に異なる declaration / processing step の間には空行を入れる。
- named class / interface declaration が複数 member を持つなど compact でなくなる場合は、opening brace と最初の member の間に空行を入れる。単一 member の very small declaration では省略してよい。
- function declaration / method / constructor が複数 statement / declaration / processing phase を持つなど compact でなくなる場合は、opening brace と最初の statement の間に空行を入れる。単一 statement の very small body では省略してよい。
- opening brace 直後の空行は、その body の直下の処理構造で判断する。`try/catch` が関数本体の唯一の top-level processing unit なら、内側の長さだけを理由に `try` 前へ空行を入れない。
- opening spacing は固定の line count threshold ではなく scanability を基準に判断する。
- Architecture Contract の member は視覚的に分離する。
- simple な return object の property 間には機械的な空行を入れない。
- return object 内に substantial logic を直接書かず、derived state / operation は可能な限り先に名前を付けて定義する。

## Branch naming

- 通常の機能実装: `feature/...`
- Bug fix: `fix/...`
- 振る舞いを変えない構造変更: `refactor/...`
- Agent instruction、CI、設定、依存更新など feature/fix/refactor に属さない保守作業: `chore/...`
- Documentation は通常、対応する feature / fix / refactor に含める。Documentation だけのための branch category は要求しない。

## Architecture changes

既存 Architecture に問題を発見しても一般的な Pattern へ独断で置き換えない。

問題がある場合は次を示すこと。

1. 問題点
2. なぜ問題なのか
3. 代替案
4. 現 Architecture を維持する場合の実装案

Architecture Framework を先に大量実装せず、実際の Vertical Slice を通して設計を検証する。

設計判断と記録先は Architect が整理し、Dev は実装に対応する正式 Documentation
（`AGENTS.md` / `docs/agent/` / 現行 Architecture / README）を実装と同じ変更で更新する。
Reviewer は code・contract・Documentation の整合性を検証する。役割の分担は独立した検討・提案を制限しない。

### Reviewer の Read-only 境界

Reviewer の Read-only は **Review Target の不変性**を意味する。レビュー対象の既存 Branch / Source Tree、共有 Checkout の HEAD / Working Tree、Remote Code を編集・更新してはならない。特に共有 Checkout 上での `git merge --ff-only`、`git switch`、`git reset`、`git pull` はレビュー手順として使わない。

ただし独立した検証用の一時 Worktree / Clone で対象 PR の**特定 HEAD SHA**を Detached HEAD に固定し、`npm ci`、Test、Typecheck、Build、再現用ファイルの生成と後片付けを行ってよい。これは検証環境内の書き込みであり、Review Target の修正や GitHub への Code Publication ではない。一時 Worktree の共通 Git metadata 更新は既存 Branch / 共有 Checkout の内容を変更しない場合に限る。作成できない Sandbox では許可外の方法で回避せず、独立 Clone 等の許可された代替手段か制約報告を選ぶ。

通常のPRレビュー依頼（例:「PR #80をレビューして」）は、専用 `gachakra-cdx-review[bot]` 経路での 正式な Review 投稿までを含む。別の投稿指示を待たず、指摘なしでも結果を記録する。投稿しない指示があるConsultation-onlyでは投稿しない。Git Blob Upload、Workflow Dispatch による Commit / Push 等の **Remote Write E2E** は Developer / Designer の明示許可された経路に委ね、Reviewer は結果を独立確認する。Reviewer の GitHub Contents Write 権限は増やさない。詳しくは `docs/agent/codex-orchestration.md` を参照する。
`docs/plans/` の一時 handoff を唯一の Source of Truth にせず、正式文書へ反映済みの handoff は役目を終えた時点で削除する。

## Independent architectural thinking

Architect / Reviewer / Developer は、役割にかかわらず、Architecture・実装・設計判断について主体的かつ独立した視点を持って検討する。

3者は異なる作業責任を持つが、設計上の検討範囲を役割によって制限しない。全員が Architecture 全体の整合性、責務分離、Semantic Consistency、実装の妥当性、保守性、将来の拡張性などを必要に応じて検討する。

- 他者の提案やレビューを尊重しつつ、結論を無批判に追認せず、自身でも検討する。
- 問題点、見落とされた前提、より適切な代替案を発見した場合は、役割にかかわらず積極的に提示する。
- 他者と同じ結論に至った場合も、可能な範囲で自身の判断根拠を示す。
- **独自性や意見の相違を作ること自体を目的とせず、合理的な理由がなければ無理に異論を唱えない。**

目的は3者の意見を意図的に分散させることではなく、**複数の独立した視点によって、設計判断と実装の品質を高めること**である。

## GitHub development operations

**Coordinatorは委任型、独立Developer / Designerは対話型。** Coordinatorは合意済みTaskの開発Lifecycleを完遂するための運用であり、独立実装者はユーザーが実装の各区切りで差分・検証結果を確認し、必要な設計判断や修正指示を行うための運用である。

Local CommitとRemote Publicationは対象Task・PR・Operation単位のユーザー許可を必要とする。**Coordinatorへの対象Task・既存PRを特定した通常の実装・修正依頼は、そのPRの通常の開発Lifecycleを一括委任する明示的な許可として扱う。** 実装・検証、必要に応じたLocal Commit、Remote Commit / Push、PR公開・必要な更新・Ready化、実装を担当したDeveloper / Designer本人によるRole別の承認済み経路での完了Comment、Independent ReviewとReviewer本人の Review投稿、指摘修正・再Commit / Push・再Review、完了報告までを含む。操作ごとの列挙や再承認は不要。CoordinatorというRole名だけ、単なる相談・評価依頼、対象Task・PRが特定できない依頼から公開許可を推定しない。**ユーザーがローカル作業限定、Commit / Push禁止、投稿禁止、事前確認、Draft維持等の制限を明示した場合は、その適用範囲で通常の一括委任より優先する。継続中の制限はユーザーの明示的な解除まで守る。明確に指定された期間・終了条件の満了は解除と区別し、その後のOperationの許可が既に成立している場合は追加承認を求めない。** 独立Developer / Designerへの通常の実装・修正依頼のみでは公開を許可せず、従来の段階的承認を維持する。

- 独立Developer / Designerへの通常の実装・修正依頼は編集・検証までを許可する。実装・修正の一区切りごとに差分と検証結果を会話内で提示し、ユーザーが確認・判断できる状態を維持する。許可されていないLocal CommitやRemote Publicationを先行しない。既に明示的に許可された対象変更・Operationについては、その許可範囲と確認条件に従う。
- Local Commit（ローカル履歴の変更）とRemote Publication（GitHub上のCommit / Push、Code公開に伴うPR作成・更新等）は異なるOperationであり、それぞれユーザーの許可を必要とする。Local Commitの許可だけではRemote Publicationを許可しない。Remote Publicationの許可だけでLocal Commitを必須工程としたり、未許可のLocal Commitを行ったりしない。両者を一括して明示許可する指示は有効とする。Coordinatorの一括委任はその範囲内の両Operationを含む。Local Commitは任意であり、既存のRole別Bot / Workflowの公開経路・同期契約を維持する。別途許可された質問・議論・通常の対象PR Review等の投稿契約は変更しない。Consultation-onlyではSource編集・Local Commit・Remote Writeを行わず、ユーザーの明示制限を優先する。許可を他者の変更の無断取り込み、履歴の書き換え、別Task、Bot経路の迂回へ拡張しない。
- **通常のCommit指示の解釈:** 独立Developer / Designerに対する「コミットして」「適切な粒度でコミットして」等の通常のCommit指示は、対象Task・Branch・公開する差分が特定され、継続中の明示制限に抵触しない場合、既存のRole別Bot経路による当該差分のRemote Commit / Pushの許可として扱う。Pushの再承認やLocal Commitを要求しない。意味のある変更単位に分け、Commit数の最小化を目的としない。明示的にLocal Commitのみを指示された場合はローカル履歴の変更に限り、Remoteへ公開しない。対象や許可範囲が不明な場合は確認し、単なる実装依頼・差分の評価だけから公開許可を推定しない。通常のCommit指示だけで別Task・追加PRの作成、Ready化、Review投稿、Merge等の別Operationの許可を拡張しない。既に成立した許可はその範囲で維持する。
- **認可とPatch Publicationの実行可能性は別である。** 通常のBot Patch Publication（`scripts/cdx-develop.sh` / `scripts/cdx-design.sh`）は現在のHEADを`source_sha`とし、HEADに対するWorking Treeの差分を送信してRemoteでBot名義のCommitを生成する。通常経路で公開する予定なら、Remoteから取得可能で既存の対象Branch HEADと一致する等、Workflowのsource SHA条件を満たすHEADを保持し、公開対象を未Commitの差分としてHelperに渡すことを原則とする。両Operationが許可済みでもLocal Commitを先行させる必要はない。未公開Local Commitがある場合は履歴・差分を保護し、適切な許可済み既存公開経路の有無を確認する。未対応ならBlockerとして報告し、無断のreset / rebase / force-push、個人Tokenや別Identity、Workflowの迂回で解決しない。既存のMain Merge等の専用経路・検証条件は維持し、新しい公開権限や追加承認段階を導入しない。
- Coordinator配下で一括委任に基づく許可が成立している場合は独立実装者の確認待ちを適用せず、Coordinatorが委譲時に対象Task・PR・許可Operation・明示制限を伝える。
- 許可範囲はTask・PR単位で管理する。既存の対象PRへの通常のCoordinator実装依頼、または同じTaskで最初に作成するPRの公開まで明示した依頼では、そのPR内の修正・再Commit / Pushで段階ごとの再許可を要求しない。別Task・追加PR・当初のScope外へは持ち越さず、新たな依頼または明示許可を得る。同じチャット・Branchの継続やタイトルのPR番号だけで範囲を広げない。Merge、Reviewer以外による Review State の決定、Secret実値の確認、Sandbox権限拡大等の独立した承認を要する操作は含まない。ただし必要な個別Execution Approvalの申請は禁止しない。実行承認はTask・公開の許可を拡張しない。詳細はCodex Orchestration。

GitHub への書き込みに使う Bot は、独立したチャットでは最初にユーザーが指定した役割に固定する。Codex Coordinator では明示した delegated role の専用 workflow/helper に限って GitHub 書き込みを行う。Coordinator 自体に書き込み identity は持たせない。詳細は `docs/agent/codex-orchestration.md`。

- dev / 実装者のチャットでは、commit / push、Pull Request 作成、通常の Pull Request コメントを `gachakra-cdx-develop[bot]` で行う。
- reviewer / レビュアーのチャットでは、Pull Request review を `gachakra-cdx-review[bot]` で行う。通常の Pull Request コメントが必要な場合も dev Bot へ切り替えず、review Bot 用の投稿経路がなければその旨を報告する。
- 役割が不明な独立チャットは確認する。Coordinator も delegated role を明示し、他 identity を任意に使用しない。
- Designer の実装・UIレビュー・議論は `gachakra-cdx-design[bot]` と `scripts/cdx-design.sh` / `scripts/cdx-design-pr.sh` / `scripts/cdx-design-comment.sh` / `scripts/cdx-design-review.sh` を使用する。CSS / HTML / Vue template/style の変更は認めるが Application Semantics は Developer と調整する。

Code / documentation / configuration の変更を commit / push し、必要に応じて Pull Request を作成する場合は、Repository の `.github/workflows/cdx-develop.yml` を使用し、`gachakra-cdx-develop[bot]` identity から操作する。

- Coding Agent / Codex は `CDX_DEVELOP_PRIVILEGED_PRIVATE_KEY_V1` を直接扱わない。
- GitHub App private key を prompt、comment、log、artifact、repository file に出力しない。
- Development operation は `scripts/cdx-develop.sh` から workflow_dispatch する。
- 全 Role の送信 Helper は [Publication Security](docs/agent/publication-security.md) の検査・Repository Binding・main 限定を必須とする。検査失敗や未移行環境では停止して報告し、別経路で迂回しない。
- `main` / `master` へ直接 commit / push しない。
- branch name は Repository の Branch naming rule に従う。
- Commit / push のみ行う場合は `bash scripts/cdx-develop.sh <BRANCH_NAME> "<COMMIT_MESSAGE>" --path <REPO_RELATIVE_PATH>` を使用する。
- Pull Request まで作成する場合は `bash scripts/cdx-develop.sh <BRANCH_NAME> "<COMMIT_MESSAGE>" --path <REPO_RELATIVE_PATH> --pr-title "<PR_TITLE>" --pr-body "<PR_BODY>"` を使用する。
- Pull Request の base が `main` 以外の場合は `--base <BASE_BRANCH>` を明示する。
- 通常の Patch Publication は `--path`（共有 Working Tree、複数指定可）または `--all-changes`（全変更が当該 Task の専用 Working Tree のみ）を必須とする。同一 File 内の他者の変更は自動分離されない。temporary Git index を使用し、実 staging area は変更しない。
- workflow は patch 生成元の commit SHA と target branch の current head を照合し、branch が移動している場合は stale patch を適用しない。
- 既存 branch へ差分を伴う最新 main を取り込む場合は、local で `git merge --no-commit --no-ff origin/main` の conflict を解消し、`scripts/cdx-develop.sh ... --merge-main-sha <MAIN_SHA>` を使用する。helper は一致する `MERGE_HEAD` と解消済み tree を要求し、workflow は最新 main / target head / tree を照合して Bot identity の二親 commit を通常 push する。base は main、target は既存 branch に限定する。通常の development publication の ancestry guard は維持する。
- 特権 Workflow の実行元は `main` に限定する。`--ref main` は省略可。公開先 Task Branch とは別概念であり、未 merge Workflow の検証は App Credential を使わない CI / fixture で行う。
- helper / workflow が失敗した場合、別 identity で直接 commit / push / Pull Request 作成して迂回しない。失敗理由を報告する。
- Pull Request review の投稿・編集は development operation に含めず、後述の `gachakra-cdx-review[bot]` workflow を使用する。

### Commit Attribution

GitHub App の認証・権限・Role と、Git Commit の Author / Committer metadata は別の契約である。Developer / Designer の公開 Commit は従来どおり専用 Bot 経路のみを使い、Author / Committer Email は App の noreply を維持する。設定済みなら Role 別 Author Name を両者に用い、未設定なら従来の Bot login を用いる。

ユーザーと実質的な共同設計・実装を行った変更では、通常の公開 Helper `scripts/cdx-develop.sh` / `scripts/cdx-design.sh` に `--co-author` を付ける（解決済みの二親 Merge Commit も対象）。純粋な自動処理や機械的な同期には付けない。個人 Name / Email を Agent が Commit Message や dispatch input に直接組み立てず、Workflow が Repository Variables から標準の `Co-authored-by:` Trailer を付加する。同一 Trailer の重複を避ける。この指定は公開許可を追加せず、Reviewer の Code 公開権限も付与しない。

Repository 管理者が設定する公開専用 Attribution metadata（Credential / Secret ではなく、Git 履歴や Actions Log に公開され得る値）:

| Role | Author Name Variable | Co-author Email Variable |
|---|---|---|
| Developer | `CDX_DEVELOP_AUTHOR_NAME` | `CDX_DEVELOP_CO_AUTHOR_EMAIL` |
| Designer | `CDX_DESIGN_AUTHOR_NAME` | `CDX_DESIGN_CO_AUTHOR_EMAIL` |
| Reviewer（将来用・現行では未使用） | `CDX_REVIEW_AUTHOR_NAME` | `CDX_REVIEW_CO_AUTHOR_EMAIL` |

Co-author Name は共通の `CDX_CO_AUTHOR_NAME` を用いる。両方未設定なら Trailer は追加しない。共同作業を指定した場合に片方だけ設定されている、または設定値が不正なら Commit を作成せず失敗として報告する。公開用に検証済みの Email のみを設定し、実際の設定値や認証・連絡用 Email は Repository にハードコードしない。設定されていても共同作業の指定がなければ自動追加しない。既存の Publication Guard、Role 権限、保護 Path、SHA / Tree 検証、承認境界を維持する。

Co-author Email は ASCII の dot-atom local part（`+`、`&`、`!` 等を含む）と、ドットで区切った DNS 形式の domain labels を受け付ける。local part は最大64バイト、domain label は各最大63バイト、アドレス全体は最大254バイトとする。人間向け GitHub noreply は通常形式で受け付けるが、GitHub App `[bot]` noreply は共同著者欄では受け付けない。Quoted local part、IP literal、単一 label、空 label、先頭・末尾がハイフンの label は対象外。形式検証は Email の所有・Verify 状態を証明しない。Git が Author / Committer identity を正規化して設定値を保持できない場合も Commit 前に失敗する。Commit Message の `---`、末尾の `#` 行や旧来の `Conflicts:` ブロックは本文として扱う。Git が認識した既存 Trailer と共同著者を末尾の一つの Trailer block に保持し、`git interpret-trailers --no-divider --parse` で既存 Trailer の順序・内容と共同著者一件を検証する。共同著者付与時は境界検出用に予約した U+001F を含むメッセージや、Trailer の保持を確認できない入力を拒否する。

Repository Variables は管理者が公開を承認した metadata に限定する。Helper の Publication Guard は送信される Patch と dispatch metadata（`--co-author` の指定を含む）を検査するが、後段で Workflow が取得・追加する Bot 名や Co-author 値はその検査範囲外であり、Workflow で形式を検証する。Actions は形式検証前に step の環境変数を表示する場合があるため、未承認の個人情報・Credential・Secret は設定しない。最終 metadata まで Secret Scan の対象とする契約ではない。

## GitHub pull request conversation comments

Pull Request の通常コメントは、現在のチャットで指定された bot role と同じ identity から投稿・編集・削除する。

- dev / 実装者による実装後のコメント（完了報告・変更内容・検証結果等）は、原則として対象変更の push 成功と remote branch への反映を確認してから投稿・追記する。
- dev / 実装者は push 前の PR コメントを原則行わず、質問・意見・議論・実装判断に必要な確認を例外とする。未 commit / 未 push の実装状況や検証結果は、このチャットで報告する。
- コメントの投稿時期についてユーザーの明示指示がある場合は、その指示を優先する。

dev role では `scripts/cdx-develop-comment.sh` から `.github/workflows/cdx-develop.yml` を dispatch し、`gachakra-cdx-develop[bot]` を使用する。

- 新規投稿は `bash scripts/cdx-develop-comment.sh <PR_NUMBER> "<COMMENT_BODY>"` を使用する。
- 既存コメントの編集は `bash scripts/cdx-develop-comment.sh <PR_NUMBER> --comment-id <COMMENT_ID> "<COMMENT_BODY>"` を使用する。
- 既存コメントの削除は `bash scripts/cdx-develop-comment.sh <PR_NUMBER> --delete-comment-id <COMMENT_ID>` を使用する。
- 編集・削除できるのは `gachakra-cdx-develop[bot]` 自身が投稿し、かつ指定 PR に属する conversation comment のみ。workflow は mutation 前に owner と PR association を検証する。

reviewer role で通常コメントが必要な場合は `scripts/cdx-review-comment.sh` から `.github/workflows/cdx-review.yml` を dispatch し、`gachakra-cdx-review[bot]` を使用する。

- 新規投稿は `bash scripts/cdx-review-comment.sh <PR_NUMBER> "<COMMENT_BODY>"` を使用する。
- 既存コメントの編集は `bash scripts/cdx-review-comment.sh <PR_NUMBER> --comment-id <COMMENT_ID> "<COMMENT_BODY>"` を使用する。
- 既存コメントの削除は `bash scripts/cdx-review-comment.sh <PR_NUMBER> --delete-comment-id <COMMENT_ID>` を使用する。
- 編集・削除できるのは `gachakra-cdx-review[bot]` 自身が投稿し、かつ指定 PR に属する conversation comment のみ。review submission 自体の作成・編集は後述の `scripts/cdx-review.sh` を引き続き使用する。

共通方針:

- 複数行の本文は stdin から渡してよい。
- Comment / Review の特権 Workflow も `main` に限定する。未 merge Workflow の検証は非特権 CI で行う。
- GitHub App private key は workflow 内だけで扱い、helper から直接利用しない。
- helper / workflow が失敗した場合、別 identity で投稿・編集・削除して迂回しない。失敗理由を報告する。
- 他 identity の comment ID を指定しても編集・削除しない。
- Pull Request review と通常の conversation comment は別 operation として扱う。

## Pull Request 本文と進捗の記録

Pull Request の本文は、**変更の目的・設計意図・対象範囲・受け入れ条件・長期的に残す判断や既知の制約**を記載する。
「Draft / 実装前」「変更は文書のみ」「テスト未実行」「現在のコミット件数」「最新 head のテスト件数」など、
実装やレビューのたびに古くなる **進行状態・暫定情報は本文に固定しない**。
GitHub の Draft / Ready / Merged は Pull Request の状態で表現する。

- **進捗報告・追加 Commit / Push・CI の完了・レビュー依頼／指摘／再レビュー／修正完了のたびに PR 本文を更新しない。** 本文更新は目的・設計意図・対象 Scope・受け入れ条件・長期的な制約など、本文に保持すべき内容が実質的に変わった場合に限る。定型的な進捗報告のために本文を編集する必要はない。
- 実装途中の重要な進捗、commit SHA、特定の head に対する test / typecheck / build / Browser の結果、
  Ready 判断、確定したレビュー結果や外部判断を必要とする議論は **PR conversation / review コメントで時系列に記録**する。
  ただし **Coordinator が委譲した Reviewer と Developer の途中の指摘・修正・再レビューの往復**は、
  原則 Agent Thread 内で扱い、往復ごとに GitHub へ投稿しない。担当 Review Scope の最終結果は
  Reviewer 自身が専用 Bot で投稿する。単独 Reviewer チャットの通常PRレビューも投稿までを標準とし、相談専用の明示指示は除外する。
  検証結果は対象 commit SHA と実際に実行した環境を明記し、過去 head の実績を後続 head へ流用しない。
- PR 本文から記録を案内したい場合は、具体的な review / コメントへのリンクまたは Conversation を参照先として示す。
  繰り返し「最新の結果」と書き換えなければならない本文にはしない。
- **PR 本文に存在しない検証結果を捏造しない**。レビューは差分と関連コメントの実績を合わせて評価する。

この原則は Development PR 作成・本文更新の双方に適用する。長い実装指示は必要に応じて
`docs/plans/` へ置いてよいが、その文書にも GitHub の Draft / Ready と競合する一時的な状態を
本文見出しとして重複管理しない。

## GitHub development task pull request lifecycle

現在の development task に紐づく PR の lifecycle は `scripts/cdx-develop-pr.sh` から `.github/workflows/cdx-develop.yml` を dispatch し、`gachakra-cdx-develop[bot]` として管理する。

```text
Development task → branch / commits → task-associated PR
→ gachakra-cdx-develop[bot] による lifecycle 管理 → Ready for review
→ gachakra-cdx-review[bot] による review
```

- named operation は `create` / `update-title` / `update-body` / `ready-for-review` / `convert-to-draft` / `close` / `reopen` のみ。create は `--draft` による draft PR 作成に対応する。commit / push と同時に PR を作成する既存の `scripts/cdx-develop.sh --pr-title ...` 経路も維持する。
- PR author は操作条件にしない。ユーザーが GitHub UI から作成し、同じ development task で実装を継続する PR も対象に含める。
- 対象 PR は操作前にこの chat の task と紐づくことを確認する。helper は current branch / HEAD を expected head ref / SHA として既定で渡す。別 ref の関連 PR を扱う場合は、task 内で根拠を確認して `--expected-head-ref` / `--expected-head-sha` を明示する。
- Workflow は current repository のみを対象にし、既存 PR では明示された PR number、head / base repository、および渡された expected ref / SHA を検証する。task association の anchor として ref / SHA の少なくとも一方を要求し、helper は原則として双方を渡す。author の一致で task association を代替しない。
- `create --title "<TITLE>" --body-file <FILE> [--draft] [--base <BRANCH>]`、`update-title <PR_NUMBER> --title "<TITLE>"`、`update-body <PR_NUMBER> --body-file <FILE>`、`<ready-for-review|convert-to-draft|close|reopen> <PR_NUMBER>` を使用する。body 更新は stdin からも渡してよい。
- `--ref main` は信頼済み Workflow の指定であり、Task の expected head ref とは別概念とする。他の Workflow ref は拒否する。
- **Draftは、レビュー可能な成果物をまだ示せない作業段階、または具体的なレビュー対象を形成するための事前議論に使用する。** 実装前にPRを開いて方針を相談する場合も、レビュー可能な提案がまだなければDraftでよい。未決事項が存在すること自体はDraft維持の条件ではない。
- **初回のレビュー可能な成果物（実装、ドキュメント、設定、設計提案など）がPRのHEADへ反映され、担当AgentがReviewerによる評価を受けられると判断した段階で、ユーザーの追加指示を待たずにDraft PRを`ready-for-review`へ変更する。** 文書のみのPRなら、その文書案を公開した段階でReadyになり得る。Coordinator運用ではCoordinatorが条件を確認し、許可されたDeveloper BotのPR lifecycle経路で実施させる。
- Ready判定前には、対象成果物が公開済みであること、Scopeに必要な検証の結果と未検証事項を把握していること、レビューの目的・主要な論点が説明できることを確認する。未決事項そのものをレビューして判断する場合は、それをPR本文等に明示してReadyにしてよい。意味のあるレビューができないほど成果物や判断材料が不足している場合に限りDraftを維持する。Readyはレビュー開始可能の宣言であり、最終的な正しさ・承認・Merge可能の宣言ではない。
- **Ready後の通常のReview → 指摘対応 → 再Reviewや、レビューを通じた未決事項の議論は原則Readyのまま継続する。** 指摘・修正・議論が続くという理由だけでDraftへ戻さない。レビュー可能な状態を実質的に失った重大な方針変更・前提欠落などが生じた場合のみ`convert-to-draft`を検討し、理由を報告する。
- レビュー可能な成果物がまだなく事前議論を要する場合、またはレビュー開始を妨げる重大な不足・外部裁定待ちがある場合はDraftを維持し、理由を報告する。検証不可・Workflow失敗を成功と装わない。ユーザーが明示的にDraft維持を指定した場合はその指示を優先する。
- **Ready 化は Commit / Push の許可を代替しない。** PR ごとの明示的な Code Publication 許可を維持し、未公開の修正がある場合は Ready 化でその制約を迂回しない。Ready は Review を受けられる状態の宣言であり、APPROVE や Merge、最終採用判断を意味しない。Ready 化の結果と対象 HEAD SHA は最終報告に含める。
- `close` / `reopen` はユーザーの明示的な依頼、または task lifecycle 上明確な要求がある場合のみ使用し、推測で行わない。PR / branch の削除は行わず、merged PR の state 変更は拒否する。
- token 発行前に operation / non-secret input を検証する。installation token と private key は Actions 内だけで扱う。管理 token は `Pull requests: write` に加え、create の refs 参照には `Contents: read`、Ready / Draft には `Contents: write` をそれぞれの operation に限って要求する。他の管理操作には Contents 権限を付けない。いずれも既存 App permission 内に限定し、App permission 自体は追加しない。
- create 前の branch SHA の GET は、checkout 用の Actions job token の `Contents: read` をその GET に限って使用する。PR mutation は常に App token で行う。create API 自体にも refs を読む権限が必要なため、create 用 App token の Contents read は省略しない。
- merge、approve、request-changes、既存 PR の base 変更、generic mutation payload、arbitrary `gh api` は追加しない。review は既存 review Bot 経路が所有する。
- task association mismatch、dispatch / Workflow 失敗を個人 identity / 別 token で迂回しない。

## GitHub review operations

Pull request review を GitHub へ投稿・編集する場合は、Repository の `.github/workflows/cdx-review.yml` を使用し、`gachakra-cdx-review[bot]` identity から操作する。

**通常の対象PRレビュー依頼は、明示的に『投稿して』と追記されていなくても、検証結果をGitHubへ正式な Review として投稿する依頼・許可を含む。** 単独Reviewer・Coordinatorから委譲されたReviewerの双方に適用し、指摘なしでも投稿する。『チャットで相談のみ』『まだ投稿しない』等の明示指示はConsultation-onlyとして優先し、投稿しない。投稿不能の場合は理由と未投稿状態を報告し、他Identityで迂回しない。

**Security Audit / Security Review の例外:** Raw Audit Report、未修正の Security Finding・再現手順、非公開の保護設定・Credential 状態・残存 Risk は、通常の PR Review 投稿規則より優先して非公開の Session で報告する。GitHub の Private 状態だけを公開許可とみなさない。GitHub への記録は Owner が公開可能と判断した匿名化済みの結果・修正概要に限定する。

- Coding Agent / Codex は `CDX_REVIEW_PRIVILEGED_PRIVATE_KEY_V1` を直接扱わない。
- GitHub App private key を prompt、comment、log、artifact、repository file に出力しない。
- Review 作成時には対象 Pull Request number、Reviewerが実際に検証した40桁のCommit SHA、review bodyを渡す。HEADが投稿までに進んでも、検証済みSHAが現在のHEADの祖先であればInline Comment を含まない旧SHAへのCOMMENT Reviewを許可する。
- Review workflow の作成 dispatch には `bash scripts/cdx-review.sh <PR_NUMBER> --reviewed-sha <REVIEWED_COMMIT_SHA> "<REVIEW_BODY>"` を使用する。`REVIEWED_COMMIT_SHA` はReviewer自身が実際に検証した40桁のCommit SHAとし、現在のPR HEADを暗黙に代用しない。後続のDoc・画像・実装CommitによってHEADが進んでいても、Review対象CommitがPR履歴に残る限り、そのSHAへ plain COMMENT Review を投稿できる。Workflowは投稿時に観測したHEADが異なる場合、後続変更は未レビューであると本文に明記する。対象CommitがPR履歴に存在しない場合は投稿しない。
- 既存 COMMENT review を編集する場合は `bash scripts/cdx-review.sh <PR_NUMBER> --review-id <REVIEW_ID> "<REVIEW_BODY>"` を使用する。
- 複数行の review body は stdin から helper へ渡してよい。
- Review 編集は `gachakra-cdx-review[bot]` が所有する review に限る。workflow は更新前に owner を検証し、他 identity の review は編集しない。
- helper が GitHub CLI の未認証・権限不足等で dispatch できない場合、別 identity で直接 review を投稿・編集して迂回しない。失敗理由を報告する。
- Review State は Reviewer が独立評価で選択する。現行 Ready HEAD の PR 全体の評価のみ `APPROVE` / `REQUEST_CHANGES`、部分・旧 SHA・保留は `COMMENT`。正式判定・Inline Comment は検証済み HEAD / Base ref / Base SHA が投稿時と一致する場合のみ。Approval は Merge Gate とせず Auto-merge は無効。独立 Review・Security Gate・Owner の最終採用判断を維持する。詳細は `docs/agent/github-operations.md`。

### Coordinator から委譲された Reviewer の最終レビュー報告

通常の PR Review を **Coordinator から Reviewer Subagent に委譲した場合**の途中の往復とCoordinatorによる確認は以下に従う。単独Reviewerにも上記の通常PRレビュー投稿デフォルトを適用するが、途中の委譲内往復を機械的に投稿する規則ではない。

- 独立評価、Developer / Designer との必要な修正・再レビューの往復は原則として Agent Thread 内で行う。途中の各指摘・返答・修正経過を GitHub に機械的に投稿しない。
- 担当 Review Scope の検証と必要な往復が一区切りついたら、指摘がなかった場合も Reviewer が **`gachakra-cdx-review[bot]` 名義で Review を原則1回投稿**する。Coordinator や Developer の要約を Reviewer 本人の独立した最終評価に代えない。
- 報告には対象 PR / HEAD SHA、Review Scope、実施した検証、発見した問題とその解決状況、未検証事項・残留リスク、Scope に関する最終判断を含める。レビューしなかった他 Scope のマージ可否を代わりに判断しない。
- Blocker や外部判断待ちが残って終了・中断する場合は、その状態を明記した **保留報告**を残し、完了や承認を装わない。途中で即時対応が必要な重大問題は先に Coordinator へ共有し、ユーザーの明示指示や重要な意思決定のため必要な場合は例外的に GitHub で議論してよい。
- 最終投稿後に Review Scope に影響する実質的な HEAD 変更があった場合は、改めて必要な範囲を検証し、新しい HEAD の結果を明示して記録する。古い HEAD の結果を新しい HEAD の検証済み証拠として使わない。
- 投稿には既存の `scripts/cdx-review.sh` を用いる。通常レビュー依頼に含まれる投稿許可、Review State の選択条件、Bot Identity、Sandbox / Remote Write 禁止、認証失敗時の迂回禁止を維持する。Consultation-only では従来どおり投稿しない。
- Coordinator は報告が対象 PR に **実際に投稿され、対象 HEAD と Bot Identity が一致すること**を確認してから Architect / User に引き継ぐ。投稿できない場合はその制約を明示し、投稿済みとは扱わない。

## Designer の UX 方針

Designer は UI/UX の評価・提案・実装前にルートの [DESIGN.md](DESIGN.md) を読む。現在の Visual Identity を起点に Interaction / Navigation / Consistency を優先し、根拠なく全面リデザインしない。Application Semantics、Presentation の実装境界、GitHub Bot の権限・操作許可は本書と `docs/agent/` の既存規則に従い、`DESIGN.md` で上書きしない。

## Codex Multi-Agent と Bot 移行

Coordinator / Developer / Reviewer / Designer の責務、独立検討、相談専用モード、GitHub write boundary は `docs/agent/codex-orchestration.md` を参照する。GitHub App rename と Setup は `docs/agent/codex-github-app-migration.md`。

Coordinator は Subagent の起動自体を目的とせず、タスクの成果・検証品質・人間の進行負担と、Root / Subagent を含む全体の実行コストを踏まえて委譲を判断する。コード探索は既知の情報を再利用し、必要な範囲に限定する。Reviewer の独立した評価・検証は省略しない。具体的な探索方針は `docs/agent/codex-orchestration.md` を参照する。

Coordinator は必要な独立レビューと最終 SHA の検証を維持し、Tool 結果を判断に必要なフィールドから確認し、Early Review と Final Candidate Validation の段階を区別する。過去の SHA や他 Agent の成功報告で必要な独立検証を代替しない。詳細は `docs/agent/codex-orchestration.md` を参照する。

Developer の公開経路は `cdx-develop*` に統一し、旧 `cdx-dev*` workflow / helper と旧設定名への fallback は廃止した。過去のセッションを再開するときも最新 Remote と本書を読み直し、現在の専用経路を使用する。旧 revision の helper / workflow を再利用しない。Actions の旧設定を削除する条件は Migration Guide を参照する。独立Developerの段階的許可とCoordinatorの明示的なTask単位委任は、上記のGitHub development operationsの条件に従う。

## Multi-Agent 開発体制の効果測定

Multi-Agent 開発体制の効果測定は [Codex の定量計測](docs/agent/codex-metrics.md) を参照する。 Analystの独立運用・本人の計測コストは [Independent Analyst](docs/agent/analyst.md) を参照する。既存の Codex Session JSONL / GitHub 履歴の読み取りのみを行い、開発・Review Workflow に新しい AI 推論を追加しない。毎 PR の手動採点は要求せず、Raw Session を公開しない。役割別のトークン数や Review 品質を、取得できないデータから推測で確定値として提示しない。

[Codex Agent 文書の入口](docs/agent/README.md) / [Coordinator 運用](docs/agent/codex-orchestration.md) / [GitHub App 移行](docs/agent/codex-github-app-migration.md) を参照する。

## Selective Routing — TaskとRoleに応じたDecision Guide

これは**読み進め方の判断補助**であり、正式Ownerの第二の規範やRole別の参照制限ではない。冒頭のOwner一覧からTaskに関係するFormal Ownerを選び、必要なら複数のOwner・Code・Testsを横断する。**既知のScopeなら直接深掘りし、問題や影響範囲が未確定なら探索を広げ、Formal Ownerで検証して再探索する**。探索量やDocument変更数を目的にしない。

### Task別の入口

- **Context / Kernel / Capability:** 変更するDomain Conceptと依存方向を検証する。Capability→Kernelの許可、Kernel→Capabilityの禁止、必要なKernel→Kernel公開Domain Conceptの条件付き許可、Capability→Capability未採用を混同しない。
- **UseCase / Transport / Error:** 命令的UseCaseとPromise-based I/O、HTTP DTOとDomain/UI representationの境界、Error cause/traceを確認する。
- **Query / SSR / Hydration:** 公開`initial / lazy / deep`と内部Nuxt `server / immediate`、Key/Sharing、SSR PayloadとWatcherの同期、初回取得とRefreshを区別する。
- **Command / Concurrency:** 各invocationのcompletionと最新完了snapshot、aggregate pendingと表示Stateのclear、Server-side ordering保証の違いを検証する。
- **Page / Form / UX:** 宣言的なExecution State表示とimperative UI reactionを分け、未保存入力を**暗黙に破棄しない**。Query Data再取得時の初期化・置換・保持はPresenter / Vertical Sliceごとの契約で判断する。UXの実画面検証が必要ならDesignerの観点も採用する。
- **GitHub / Verification:** 不可逆なOperationの前に冒頭の安全ガード・Root後半の操作規則・正式Ownerの実際の条件を必ず確認する。固定HEAD、認証とIdentity、独立環境、Approval境界を省略しない。

### Role別の判断の出発点

- **Coordinator:** Taskの目的・影響範囲・必要なRoleとOwnerへの入口、横断的な未検証事項を確認する。専門Agentの深い探索を無条件に再演せず、Evidenceの不足とDecision Pointを統合する。
- **Developer:** 要求・変更対象・関連Formal Owner・実コードとTestを起点に、実装前に必要なContractを確認し、影響が見つかれば探索を広げる。
- **Reviewer:** 固定SHAのDiffと変更目的から独立のリスク仮説を立て、正式Owner、関連Code、Test/Browserの必要性を**自分で**評価する。他AgentのHandoffは入口であって結論の代わりではない。Historyや過去Trialの結論は、独立判断を先取りしない必要最小限で使う。
- **Designer:** `DESIGN.md`、Presentation Contract、変更画面と実際の状態・操作を起点に、必要ならExecution/Form等の意味を確認する。Application Semanticsを独断で変更しない。

### Exploration / Formal Owner の往復と時点の判断

説明用READMEなどの**仮想Example**は、現行AppのFieldや引数と異なるだけで欠陥としない。説明目的、例内整合性、公開Framework Contractで評価する。歴史的Snapshot・Inventory・Plannedに変更の必要が生じた場合だけ**冒頭のStatus・日付・Scopeと採用経緯**を確認し、過去の記録を今のCodeに無条件で合わせない。

Concept Mapは横断的な**意味関係そのものが判断を左右する場合だけ**任意で利用する。単にOwnerが複数あるだけでMap必読にはしない。必要なFormal Ownerに到達・適用できたか、重要な例外と周辺影響を検証し、未確認事項を残す。
