# Architecture Rules for Coding Agents

この文書は、この Repository の Architecture を変更・実装する Coding Agent 向けの詳細規約である。

Framework ownership の詳細は `docs/agent/framework-rules.md`、Presentation ownership の詳細は `docs/agent/presentation-rules.md` を参照すること。

## 1. Core model

人間向けの設計動機と用語説明は `docs/architecture-motivation.md` を参照する。

この Architecture は、次の順序で責務を整理する。

```text
1. Meaningful Structure / Ownership (意味と責務に沿った整理)
   → 通信、送受信データの型、業務処理、UI 用データや UI の処理を
     semantic ownership に沿って配置する

2. Query / Command Execution Semantics (取得 / 状態変更ごとの実行特性)
   → Query と Command の lifecycle semantics を分ける

3. Consistent UI Programming Model (UI から見た一貫した扱い方)
   → 異なる lifecycle を Reactive Execution State へ適応し、
     UI から一貫した vocabulary で利用する
```

### 1.1 Semantic separation / ownership

Communication / Transport、Request / Response 型、Application Operation、Domain meaning、Presentation concern を Page / Component 周辺へ無秩序に混在させない。

```text
UI (画面)
→ Application Operation (取得・更新などのアプリケーション処理)
→ Domain / Repository Boundary (業務上の意味と通信・保存処理の境界)
→ Infrastructure (HTTP 通信や外部サービスとの接続処理)
→ Communication / Transport (通信 / 外部とのデータのやり取り)
```

Context は同じ意味・概念を共有する業務や機能を、ひとつの領域としてまとめる boundary である。Context / Kernel / Capability により semantic ownership を先に表し、その中で必要に応じて UseCase / Domain / Infrastructure / Presentation 等の responsibility を置く。

目的は layer 数や file 数を増やすことではない。responsibility が存在するときに、その意味を最も自然に説明できる owner / boundary を与え、人間が file tree と import graph から dependency と変更影響範囲を追えるようにする。

### 1.2 UseCase

UseCase は Communication / Application Operation を UI framework から独立した imperative Plain TypeScript API として表す。

Vue / Nuxt の Reactive State を知らない。

### 1.3 Execution

Execution は UseCase と Vue / Nuxt UI の間を Reactive State で接続する mechanism である。

Execution は UI-side adapter だが Component / Page そのものではない。

Reusable Architecture Mechanism として `app/framework/cq-execution/` が所有する。

Query / Command は implementation を同一化するのではなく、`data` / `error` / `status` / `isError` / `isSuccess` / `isPending` / `execute` / `clear` 等の UI vocabulary を可能な範囲で対称に保つ。

### 1.4 UI

UI は Execution が公開する state を declarative に利用する。

Execution が所有する loading / data / error / status を、同じ意味の別 state として Component 側で二重管理しない。

一方、Form、feedback message、selection 等の purpose-specific Presentation state へ projection することは、独立した UI meaning がある場合に許可する。

`watchQueryExecution` / `watchCommandExecution` は通常の Vue `watch` を CQ 向け callback vocabulary へ構造化する。Query の `onDataUpdated` は Form / ViewModel 等への data synchronization / Presentation adaptation に利用でき、SSR / hydration を含む watcher 登録 runtime で発火し得る。toast、navigation、modal close、focus、scroll 等の browser-only operation は callback 利用側で `import.meta.client` 等を用いて guard する。

### 1.5 Query / Command execution semantics

Query / Command separation の主要な実務上の理由は、**read と mutation で Execution lifecycle、特に cache / reuse semantics が異なるため**である。

Query は現在の read result を UI が再利用する operation であり、次の semantics と自然に結びつく。

```text
Keyed Data Reuse (キーによる取得結果の再利用)
SSR Execution (サーバー側での初期取得)
Payload Hydration (取得済みデータのクライアント引き継ぎ)
Deduplication (同じ取得処理の重複抑制)
Refresh / Revalidation (再取得 / 再検証)
```

このため QueryExecution は Nuxt AsyncData を backing mechanism として利用する。

一方 Command は state change を要求する operation であり、invocation 自体に意味がある。過去の result が存在することを理由に新しい invocation が省略されてはならない。

```text
Command Invocation (状態変更処理の呼び出し)
→ Pending (実行中)
→ CommandUseCase Execution (状態変更 UseCase の実行)
→ Success / Failure (成功 / 失敗)
```

したがって CommandExecution には Query 向けの cache / payload reuse / refresh semantics を持ち込まず、AsyncData を流用しない custom execution state を使用する。

この separation は cache semantics のためだけに Domain model を二重化することを意味しない。現時点では同じ Domain Object / Repository を Query / Command が利用してよい。

一方、UseCase boundary で Query / Command が既に分かれているため、将来 read model / write model の責務が大きく異なった場合には、それぞれの Application Output、Domain representation、Repository contract、Infrastructure implementation を独立して発展させやすい。これは副次的な extensibility であり、必要性がない段階で完全な CQRS-style model separation を導入する理由にはしない。

### 1.6 Consistent UI programming model

backing mechanism を分けることは、UI の programming model まで分断することを意味しない。この Architecture では Query / Command のどちらも UI から見れば非同期 Application Operation であり、Reactive Execution State を通して一貫した vocabulary で扱う。

避ける形:

```text
QueryUseCase (データ取得の UseCase)
→ AsyncData
→ Reactive State (取得データ・通信や処理のエラー・実行状態)
→ Declarative UI (状態に応じて表示を決める UI)

CommandUseCase (状態変更の UseCase)
→ Promise
→ Page / Component の try/catch
→ Ad-hoc Refs (その場ごとの実行中・エラー用 ref)
→ Imperative State Management (画面ごとの命令的な状態管理)
```

基本形:

```text
QueryUseCase (データ取得の UseCase)
→ QueryExecution (取得処理の実行状態)
→ Reactive Execution State (取得データ・通信や処理のエラー・実行状態)

CommandUseCase (状態変更の UseCase)
→ CommandExecution (状態変更処理の実行状態)
→ Reactive Execution State (処理結果・通信や処理のエラー・実行状態)

→ Declarative UI (状態に応じて表示を決める UI)
```

CommandExecution は単なる Promise helper ではなく、Command の pending / data / error / status lifecycle を UI-side Reactive State へ適応する mechanism とする。Page / Component は Command execution lifecycle を `try/catch` と独自 state で再実装しない。

Command は開始した各 invocation の完了を通知し、未完了の invocation が1件以上なら aggregate な `status = pending` / `isPending = true` を保つ。`data` / `error` は実行中でも直近に完了した結果を表し、新しい実行の開始だけでは消さない。したがって pending 中に data または error が存在しても、`isSuccess` / `isError` は false となる。`clear()` は表示用 state を reset するが、実行や通知を取り消さない。各 completion に対する navigation、focus、feedback、related Query refresh 等の imperative reaction / Presentation projection が必要な場合に `watchCommandExecution` を使用する。

### 1.7 Structural baseline and optional expansion

Architecture の最小構成は次で成立してよい。

```text
UI (画面)
→ createQueryExecution / createCommandExecution
→ QueryUseCase / CommandUseCase (取得 / 状態変更のアプリケーション処理)
```

ただし、最小構成そのものを目的にはしない。

Context / Framework / Support / UI といった大枠の Boundary / Ownership や、代表的な responsibility placement は、プロジェクト開始時からある程度構造化してよい。適切な初期構造により、各機能で placement をゼロから判断する負担を減らし、一貫性・discoverability を高められる。

Domain Object、Repository、Mapper、Presenter、Converter、ViewModel、Presentation State、PageModel、Widget、Capability は全機能へ一律に要求する mandatory scaffold ではない。大枠が適切に分割されていれば、その内側で各 abstraction を使うかどうかは responsibility、読みやすさ、共有範囲、lifecycle 等に応じて柔軟に選択する。

Concrete responsibility が明確になってから導入してもよいし、role / ownership が十分に明確で初期構造として用意することが有益なら、複雑化するまで待つ必要もない。

## 2. Top-level ownership

```text
app/
├─ contexts/
├─ framework/
├─ support/
├─ stores/
└─ ui/
```

- `contexts/`: concrete Domain / Application / Infrastructure / Presentation meaning。
- `framework/`: reusable architectural contract / mechanism defined by this project。
- `support/`: architecture-independent technical utility。
- `stores/`: 特定 Context に自然に所有されない application-wide shared reactive state。Store は state-management library の指定ではない。
- `ui/`: concrete UI。

複数箇所から使われること自体は `framework/` へ移す理由にならない。


## 3. Context boundary

最上位の Domain Boundary は Context。ここでは Context / Kernel / Capability の意味と依存規則を定める。具体的な構成例は [Structure and Ownership](../architecture/01-structure-and-ownership.md) を参照し、実在する Context / Kernel / Capability と配置は現行 Code で確認する。Context の追加のみを理由に、この節へ網羅的な一覧を追記する必要はない。

```text
Context
├─ kernel/
├─ capabilities/
└─ shared/
```

Kernel は Bounded Context と同義ではなく、Context 内で基本 Domain Concept を所有する。複数 Kernel の Concept を含んでも基本的な意味なら Kernel のままにできる。現行の Capability は複数 Kernel を組み合わせる**独立業務目的**が必要になったときに導入する。`Capability → Kernel` は許可、`Kernel → Capability` は禁止。単一 Kernel Capability / Capability → Capability は Planned Proposal のまま。

Kernel → Kernel は他 Kernel が所有する**必要な Domain Concept**への依存を意味・主従・循環から個別に判断する。**可能なら ID だけを参照する**のが望ましいが、ID のみを公開可能な Domain Contract の上限とはしない。Provider / Infrastructure / 内部実装へ直接依存しない。新規の依存範囲はレビューする。Kernel / Capability は必要な `domain/` / `usecases/` / `providers/` / `infrastructure/` / `presentation/` のみを持ち、top-level Layer へ機械的に再配置しない。

### 3.1 Place / Visit / Destination — PR #44 と PR #89 の実装契約

TravelPlan は Place の公開 ID / Domain 型を参照する。PR #66 の CostEstimate は Plan / Visit / Place の公開 ID を参照し、Budgeting は各 Kernel の公開 Concept を利用する。Provider / Infrastructure の Kernel 間依存、Kernel → Capability の逆依存と実行時循環は作らない。

**2026-10-25 合意に基づく Domain / Application contract:**

```ts
interface TravelPlanVisit {
  readonly id: TravelPlanVisitId
  readonly travelPlanId: TravelPlanId
  readonly placeId: PlaceId
}
type TravelPlan = TravelPlanContent & {
  readonly id: TravelPlanId
  readonly visits: readonly TravelPlanVisit[]
}
interface TravelPlanInput {
  // title / destinationRegionIds / startDate / endDate / description? / highlights ...
  readonly placeIdsToVisit: readonly PlaceId[]
}
interface TravelPlanUpdateInput {
  // title / destinationRegionIds / startDate / endDate / description? / highlights ...
  readonly visits: readonly { id?: TravelPlanVisitId; placeId: PlaceId }[]
}
```

- Place Kernel は固定9エリアの Region と、所在地の `regionId` を持つ Spot（`Place`）を所有する。Destination は選択順の1〜9件の重複しない Region ID、Visit は Spot ID。Destination による Spot の絞り込みは保存条件にしない。
- `TravelPlanContent` は6基本情報を維持。`TravelPlan` が一つのプランの全訪問予定を所有。`TravelPlanVisit` を独立 Aggregate / Capability としない。PR #66 の identity は Server 発行 UUID v7 の `TravelPlanVisitId`。同一 Plan の重複 Place 禁止は維持し、重複 Visit ID も拒否する。
- 出発日は必須、帰着日は未定で登録・編集できる。Domain / Application は必須キーの `endDate: string | undefined`、HTTP / Store は必須キーの `end_date: string | null` を使用する。予定期間の状態は TravelPlan の Temporal Concept が明示された基準日から導出し、保存済みの属性として保持しない。
- `TravelPlan.create(values: TravelPlan)` が各 Visit の親 ID 一致と、現 identity に限る同一 Place 重複禁止を検査して defensive copy。重複禁止は複数回訪問を将来永久禁止する規則ではない。raw title は UseCase 側で `TravelPlanTitle.parse(input.title)` を呼び出せる。
- Create Input は `placeIdsToVisit`、Update Input は `visits` を持つ。Create 時に Plan / Visit ID は不要。Create UI でも Visit を選べる。Create / Edit は **各一 Command・HTTP Request・Server-side 一保存単位**。全体 Update は Visit の置換後全リストを送り、空配列は全削除。既存 Visit は明示 ID で保持し、削除 ID の復活・別 Plan / Place への転用・Place からの暗黙照合は禁止する。title-only PATCH の意味は維持する。
- Detail の Visit Add / Remove は個別 Command / POST / VisitId を指定する DELETE で即時反映する。個別保存が可能なことは別 Aggregate という意味ではない。Client の Content PUT + Visit API 連続送信を「一括保存」にしない。
- Server は基本情報・全 Place を確定前に検証して、二つの Store があっても部分保存を起こさない。現行 Visit 重複 POST 409、全体 Create / PUT の重複 input 422、その他404等、raw path guard と Error cause を整合させる。
- `app/contexts/TravelPlanner/shared/errors/DomainInvariantError.ts` を Context 共有 `AppError` 派生として実験導入し、`kernel/TravelPlan/domain/errors/TravelPlanInvariantError.ts` が固有 code と固定診断 message を所有。`TravelPlan.ts` は違反を判断し、UseCaseError は Concrete Domain Error を分類する。`framework/error/RepositoryError.ts` はRepository Errorに共通のcause / trace継承と型契約だけを担い、各具体RepositoryErrorの `from()` を共通化しない。Domain で invariant を判定し、Concrete UseCaseError で意味変換。`AppError / UseCaseError / RepositoryError / UiError` はCQ Executionの一貫したError Handling Frameworkに留める。
- Query / Execution State を別 Ref へ二重保持せず、Create / Edit の未保存入力は Form として保持。Plan Output に visits を含め、Find / List / 個別 Visit Query の refresh / stale state と Reviewer の遅延 Visit 操作 → Save / navigation 競合を回帰テスト。

Source of Truth: `docs/architecture/02-contexts-and-domain.md` / `05-transport-and-api-boundary.md`。PR #44 の実装履歴は `docs/plans/place-vertical-slice.md` を参照し、VisitId 導入前の入力・削除 identity を現行契約と混同しない。新たな Kernel 間依存や PR #43 Proposal の全面採用を無断で行わない。

### 3.2 Budgeting / CostEstimate — PR #66 の契約

- `CostEstimate` は上限との比較なしでも成立する Kernel、`BudgetSetting` / `BudgetQuery` / `BudgetOverview` は予算管理を目的とする Capability が所有する。
- Context shared の Money は JPY の非負・安全な整数。符号付き残額とは区別し、合計 overflow / 異通貨演算を拒否する。合計は見積から導出し永続化しない。
- 見積は Plan 必須、Visit 関連は任意。関連は VisitId + 関連時点の PlaceId を保持し、Visit 削除で見積を cascade delete したり同 Place の新 Visit に再関連付けしたりしない。
- Domain Repository と Application Read Port は別責務。`BudgetQuery.findOverview` が Application Output を返し、Domain Repository を Application へ逆依存させない。
- 上限未設定と0円を区別し、上限があるときだけ残額・超過を導出する。超過は保存禁止条件にしない。
- Budget Query は Plan / purpose ごとに state identity を分離。Command completion ごとに refresh し、Execution State を同じ意味の Ref へ mirror しない。未保存 Form の保持・明示解除は具体的 Presentation / Transport 契約で扱う。

## 4. CQ UseCases

Query と Command は UseCase level で意味を分離する。

`QueryUseCase` / `CommandUseCase` は Architecture-level contract であり、`app/framework/cq-execution/` が所有する。

Concrete UseCase は Context 側が所有する。

### 4.1 UseCase composition / Repository DI

DI 管理する対象は、Repository 等の provider scope で共有する infrastructure-backed dependency に限定する。

```text
repository-dependencies Nuxt plugin
→ registerXxxRepository(nuxtApp.vueApp, publicConfig)

providers/<xxxRepository>.ts
→ public runtime config から concrete Repository を選択・生成
→ vueApp.provide() で application-level DI scope へ binding

UI / PageModel
→ useXxxUseCase()
→ useXxxRepository()
→ new module-private XxxUseCase(repository)
```

UseCase は stateless な Application Operation とし、UseCase instance 自体を provide しない。`useXxxUseCase()` は呼び出しごとに dependency を取得し、新しい UseCase instance を compose する。

UseCase module は `useXxxUseCase.ts` を public module とし、public acquisition function と module-private な concrete UseCase class を同居させてよい。Vue DI-aware な処理は acquisition function だけに限定し、concrete class implementation は Vue / Nuxt API を使用しない。

Repository の具象 composition と Vue DI binding は Context Provider が所有する。

```text
providers/<xxxRepository>.ts
├─ concrete implementation selection / construction
├─ private InjectionKey
├─ registerXxxRepository()
└─ useXxxRepository()
```

Repository ごとに一 file とし、generic な `provider.ts` / `repositories.ts` へ複数 binding を集約しない。`repository-dependencies` Nuxt plugin は各 `registerXxxRepository(nuxtApp.vueApp, publicConfig)` を列挙する全 Repository registration の composition root とするが、具象 class や constructor dependency を知らない。各 Provider が current configuration に対応する具象を選択・生成し、Vue app ごとに binding するため、SSR request 間で instance を共有しない。`app.vue` に Context dependency registration を列挙しない。

**PR #66 / Budgeting の限定例外:** `BudgetHttpApi` が `BudgetSettingRepository` と `BudgetQuery` を実装する具体構成では、同 Plugin が `createHttpApiClient()` と Adapter の生成を所有し、request / app instance ごとに一つの Adapter を両 Provider へ明示的に渡す。Provider は別々の private InjectionKey・registration・accessor を維持し、UseCase は必要な Port だけに依存する。`find` / `setLimit` と `findOverview` の Error 変換は Port ごとに区別し、Adapter / Client を module scope で共有しない。この採用済み構成だけを例外とし、他の Repository の具象生成や任意の複数 binding 集約を Plugin へ一般化しない。

UI / PageModel は Repository や Provider object を直接参照せず、`useXxxUseCase()` から Application Operation を取得する。Repository accessor は UseCase / Capability composition から利用し、UI が UseCase boundary を bypass する標準経路にはしない。

### 4.2 Query

```text
QueryUseCase
→ createQueryExecution
→ Nuxt AsyncData
→ Reactive State
```

QueryExecution は read-oriented lifecycle を所有する。AsyncData の key / payload hydration / dedupe / refresh 等を Query 側だけへ閉じ込め、これらを QueryUseCase へ漏らさない。

`createQueryExecution` は次の順で dependency と policy を受け取る。

```text
key
useCase
queryBuilder
options
```

`queryBuilder` は QueryUseCase へ渡す query を execution ごとに生成する。初回実行だけでなく、`execute()` / `refresh()` による再実行でも current state から query を組み立て直す。

QueryExecution は渡された `key` を public contract として保持する。AsyncData identity の確認や watcher callback 内の log context 等に同じ key を利用できる。

QueryExecution は可能な限り次の vocabulary を維持する。

```text
data
error
status
hasData
isIdle
isError
isSuccess
isPending
key
execute
clear
refresh
watch
```

`hasData: ComputedRef<boolean>` は `computed(() => data.value !== undefined)` による
current snapshot の存在判定とする。Output 型に含まれる `null` / `false` / `0` / 空文字も true とし、
truthiness に置き換えない。`isSuccess` は最新 Query lifecycle の success 判定であり、非同義とする。

現在の factory は AsyncData の default 値を指定しない。cache がない初回未取得・取得中は false、
retained data がある refresh pending では true、failure / `clear()` によって data が
`undefined` へ戻ると false となる。refresh 開始だけを理由に既存 data を消さない。

`hasData` に freshness、Form provenance / validity、Edit / Save permission を含めない。
操作可否は具体 Page が computed で合成する。CommandExecution へ機械的に同じ API を追加しない。
AsyncData の handler output / payload reuse policy も変更しない。

Query の同期 watcher では data / error が status より先に更新される場合がある。
`onDataUpdated` 内で `isSuccess`、`onFailure` 内で `isError` を追加 guard にせず、
受け取った data / error を reaction / Presentation projection の根拠にする。

### 4.3 Command

```text
CommandUseCase
→ createCommandExecution
→ Custom CommandExecution
→ Reactive State
```

CommandExecution に AsyncData を流用しない。Command は invocation ごとに UseCase を実行する operation-oriented lifecycle を持ち、Query 向けの cache / payload reuse / refresh semantics を必要としないためである。

可能な限り次の vocabulary を QueryExecution と揃える。

```text
data
error
status
isIdle
isError
isSuccess
isPending
pendingCount
execute
clear
watch
```

Query 固有 API を Command へ無理に持ち込まない。

`pendingCount: ComputedRef<number>` は未完了 invocation 件数とする。件数 / data / error /
status は単一 reactive snapshot が所有し、件数の通常変数や別 Ref と二重管理しない。
件数は常に0以上で、`pendingCount > 0` と `isPending` / `status === Pending` が一致する。
`clear()` は件数を減らさず、開始した invocation の completion も抑制しない。
同期 watcher から `execute()` / `clear()` へ再入しても古い snapshot を再代入しない。

## 5. UseCase boundary

Concrete UseCase class implementation は Vue / Nuxt API を知らない。

同じ module の `useXxxUseCase()` は public acquisition / composition boundary であり、Repository accessor を通して Vue DI を利用してよい。この Vue-aware composition と、framework-independent な concrete class implementation を分離する。

UseCase 内で使用しない例:

```text
ref
reactive
computed
watch
useAsyncData
useFetch
navigateTo
useRouter
```

UseCase が toast / modal / router 等を操作してはならない。

## 6. QueryExecution options

QueryExecution は次の option だけを公開する。

```text
initial
lazy
deep
```

`initial` は `QueryExecutionInitial` のliteral unionで型付けし、利用側では文字列literalを使用する。

```text
server
→ SSR で自動実行する
→ client-side navigation でも必要になれば自動実行する

client
→ SSR では実行しない
→ browser の準備が整った時点で自動実行する

manual
→ server / client のどちらでも自動実行しない
→ execute() / refresh() の呼び出し側が timing を決める
```

default:

```ts
initial: 'server'
lazy: false
deep: false
```

`lazy` は automatic execution の navigation blocking policy とする。`initial: 'manual'` では automatic execution 自体を行わないため、明示的に `execute()` / `refresh()` が呼ばれるまで実行しない。

`deep` は取得した object の nested property を同じ identity のまま mutation し、その変更を reactive に観測する必要がある場合だけ `true` にする。default は shallow な `false` とする。

`initial: 'server'` の Query Output は Nuxt payload を経由して browser へ渡り得るため、serialize 可能かつ browser へ公開してよい Domain / Application representation でなければならない。CQ Execution は payload 化のために Presentation representation へ変換しない。

## 7. State driven UI

Execution State を UI State の primary source とする。

UI templateではExecutionのreactive member chainを直接参照せず、UI上の意味を持つ名前のcomputed stateとして公開する。

```ts
const plan = computed(() => findQuery.data.value)
const isFetching = computed(() => findQuery.isPending.value)
const isSaving = computed(() => renameCommand.isPending.value)
const isLoading = computed(() => isFetching.value || isSaving.value)
const canRetry = computed(() => findQuery.isError.value)
```

computedによる命名はExecution Stateの複製ではない。Executionが持つstateを別の`ref`へmirrorしない。

## 8. Execution watchers

`watchQueryExecution` / `watchCommandExecution` は通常の Vue `watch` を CQ Execution 向けの callback vocabulary へ構造化する mechanism とする。

`QueryExecution.watch(callbacks)` / `CommandExecution.watch(callbacks)` はそれぞれの
Standalone Watcher へ同期的に委譲する入口とする。callback、UiError 変換、Logger、
flush policy を重複実装しない。各呼び出しは独立した購読で、呼び出した時点の active effect
scope に属する。scope 外では返された stop handle による解除を caller が所有する。
引数なし `.watch()` overload、Factory callback option、独自 registry / lifecycle は追加しない。

最小 contract:

```text
Query
- onDataUpdated
- onFailure

Command
- onSuccess
- onFailure
```

`isPending` / `isError` / `isSuccess` / `status` は Execution State を template / computed から declarative に利用する。`onStarted` / `onSettled` は具体的な必要性が生じるまで追加しない。

Query の `onDataUpdated` は data synchronization hook とする。`immediate: true` の Vue watch semantics により、SSR 中に取得した data や hydration 時に既に利用可能な data も current runtime の initial observation として扱える。Form / ViewModel への imperative adaptation はここで行ってよい。

`isError` / `isSuccess` は履歴を保持するflagではなく、現在の `status` がそれぞれ `error` / `success` かを表す computed state とする。これらはmessage lifetimeを所有しない。`errorMessage`等の独立したPresentation stateを表示・clearするtimingは、UI interaction policyとして明示する。

`isIdle` も `status === Idle` の predicate とし、clear 後も true になり得る。
Query の `isPending` は AsyncData の既存 pending Ref をそのまま公開し、Nuxt が所有する
data / error / status / pending の更新順序を変更しない。旧 Status Boolean の alias や
`hasError` は追加せず、Query の `hasData` は snapshot presence として維持する。

Watcher は SSR / client runtime を隠蔽しない。DOM、focus、toast、navigation、scroll 等の browser-only operation を callback 内で行う場合は、利用側が `import.meta.client` 等で明示的に guard する。

Command の success / failure は data identity や aggregate status の遷移だけでは表せないため、invocation ごとの completion event を観測する。同じ値や `undefined` を返す Command でも各 execution の完了を独立して扱う。

### 8.1 Command → Query synchronization

Command 成功によって既存の Query result が stale になった場合、`watchCommandExecution(...).onSuccess` を Command lifecycle と Query lifecycle の synchronization point として利用してよい。

default は、関連する QueryExecution の `refresh()` により authoritative source から再取得する。

```ts
watchCommandExecution(updateCommand, {
  onSuccess() {
    void detailQuery.refresh()
    void listQuery.refresh()
  },
})
```

これは Command 自体を cache することを意味しない。

```text
Command
→ mutation success
→ watchCommandExecution.onSuccess
→ related QueryExecution.refresh()
→ Query-side read/cache state を再同期
```

Command result を `query.data` へ直接代入することは default にしない。QueryExecution.data は Query lifecycle の一部であり、UI 側から ad hoc に書き換えると cache / refresh / hydration semantics の owner が曖昧になるためである。

optimistic update や Command result による Query cache の直接更新が実際に必要になった場合のみ、QueryExecution-owned な explicit synchronization API を Vertical Slice で設計する。必要性がない段階で generic cache mutation API を追加しない。

Query 再取得時に Form を replace するか、dirty input を維持するか、確認を挟むかは Vertical Slice ごとの editing lifecycle policy とし、generic CQ watcher へ先回りで組み込まない。

## 9. Presentation

Presentation は UseCase より UI 側に位置する。

詳細は `docs/agent/presentation-rules.md` を参照する。

代表的な責務:

```text
presentation/
├─ presenters/
├─ view-models/    # XxxForm もここ
├─ converters/     # optional
├─ states/         # optional
├─ options/        # optional
└─ validations/    # optional
```

この tree を preset scaffold として要求しない。Vertical Slice で実際に責務が生じた directory だけを作る。

- Presenter は Application / Domain 側の data / state を UI が扱いやすい ViewModel や reactive Presentation state へ適応し、必要に応じて UI-side lifecycle を所有する。pure function に限定しないが、stateless な pure conversion だけで responsibility が完結する場合は ViewModel companion / Converter を owner とする。
- `useAsXxxForm` のような reactive adapter は Presenter として `presentation/presenters/` に置く。reactive であることだけを理由に `states/` へ移動しない。
- ViewModel / Form は UI purpose-oriented naming を使い、`XxxForm` は ViewModel の一種として `view-models/` を canonical placement とする。
- Form 専用の `forms/` umbrella directory は作らない。
- ViewModel / Form の standard / unique / pure conversion は `XxxForm.fromXxx(...)` / `XxxForm.toXxxInput(...)` のように ViewModel 自身が所有してよい。独立 conversion responsibility が成立する場合のみ `presentation/converters/` へ分離する。
- `states/` は禁止しないが、reactive なものを置く directory ではない。Presenter / ViewModel / PageModel / component-local state / app-wide Store のどれにも自然に所有されず、独立 identity / lifecycle / sharing semantics を持つ Context Presentation state concept が成立する場合のみ導入する。
- Context 固有の navigation selection、複数 UI で共有する comparison state / interaction mode 等は `states/` の候補になり得る。一方、application-wide navigation / sidebar / drawer 等は `app/stores/` の ownership を検討する。
- server から取得する menu / selectable options 等は、取得 lifecycle を QueryExecution が所有する。UI purpose の representation が必要なら ViewModel、そこへの adaptation が必要なら Presenter を検討し、server data であること自体を Presentation State の導入理由にしない。
- `options/` / `validations/` は、単純な companion operation では足りない独立 policy が成立した場合のみ導入する。
- Presentation boundary の独立した pure representation conversion は `Converter`、Infrastructure の transport / persistence mapping は `Mapper` と呼び分ける。generic `Converter<S, D>` / `Mapper<S, D>` abstraction は先回りで作らない。
- `useXxx` は既存の `Xxx` concept への accessor / reactive adapter として扱う。
- state-management mechanism は隠蔽してよいが、scope / identity / lifetime は API contract とする。
- PageModel は必須 abstraction ではない。Page が Execution / Presentation API を直接 declarative に composition して十分明瞭な場合は作らない。複数 Execution、Form、navigation、notification 等の page-specific orchestration が実際に生じ、Page Component から responsibility を分離する必要が出た時点で導入する。導入時は configured Nuxt pages directory（この Repository では `app/ui/pages/`）内の対応 page file と同じ route directory に colocateし、独立した `page-models/` directory へ集約しない。将来の複雑化を予測して先回りで作らない。
- Execution State を Presentation State へ mirror しない。

## 10. Domain ownership

Frontend Domain Object は server-side DDD Entity の mirror や business rule enforcement の主体を前提としない。

この Repository では、Context における concept の **canonical representation / semantic specification** として扱う。

- plain object を default としてよい。
- HTTP DTO / transport representation ではない。
- Form / page-specific ViewModel ではない。
- Infrastructure / Application / Presentation が同じ concept meaning を参照し、必要な representation へ変換するための意味的な核とする。
- Response は Zod parse 後、可能なら早い段階で Domain Object へ直接 mapping する。
- Query UseCase の意味と Domain Object が一致するなら、その Domain Object をそのまま return してよい。
- `XxxDetails` 等の Query-specific Output は projection / aggregation / query-specific meaning が実際に必要な場合のみ導入する。
- server-authoritative business rule を Frontend Domain Object に重複実装することを目的にしない。Frontend で同じ state を用いた操作抑制や validation を行う場合は UX / Presentation responsibility として扱い、Server 側の authoritative check は残す。

Entity / ValueObject / Aggregate / Repository / DomainService 等を generic DDD framework として先回りで抽象化しない。

Concrete Repository contract は Domain / Context が所有する。

Repository は Architecture core の必須 abstraction ではない。導入する場合、複数 implementation や test double のためだけでなく、UseCase / Domain vocabulary と Infrastructure / transport vocabulary の boundary を consumer 側から明示することを主な意義とする。

Generic `Repository<Entity, Id>` 等へ Domain semantics を押し込めない。

現在の `TravelPlanChanges` は `Partial<Omit<TravelPlan, 'id'>>` として、ID 以外の変更候補の値型を表す。
適用 operation / 変更権限 / runtime validation / 省略・undefined の適用方法は利用側の契約であり、この型だけでは保証しない。
全置換と部分変更の適用規則を持たないため、Repository の Content 更新や HTTP PATCH の入力へ直接流用しない。
本番の具体的な用途がない Domain の汎用部分更新 operation は、参考例だけのために先回りで追加しない。

TravelPlan Repository は Create と既存 Content 全体の Update を分離する。
`update(id, content: TravelPlanContent, visits)` は渡した Content と ID 付き全 Visit 入力を置換後の全値として扱い、
description の省略 / undefined は既存の説明を消去する。部分変更の意味で Update を呼ばない。
Infrastructure は必ず PUT body に description を出力して null / string へ写す。HTTP PUT の省略拒否は維持する。
Create / Update の Application Input の `description` も optional とし、UseCase / Mapper で own-property presence を要求しない。

### 10.1 Persisted work-in-progress Draft

この Repository で server-side に永続化し、再開 / autosave / ownership / expiration / cleanup 等の独立 lifecycle を持つ作業途中データは、成立済み Entity の単なる `Draft` status として扱わず、purpose を持つ WIP snapshot として modeling する。

例:

```text
UserCreationDraft --register--> User
UserCreationDraftId           UserId

User + UserEditDraft --apply--> updated User
```

Rules:

- 曖昧な裸の `Draft` を避け、`XxxCreationDraft` / `XxxEditDraft` のように目的を名前へ含める。
- Presentation 内だけに存在する未保存の入力状態は Domain Draft にせず `XxxForm` とする。
- `XxxCreationDraftId` と成立後の `XxxId` は別 identity。register は Draft の status transition ではなく、新しい Entity を成立させる Application Operation。
- register / apply は CRUD の `update` に意味を潰さず、業務遷移として明示する。
- register は atomic / idempotent とし、同一 Draft から複数 Entity が生成されないことを invariant とする。成功後も `DraftId → EntityId` を durable に相関できるようにする。
- EditDraft が元 Entity と並存する場合は、必要に応じて base version / revision を保持し、apply 時の optimistic concurrency / merge / reject policy を明示する。
- Registration / Publication / Editing Draft / Revision は異なる semantic axis。単一 status enum にまとめてよいのは、同じ identity / invariant / lifecycle 上の相互排他的 state である場合に限る。
- Draft を別 aggregate / 別 table にすること自体を普遍則にしない。まず Domain identity / lifecycle / invariant / transaction boundary を決め、storage mapping は Infrastructure が選ぶ。
- `Draft<T>` のような generic abstraction を先回りで作らず、具体的な named concept から始める。

## 11. Infrastructure and transport

Infrastructure は simple Promise-based I/O を使用する。

Repository / Infrastructure 内に `useFetch` / `useAsyncData` を入れない。

Transport boundary:

```text
Domain/Application Value
→ Request Mapper
→ Request Zod Schema
→ HTTP
→ Response Zod Schema
→ Response Mapper
→ Domain/Application Value
```

Response は transport boundary で Zod parse した後、必要な **Domain / Application representation** へ早期に変換して transport vocabulary を閉じ込める。

代表的な flow:

```text
canonical Domain concept がある
HTTP Response
→ Zod parse
→ Domain Object
→ Repository / QueryUseCase
→ QueryExecution
→ Presentation

Query-specific projection / aggregation
HTTP Response
→ Zod parse
→ Application Query Output
→ QueryUseCase
→ QueryExecution
→ Presentation
```

Domain Object は optional であり、Query-specific Output を導入するための前提にしない。

Domain Entity / UI ViewModel / Raw API Response を transport shape と直接流用しない。

Client-side Context Infrastructure が利用する Request / Response Schema は、その Context の `infrastructure/schemas/` に置く。

Zod を使うという理由だけで `support/` や `framework/` へ移動しない。

Domain / Architecture Meaning を持たない generic Zod helper は `support/` に置ける。

複数 Context が従う共通 transport envelope / trace contract 等が実際に成立した場合のみ `app/framework/transport/` への抽出を検討する。先回りで作らない。

### 11.1 Nitro server boundary

現在の prototype Server は `server/contexts/TravelPlanner/{persistence,seeds,http}/` が所有する。
`server/api/` は薄い route entrypoint。Client の Kernel / Layer tree を機械的に複製しない。
固定 seed data は `seeds/` とし、汎用 Seeder framework や `server/utils/` に置かない。

Nitro server の request ingress / response egress schema は server boundary が所有する。

Endpoint 固有で小さい schema は `server/api/**` に co-locate してよい。Server 内で再利用される場合は server-side の purpose-oriented schema module へ分離する。

Client Context の `infrastructure/schemas/` は client transport boundary の contract であり、Nitro server から直接 import して共有しない。

Client / Server の両方が同一 schema module に依存する必要が実証された場合のみ、neutral cross-runtime transport contract として別途 Architecture Decision を行う。

## 12. Error architecture

Architecture-level Error vocabulary は `app/framework/error/` が所有する。

Application-defined Error は Domain / Application / Context Infrastructure 等で Application Meaning を持つ Error を指す。その最上位 abstraction は、native `Error` を直接継承する abstract class `AppError`。

```text
Error
└─ AppError
   ├─ UseCaseError
   ├─ RepositoryError
   ├─ UiError
   └─ Concrete Application-defined Error
```

`AppError` は native `message` / `cause` / `stack` semantics と、Application Error に共通する optional な `code` / `traceId` shape を持つ。Application-defined Error は `AppError` を継承し、`instanceof AppError` で識別可能にする。

`support/` の domain-agnostic technical Error は Architecture / Domain Meaning を持たず、native `Error` を直接継承してよい。例えば `support/Http/` の `ApiError` hierarchy は `AppError` の対象外とする。technical Error を Context-defined Error へ意味変換する際は、original failure を `cause` に保持する。

`AppError` 自体は browser-safe boundary ではない。`code` / `traceId` が存在しても、その値が browser へ公開可能であることを AppError 全体の invariant にはしない。`userMessage` は AppError へ持たせない。

`UseCaseError` / `UiError` も architecture-level contract は framework が所有する。

Concrete Domain / Infrastructure / UseCase Error は意味を所有する Context 側に置く。

UseCase は lower-level Error を catch して Boundary を越える。単純な Error 変換のみの catch は、具体的な `from(error)` を指定した `@UseCaseErrorTranslation(...)` に原則委譲する。HTTP Repository adapter は `@RepositoryErrorTranslation(...)`、独立した Application Read Port adapter は `@ReadPortErrorTranslation(...)` を利用する。`BudgetHttpApi` の `find` / `setLimit` と `findOverview` のように、同一 adapter class でも実現する Port ごとに区別する。標準 TypeScript Method Decorator は同期 throw・通常の async Promise rejection の変換だけを担い、recovery / cleanup / 部分的な捕捉範囲が必要な場合は明示的 try-catch を維持する。

Generic な `toUseCaseError(error)` に Application semantics を集約しない。

Concrete UseCaseError が lower-level Error を解釈し、必要に応じて `static from(...)` を持つ。基底の `UseCaseError` / `RepositoryError` / `ReadPortError` はそれぞれ private declare の nominal brand を持ち、`@UseCaseErrorTranslation` / `@RepositoryErrorTranslation` / `@ReadPortErrorTranslation` に渡す Converter の型を区別する。共通の内部 `ErrorTranslation` は戻り値を `AppError` に制限し、具体的なError Meaningやcause chainを組み立てない。Concrete Errorは従来のContext所有を維持する。

UseCase Error は原則として `usecases/errors/` に置く。

同じ Application Meaning を持つ Error は複数 UseCase で共有してよい。

## 13. Traceability and UiError

UiError へ変換する直前までは original Error まで辿れるようにする。

同一 process 内では `cause` chain / stack を利用する。

`traceId` は Error 専用 ID ではない。

request / application operation / distributed trace 全体を相関付ける identifier として扱う。正常系でも同じ trace に `traceId` は存在し得る。

Error が発生した場合は、その Error が属する trace の `traceId` を client-visible error metadata や server log correlation に利用できる。

特定の Error Event 自体を一意に識別したい場合は `errorId` 等を別概念として使用する。

```text
traceId = request / operation / trace の相関
errorId = 個別 Error Event の識別
```

Server Stack / internal cause は Browser に公開しない。

CommandExecution は UseCase が投げた Error を Presentation 変換せず同じinstanceのまま `error` として保持する。Error以外のthrowだけはnative Errorで包み、元の値をcauseに残す。

QueryExecution は Nuxt AsyncData を利用するため、handler rejection が Nuxt/H3 `createError()` normalization boundary を通る。このため QueryExecution.error で concrete UseCaseError の class identity を保持することを contract にしない。

Query boundary では次を分離する。

```text
same runtime diagnostics
original UseCaseError / Error
→ normalized Error.cause

SSR / hydration boundary
browser-safe UseCaseError subset
→ normalized Error.data
```

UseCaseError は UI / browser boundary へ公開され得る Application Error として、次を base contract の invariant とする。

```text
browser-safe
- code
- userMessage
- traceId

internal / diagnostics
- native message
- cause
- metadata
- stack
```

`code` は client に公開可能な stable Application Error code、`traceId` は secret や内部情報を含まない opaque correlation identifier とする。Concrete UseCaseError はこの invariant を満たさない値を `code` / `traceId` に入れてはならない。

Query の `error.data` には、この browser-safe subset だけを `UseCaseErrorPayload` として格納する。予期しない Error の internal message / stack / cause / arbitrary metadata は `data` へ格納しない。

`failure` / `error` の二重 Execution State は持たない。Query / Command とも public vocabulary は `error` に統一するが、Query の `error` は Nuxt/H3-normalized Error、Command の `error` は original Error という backing semantics の違いを documentation に残す。

UI boundary では `UiError.from(error)` を標準 Factory として使用する。

- UI 表示には browser-safe な `UiError.userMessage` を使用する。
- direct UseCaseError は concrete Error が保証する UI-safe `userMessage` を利用する。
- Nuxt/H3-normalized Error は `data` の validated UseCaseError payload から `userMessage` / `code` / `traceId` を復元する。
- その他の Error / unknown は内部 message を露出しない generic safe message へ fallback する。
- same-runtime original Error または normalized Error は `UiError.cause` として保持してよい。
- Context-specific Error code を framework の巨大な switch で再解釈しない。
- toast、inline rendering、Sentry 等への送信は Factory 内で行わない。

Application Meaning の解釈は concrete UseCaseError の生成時に完了させ、`UiError.from()` は UI-safe representation への最終 normalization だけを担う。

`UserFacingError` を Architecture 標準名にはしない。

## 14. Stores and support

`app/stores/` は application-wide shared reactive state のために使用する。

Store API は application-wide identity / lifetime を contract として明示する。SSR server 上では request / Nuxt app instance ごとに隔離し、hydration 後の client では current app instance の lifetime で共有する。Process-wide singleton として扱わない。

Store は architectural role であり、Pinia / `useState` / その他の concrete mechanism を Public Architecture として固定しない。

Context-owned Presentation State の default placement は Context の `presentation/` とし、`app/stores/` へ安易に昇格させない。

Store から Repository / HTTP を直接呼び UseCase Boundary を bypass しない。

`app/support/` は、Domain / Context / UI purpose / Architecture-specific concept を知らずに
意味が成立する、技術的・値レベルの operation を所有する。

**Support への抽出に複数の利用箇所は必要ない。** 最初の concrete usage でも、
semantic が小さく明確、Named Operation により caller が読みやすい、
同じ意味での再利用が自然、abstraction cost が小さい場合は抽出してよい。
反対に、最初からの抽出は義務ではなく、予想される利用回数だけで判断しない。

Support は技術的な処理・変換・検査を所有し、それを使うべきかという
Domain / Application / Presentation policy は caller が所有する。

```text
Strings.toUndefinedIfEmpty(value) → '' のみを undefined に変換
TravelPlanContentForm.toInput(form) → description に適用するかを決定

DateTimes.isValidYmd(date) → 年月日の実在性を検査
TravelPlanContentFormValidation.isValid(form) → 日付の順序など Form の条件を決定
```

Domain / Application Meaning、特定 field の UI policy、Architecture-specific concept を
generic utility として `support/` へ逃がさない。
「便利そう」という理由だけで巨大 Utility / generic framework を先行導入しない。
詳細は [Structure and Ownership](../architecture/01-structure-and-ownership.md) を参照する。

## 15. Framework dependency direction

`framework/` は concrete Context を知らない。

禁止:

```text
framework → contexts
```

Context / UI は必要に応じて framework contract / mechanism に依存できる。

```text
contexts → framework
ui       → framework
ui       → contexts
```

## 16. Legacy migration policy

Architecture docs は target layout を定義するが、既存 code には legacy layout が残る。

同一 mechanism の old/new path を並行運用しない。

- 小さな fix で migration が scope 外なら、その mechanism の legacy path 内で完結してよい。
- 新しい architecture member を追加する場合は、可能なら coherent mechanism 全体を target layout へ migration してから追加する。
- Migration できない場合は target path に parallel implementation を作らず、legacy path に留める。
- Migration を開始したら、同一 mechanism の files / imports を同じ change でまとめて移す。
- `cq-execution` は Query / Command / shared / UseCase contracts を含む module 全体を migration unit とする。

## 17. Structural flexibility and vertical slice validation

Architecture Framework を speculative に大量実装しない。一方、すべてを concrete Vertical Slice が現れるまで未構造化にしておくことも要求しない。

大枠の Boundary / Ownership は先に定めてよい。その内側で、Repository / Domain / Mapper / Presenter 等をどこまで導入するかは、各機能の responsibility と readability に応じて柔軟に選択する。

Vertical Slice は、この構造や abstraction の選択が実際の Application flow で自然かを検証・調整する有力な方法である。常に最初に実施する mandatory process や、Architecture Decision の第一優先事項とはしない。

Core flow を検証する場合の代表例:

```text
QueryUseCase
→ createQueryExecution
→ Reactive State
→ UI

UI
→ createCommandExecution
→ CommandUseCase
```

Vertical Slice を通した結果、責務の不足・過剰な abstraction・不自然な dependency が見えた場合は、その局所構造を調整する。既に ownership / role が十分に安定している部分については、同じ構造を初期状態から適用してよい。

Communication を伴う代表的な Query flow:

```text
HTTP Response
→ Zod
→ Domain Object
→ Repository
→ QueryUseCase
→ QueryExecution
→ UI / Form
```

Editing を伴う代表的な CQ flow:

```text
QueryExecution.data
→ useAsXxxForm
→ reactive XxxForm
→ 必要な位置引数（独立した変換が必要なら Form companion 等）
→ CommandExecution
→ CommandUseCase
→ Repository / Infrastructure
→ HTTP
```

Read-only UI は Presenter / ViewModel を機械的に挟まず、Execution data を template / computed から直接利用してよい。

## 18. Architecture modification policy

問題を発見しても一般的 Pattern へ独断で置き換えない。

必要な場合は次を示す。

1. 問題点
2. なぜ問題なのか
3. 代替案
4. 現 Architecture を維持する場合の実装案
