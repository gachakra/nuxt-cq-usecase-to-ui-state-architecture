# Framework Ownership Rules for Coding Agents

この文書は、code / abstraction を `app/framework/`、`app/contexts/`、`app/support/` のどこが所有するかを判断するための規約である。

## 1. Governing question

`framework/` へ配置するかどうかは、「複数箇所で再利用されるか」ではなく次で判断する。

> この型・契約・機構は、この Repository が定義する Architecture に参加するための reusable architectural contract / mechanism か？

YES なら `framework/` の候補。

Domain / Application / Infrastructure / Presentation の concrete meaning を持つなら Context が所有する。

Architecture Rule を定義しない domain-agnostic technical utility なら `support/` が所有する。

## 2. Ownership model

```text
app/
├─ framework/
│  ├─ cq-execution/
│  ├─ error/
│  └─ transport/        # 必要性が実証された場合のみ
├─ contexts/
├─ support/
├─ stores/
└─ ui/
```

### 2.1 Stores are not framework

`app/stores/` は framework module ではない。

特定 Context に自然に所有されない application-wide shared reactive state を保持するための Application-level ownership boundary とする。

Store は Pinia 等の concrete state-management mechanism を意味しない。

Context-specific state は、まず Context Presentation 内の purpose-oriented API で encapsulate することを検討する。`useXxx` は concept 自体ではなく、先に定義された `Xxx` への accessor / reactive adapter として扱う。

## 3. Current framework modules

### 3.1 cq-execution

```text
app/framework/cq-execution/
├─ usecases/
│  ├─ QueryUseCase.ts
│  └─ CommandUseCase.ts
├─ query/
│  ├─ QueryExecution.ts
│  ├─ createQueryExecution.ts
│  └─ watchQueryExecution.ts
├─ command/
│  ├─ CommandExecution.ts
│  ├─ createCommandExecution.ts
│  └─ watchCommandExecution.ts
└─ shared/
   ├─ ExecutionStatus.ts
   └─ ExecutionLogger.ts
```

Execution は UI-side adapter だが concrete UI に属さない。

Architecture mechanism として framework が所有する。

#### Query / Command execution mechanism

Query / Command は共通 vocabulary を可能な範囲で持つが、backing mechanism は意図的に分ける。

```text
QueryExecution
→ read-oriented lifecycle
→ AsyncData
→ keyed reuse / SSR / hydration / dedupe / refresh

CommandExecution
→ operation-oriented lifecycle
→ custom reactive state
→ invocation ごとに CommandUseCase を実行
```

QueryExecution の `key`、query input generation、initial execution runtime、lazy / deep policy は `createQueryExecution` が所有する。QueryUseCase は query を受け取る imperative operation に留め、Nuxt execution policy を知らない。

#### Execution public API

両 Execution は `isIdle` / `isPending` / `isSuccess` / `isError` を公開する。
`isIdle` / `isSuccess` / `isError` は現在の status predicate であり履歴や snapshot presence
ではない。`isIdle` は未完了がない状態の clear 後にも true となる。Query の `hasData` は
current data snapshot の存在判定として維持し、`hasError` は追加しない。

両 Execution は `uiError: ComputedRef<UiError | undefined>` /
`uiErrorMessage: ComputedRef<string | undefined>` を公開する。
`isError && error !== undefined` の場合だけ `UiError.from(error)` へ投影し、
メッセージは `uiError?.userMessage` から導出する。独立したError履歴・Mutable Ref・
独自のreset/retry policyは持たない。QueryはAsyncDataのError/status更新順とSSRの
browser-safe payloadを維持し、Commandはaggregate pending中のsnapshotをUI Errorとして
投影しない。個別failure reactionは既存のWatcherに残す。

Query の `isPending` は AsyncData.pending をそのまま公開し、Nuxt の複数 Ref の更新順を
変更しない。Command の `isPending` は aggregate status から導出する。

`query.watch(callbacks)` / `command.watch(callbacks)` はそれぞれの Standalone Watcher
へ同期的に委譲し、購読・UiError 変換・Logger・flush policy の実装を共有する。
Interface と callback 型の相互参照は type-only import とし、Factory が Watcher を runtime
import する。Watcher から Factory を import しない。

購読は Execution の生成時でなく `.watch()` 呼び出し時の active effect scope に属する。
scope 外では caller が返された stop handle で解除する。Method と Standalone の登録は
それぞれ独立し、自動的な統合や重複排除はしない。引数なし overload、Factory callback
option、独自 registry / lifecycle は導入しない。

#### QueryExecution watcher の SSR / hydration

`watchQueryExecution` は `flush: 'sync'` の Vue `watch` を SSR と browser それぞれで登録する。同じ watcher が server から browser へ移動するわけではない。`immediate: true` は監視対象が変化する前でも、登録直後に現在値で **watch callback** を一度呼ぶ。現在値が `undefined` なら callback 内の guard で終了するため、`onDataUpdated` / `onFailure` は呼ばれない。`immediate: false` は登録時の callback 呼び出しを省くだけで、その後の値の変化は引き続き監視する。Query の自動実行を止める `initial: 'manual'` とは別の設定である。

初回 Query が成功した場合、server では `useAsyncData` の Query 完了後、SSR HTML の描画前に `data` が更新され、`onDataUpdated(output)` が server 側の Form 等を初期化する。browser では hydration 中の page `setup` で別の Execution / watcher を作り、Nuxt payload から復元した `data` を `immediate: true` で観測して、browser 側の Form 等を初期化する。つまり同じ論理的な output について callback は server と browser の各 runtime で呼ばれ得るが、両者は別の reactive state を更新する。これは Query の client-side 再実行を意味しない。「hydration 時」は hydration **中**の `setup` を指し、hydration 完了後とは区別する。

`index.vue` の `renameForm` はその具体例である。server 側の Form は `TravelPlanCard` の入力欄を `<input value="...">` として SSR HTML に描画する。HTML の値は browser に届き、JavaScript の読み込み前から表示できる。一方、server 側の `renameForm` という `ref` 自体は browser へ移らない。browser は Nuxt payload の Query data から自分の `renameForm` を作り直し、以後の編集・保存で参照する。HTML 上の値だけに頼ると、見えている入力値と browser 側の Form state が食い違い得る。Form 自体を payload に重複保存する必要はない。

SSR で初回 Query が失敗した場合、この Repository では次の経路を想定する。

```text
server: Query failure → error / status 更新 → isError から取得不能の alert を SSR HTML に描画
        onFailure は browser-only guard により Toast を生成しない

browser: Nuxt payload の Error から新しい Execution / watcher を構成
         immediate: true で現在の Error を観測 → onFailure → 安全な Error Toast を一件表示
         取得不能の Inline は同じ Query state から描画する
```

この `onFailure` は server と browser でそれぞれ呼ばれ得るが、hydration のために Query を再通信することを意味しない。Toast や focus 等の browser-only reaction は caller が guard する。`nextTick` が待つのは Vue の DOM 更新であり、Nuxt アプリ全体の hydration 完了ではない。`onNuxtReady` は初期化完了の通知であって、各 Query failure に伴う DOM 更新を待つためのものではない。

`TravelPlannerFeedbackSsr.test.ts` は各 Page / Detail Widget の SSR failure で Inline を描画し、登録済み adapter にも Toast を送らないことを検証する。実際の Nuxt payload / hydration、不要な再取得、Toast の重複は production browser でも確認する。独自の通知 state / deduplication registry を追加しない。

CommandExecution に AsyncData を流用しない主な理由は、Query 向け cache / payload reuse semantics を mutation lifecycle へ持ち込まないためである。

一方、UI から見た programming model は Query / Command で不必要に分断しない。Query が AsyncData により Reactive State を得るのに対し、Command だけを raw Promise として扱い、各 Page / Component が `try/catch`、pending flag、error ref 等を個別に組み立てる形は避ける。

`CommandExecution` は CommandUseCase の imperative execution を `data` / `error` / `status` / `isPending` を持つ Reactive State へ適応する。これにより backing mechanism は Query と異なっても、UI はどちらも Execution State から declarative に描画できる。

#### Query / Command watcher の初期観測

両 watcher は `flush: 'sync'` で state の変化をその場で観測するが、`immediate` は意図的に異なる。Query の `onDataUpdated` / `onFailure` は **現在ある state の同期**であり、SSR Query 完了後の更新に加え、hydration 中に payload から復元済みの data / error も処理する必要がある。このため `watchQueryExecution` は `immediate: true` とする。

Command の `onSuccess` / `onFailure` は **各 invocation の完了への反応**である。`watchCommandExecution` は watcher 登録時の過去の結果を再通知せず、登録後に発行される completion event を観測するため、`immediate` を指定しない。`flush: 'sync'` により、重複実行中の各完了も batching せずにその場で観測できる。Query は現在値の同期が必要であり、Command は新しい完了 event のみを扱う、という差である。

#### CommandExecution の重複実行と同期 watcher

未完了 invocation 件数は `pendingCount: ComputedRef<number>` として公開する。
count / data / error / status は単一 reactive snapshot が所有し、件数の通常変数や別 Ref と
二重管理しない。`pendingCount >= 0` と `(pendingCount > 0) === isPending` を維持する。
開始で +1、各完了で -1 とし、clear では変更しない。Query には件数を追加しない。
count 自身の同期 watcher も再入契機となるため、execute 開始・完了のどちらでも
新しい execute / clear の snapshot を元の処理で上書きせず、個別 completion を維持する。

同じ CommandExecution の `execute()` が重なっても、開始した各 invocation は必ず UseCase を実行し、成功・失敗の完了をそれぞれ1回通知する。後から開始した実行が先に終わっても、先の実行の結果をクライアント側だけで消さない。`status` / `isPending` は aggregate lifecycle を表し、未完了件数が1件以上なら `isPending = true` / `status = pending` を保つ。一方、共有 `data` / `error` は**直近に完了した** invocation の結果を実行中でも公開する。success は `data` を更新して `error` を消し、failure は `error` を更新して `data` を消す。新しい実行の開始だけでは前回の `data` / `error` を消さない。

このため `isPending = true` と `data` または `error` の存在は両立する。`isSuccess` / `isError` は直近結果の履歴ではなく aggregate な `status` から導出するため、pending 中はどちらも false となる。途中で完了した結果への imperative reaction は `watchCommandExecution` の completion event で扱う。completion は read-only な低レベルの観測口であり、通常の UI reaction は watcher を使用する。外部から event を偽造できないようにするが、完全隠蔽のためだけの registry は設けない。

`clear()` は表示用 snapshot の reset であり、実行中の UseCase を cancel せず、後の完了通知も抑止しない。未完了件数が残る間は `clear()` 後も `isPending` を保つが、各 invocation の完了時には途中でも `data` / `error` を直近の結果へ更新する。全件完了後には最後に完了した結果が残る。実際の request 中断が必要なら別の明示的な cancellation contract を設計する。

```mermaid
sequenceDiagram
    participant A as execute(1)
    participant B as execute(2)
    participant S as 共有 snapshot
    participant W as watchCommandExecution

    A->>S: 開始 (未完了 1件 / pending)
    B->>S: 開始 (未完了 2件 / pending)
    B->>S: 成功 (未完了 1件 / data=2, pending維持)
    B->>W: onSuccess(2)
    A->>S: 成功 (未完了 0件 / data=1, success)
    A->>W: onSuccess(1)
```

共有 state は単一 snapshot の代入で更新する。公開された `execution.data` 等を `watch(..., { flush: 'sync' })` した callback や `onSuccess` / `onFailure` が次の `execute()` / `clear()` を呼んでも、元の完了処理はその後に古い snapshot を再代入しない。完了処理は未完了件数の減算、直近結果と aggregate status の snapshot 更新、個別 event の発行の順で行う。これにより callback は更新済みの state を観測できる。

同一対象に対する保存順序を最終的にどう扱うかは server-side contract であり、必要なら version check、optimistic concurrency、idempotency、serialization 等で保証する。CommandExecution の共有 snapshot は server の永続状態を保証しない。

`watchCommandExecution` はこの state を置き換えるものではなく、各成功・失敗の completion に伴う navigation、focus、feedback、related Query refresh 等の imperative reaction を構造化するために使用する。

Command 成功後に Query state を再同期する必要がある場合は、`watchCommandExecution(...).onSuccess` から関連 QueryExecution の `refresh()` を呼ぶことを基本形とする。直接 cache update が必要な場合は Query lifecycle の explicit API として別途設計し、CommandExecution 自体に Query cache ownership を持たせない。

UseCase boundary で Query / Command が分かれているため、将来的に read model / write model の responsibility が分岐した場合にも、それぞれの downstream mechanism を独立して発展させられる。ただし、その将来可能性だけを理由に Domain / Repository / Infrastructure を先行分離しない。

#### Execution logging

`shared/ExecutionLogger` は CQ 固有の failure / watcher dispatch vocabulary と初回の level policy を所有する。sink、runtime enablement、汎用 Error formatting は `support/Logging/Loggers` が所有する。

- Repository / UseCase は Error semantics 変換と cause preservation に専念し、原則 log しない。Execution または direct caller の terminal boundary で failure を観測する。
- Query は `createExecutionError()` で wrapper を生成し、その wrapper を log して同じ instance を throw する。Command は state / completion へ保持する Error instance を log する。
- public Logger operation は best-effort / no-throw。logging failure は original Error、pending、completion、watcher callback を変更しない。
- server（development / production）/ development client は error / debug とも既定で console 出力を有効にする。production SSR の watcher reaction も debug event として記録する。production client はこの Logger の console 出力を formatting 前に無効にする。application 全体の `console.*` を抑止しない。
- 初回は terminal failure を `error`、watcher callback 呼び出し直前の dispatch を `debug` とする。Expected failure の generic severity classifier は先行導入しない。
- watcher は full trace、Input / Output を再出力しない。Query の hydration 同期も dispatch として記録されるが、再通信や callback の成功完了を意味しない。
- Command の invocation ID は各 Execution 内の連番で、`clear()` で再利用しない。public completion / callback / execute return には追加せず、ordering / invalidation に使わない。watcher との厳密な相関も初回の contract に含めない。
- full trace は一つの payload / 一回の sink call とし、non-Error cause、stack 不在、循環、過大な chain を扱う。cause の打ち切りは出力へ明記する。

### 3.2 error

```text
app/framework/error/
├─ AppError.ts
├─ UseCaseError.ts
├─ RepositoryError.ts
├─ ReadPortError.ts
├─ UseCaseErrorTranslation.ts
├─ RepositoryErrorTranslation.ts
├─ ReadPortErrorTranslation.ts
├─ internal/ErrorTranslation.ts
├─ UseCaseErrorPayload.ts
└─ UiError.ts
```

Architecture-wide Error Boundary / Translation vocabulary を所有する。`AppError` は native `Error` を直接継承する abstract class であり、Application-defined Error を `instanceof AppError` で識別可能にする。native `message` / `cause` と optional な `code` / `traceId` を共通構造として持つが、AppError 全体を browser-safe とは定義せず、`userMessage` も持たせない。

UseCaseError の `code` / `userMessage` / `traceId` は browser-safe Application Error metadata であることを UseCaseError contract の invariant とし、native `message` / `cause` / `metadata` は internal / diagnostics として browser-safe を前提にしない。`UseCaseErrorPayload` は Nuxt SSR / hydration 等で original Error identity を保持できない boundary を越えるため、この safe subset だけを serializable representation として持つ。`UiError.from()` は direct UseCaseError と、この payload を持つ Nuxt/H3-normalized Error の両方を吸収し、未知の Error / unknown は generic safe message へ normalization する。Context-specific code semantics を framework 側の generic converter へ集約しない。

`UseCaseError` / `RepositoryError` / `ReadPortError` はそれぞれ異なる private declare nominal brand を持ち、
Runtime field を追加せず、Decorator の変換関数を誤指定した場合に型エラーにする。
`UseCaseErrorTranslation` / `RepositoryErrorTranslation` / `ReadPortErrorTranslation` は標準 Method Decorator であり、
converter の return 型をそれぞれ `UseCaseError` / `RepositoryError` / `ReadPortError` に制限する。
`ReadPortError` は独立した Application Read Port の型契約であり、Repository へ分類を統合しない。
Build/Runtimeでは Nuxt の `experimental.decorators: true` を有効にし、
Client・SSR・NitroのBabel Loweringを使う。Vitestは独立Vite設定のため
`@rolldown/plugin-babel` で同じTC39 Stage 3 Decorator変換を指定する。
Vite 8 / Oxcの既定TransformだけではDecorator構文が残るため、
Node Server JSのSyntax、実際のHTTP応答、全Test Suiteを確認する。
共通の `internal/ErrorTranslation` は戻り値を `AppError` に制限し、同期throwとnative Promise
rejectionをConcrete `from(error)` へ委譲する。Application / HTTP meaningの分類、
cause/traceの組立て、Logging、Query/Command Executionの制御を担わない。
Method が本当に UseCase / Repository / Read Port のどれであるかは Decorator 型だけでは保証できない。
純粋な Error 変換だけを担う catch は対応する公開 Decorator へ委譲する。特殊な recovery / cleanup / catch 範囲を持つ場合は明示的な try-catch を維持する。Context から内部 `ErrorTranslation` を直接参照しない。
`static from` の存在・戻り値はDecorator利用箇所で検証し、全Error classへの一律実装は要求しない。
`TraceId` はError専用ではないため `support/Tracing/` に維持する。

Concrete Error は Context 側へ置く。

## 4. What stays in contexts

Concrete meaning がある限り Context に残す。

```text
TravelPlan
TravelPlanId
TravelPlanRepository
TravelPlanFindUseCase
TravelPlanNotFoundUseCaseError
TravelPlanRepositoryError
TravelPlanHttpApi
TravelPlanMapper
TravelPlanResponseSchema
```

Generic abstraction を作ること自体を目的にしない。

## 5. Domain abstractions

次の generic DDD base abstraction を先回りで framework に作らない。

```text
Entity
ValueObject
AggregateRoot
Repository<T>
DomainService
Specification
```

Generic technical helper が本当に必要なら `support/` を検討する。

## 6. UseCase abstractions

Architecture-level contract:

```text
QueryUseCase
CommandUseCase
```

は framework が所有する。

Concrete UseCase は Context が所有する。

不要な `BaseUseCase` / `UseCaseHandler` / `UseCaseContext` 等を先に作らない。

## 7. Repository abstractions

Concrete Repository contract は Domain / Context が所有する。

Repository は CQ Execution Architecture の必須 abstraction ではない。UseCase が Infrastructure detail へ直接依存せずに十分明瞭な Vertical Slice では、Repository を機械的に追加しない。

Repository を導入する主な理由は、複数具象 implementation や test double を用意すること自体ではない。

```text
UseCase / Domain vocabulary
──────── Repository contract ────────
Infrastructure / transport vocabulary
```

という consumer-owned boundary を明示し、endpoint、HTTP DTO、status code、transport parsing 等を UseCase 側から隔離することにある。

Server 側で sample data / deliberate error / slow response 等を返して full HTTP path を検証できる場合、Frontend production code に `SampleXxxRepository` / `ErrorXxxRepository` を置くことを Repository interface の存在理由にしない。

Generic CRUD-style `Repository<Entity, Id>` へ押し込まない。

Repository operation は Domain Language を優先する。HTTP endpoint の mirror だけになっている Repository contract は見直す。

## 8. Infrastructure schemas

Client-side Context Infrastructure が利用する transport Schema は:

```text
contexts/.../infrastructure/schemas/
```

が所有する。

Zod を使用していることは framework / support へ移す理由にならない。

Domain / Architecture Meaning を持たない generic Zod helper は `support/Zod/` の候補。

## 9. Transport framework

複数 Context が同じ transport protocol に実際に従うことが確認できた場合のみ:

```text
app/framework/transport/
```

を導入してよい。

候補:

```text
shared error envelope
trace propagation contract
common app-side transport protocol metadata
```

先回りで作らない。

Client-side Context-specific Request / Response DTO / Schema は transport framework に移さない。

Nitro server ingress / egress schema は server boundary が所有する。Client Context の Infrastructure Schema を server から直接 import しない。

Client / Server が同一 schema module を共有する cross-runtime contract は `app/framework/transport/` の自動的な責務とはせず、必要性が実証された時点で neutral contract module を別途設計する。

## 10. Mapper / Presentation / Provider

Concrete Mapper は Context Infrastructure が所有する。

単に source → destination conversion をするという理由で generic `Mapper<S, D>` を framework に作らない。

Concrete Presenter / ViewModel は Context が所有する。

Architecture-level `UiError` contract は framework が所有し、UI 表示用の browser-safe な
`userMessage` を公開する。

Generic `Presenter<Input, Output>` は actual shared invariant / lifecycle が生じるまで作らない。

Context-specific Provider は、Repository 等の provider-scoped shared dependency の concrete composition と DI binding を所有する。

```text
providers/<xxxRepository>.ts
├─ concrete implementation selection / construction
├─ private InjectionKey
├─ registerXxxRepository()
└─ useXxxRepository()
```

Repository ごとに一 file とし、Nuxt plugin へ concrete Repository class や constructor dependency を公開しない。`repository-dependencies` Plugin は `nuxtApp.vueApp` と `useRuntimeConfig().public` を各 Provider の registration operation へ渡し、全 Repository registration だけを列挙する。UseCase instance の生成・登録や複数 dependency を束ねる Provider object は所有しない。

PR #66 の Budgeting は限定例外として、同 Plugin が request / app instance ごとに一つの `BudgetHttpApi` / HTTP Client を生成し、`BudgetSettingRepository` / `BudgetQuery` の別 Provider・別 InjectionKey へ渡す。module scope で共有せず、UseCase の依存契約と Port 別 Error を維持する。他の Repository や任意の複数 binding 集約へ一般化しない。詳細は [Architecture Rules §4.1](architecture-rules.md#41-usecase-composition--repository-di) を参照する。

UseCase composition は Context の `usecases/useXxxUseCase.ts` が所有する。`useXxxUseCase()` が Repository accessor から dependency を取得して都度 compose し、concrete UseCase class は同 module 内の private implementation とする。

Generic Provider framework を先に作らない。

## 11. Support boundary

`app/support/` は semantic ownership を表し、全 export が cross-runtime safe である保証ではない。
Server から利用する場合も module の依存 / runtime contract を確認する。現在の
`Loggers` / `TraceId` / `Strings` は Nitro で利用でき、移設のためだけに複製しない。

次の問いで判断する。

> この utility は、この Architecture を知らなくても意味が成立するか？

YES なら `support/` の候補。

例:

```text
String utilities
DateTime utilities
Object utilities
Brand helper
generic Zod helper
generic Error guard
```

Architecture vocabulary を持つものを `support/` に置かない。

## 12. Dependency direction

Framework は Context を知らない。

```text
framework -X→ contexts
```

Context / UI は framework を利用できる。

```text
contexts → framework
ui       → framework
ui       → contexts
```

Framework code に concrete Context concept を import しない。

## 13. Extraction rule

新しい framework abstraction を作る前に確認する。

1. Concrete Vertical Slice で実際に必要か。
2. Architecture-wide invariant / mechanism か。
3. Concrete Context Meaning を持っていないか。
4. Generic utility なら support ではないか。
5. 単なる重複排除のための abstraction になっていないか。

Framework は「将来使いそうな generic abstraction」の置き場ではない。

この Repository が意図的に定義する Architecture Mechanism のみを置く。
