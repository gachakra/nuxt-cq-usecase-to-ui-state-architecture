# Concept Map: Architecture Concept & Rule Relationships

> **Status: Experimental Draft / Non-normative**
>
> このMapは、Architecture Specificationに分散するConcept・Rule・Invariantの関係を可視化するための資料である。
>
> 新しい仕様を定義するものではない。正式なRuleは各Formal Ownerが所有する。
>
> 初回試行対象：PR #83 — UI-oriented Analytics Tracking と関連 Observability / Application Event の境界。PR #83 の現行設計を参照し、古い Event 主導案を今回の採用仕様とみなさない。

## 1. Purpose

本Mapの目的は、個別のArchitecture文書を読んだだけでは把握しにくい、**複数のConceptやRuleの関係性を明示すること**である。

例えば、UseCaseとExecutionの責務分離は`03-cq-usecases-and-execution.md`に定義されているが、その関係はPresentation State、Repository、Error、Logging、Cross-Context Integrationの設計にも影響する。

Concept Mapは、これらを単独の文書としてではなく、関連するArchitecture Knowledgeとして把握できるようにする。

### Relationship vocabulary

| 関係 | 意味 |
|---|---|
| **owns** | Conceptの意味やInvariantを所有する |
| **depends on** | 他のConceptの公開契約へ依存する |
| **adapts** | 表現やライフサイクルを別の目的へ適応する |
| **observes** | 実行・失敗・完了等を観測する |
| **constrains** | 別Conceptの振る舞いや実装選択を制約する |
| **distinct from** | 似ていても異なる責務・意味を持つ |
| **integrates with** | 境界を越えて必要な意味や状態を連携する |

## 2. Semantic Ownership Relations

```mermaid
flowchart TD
    C["Context"]
    K["Kernel"]
    CAP["Capability"]
    SHARED["Context shared/domain"]
    D["Domain Object / Value"]
    OUTPUT["Application Output"]
    UC["UseCase"]
    R["Repository / Read Port"]
    I["Context Infrastructure"]

    C -->|"contains"| K
    C -->|"contains when needed"| CAP
    C -->|"may contain"| SHARED
    CAP -->|"depends on public concepts"| K
    K -->|"owns Domain meaning"| D
    CAP -->|"may own Domain meaning"| D
    SHARED -->|"owns neutral values"| D
    CAP -->|"may produce"| OUTPUT
    K -->|"may own"| UC
    CAP -->|"may own"| UC
    UC -->|"uses if meaningful"| R
    R -->|"implemented by"| I
```

図の `contains / owns` はSemantic Ownership、`depends on / uses` は公開契約への依存・使用、`implemented by` は契約と実装の対応を表す。代表関係であり、全ての配置やImport方向を列挙する図ではない。

### Key Relationships

**Context ↔ Kernel / Capability**

Contextは最上位のSemantic Domain Boundaryである。Kernelは基本Domain Conceptを所有し、Capabilityは複数Kernelを組み合わせる独立した業務目的がある場合に導入する。

- `Capability → Kernel`は許可。
- `Kernel → Capability`は禁止。
- `Kernel → Kernel`はSemantic Ownershipと実際の依存の意味により判断する。
- Kernel / CapabilityはClean ArchitectureのLayerではない。
- `Capability → Capability` の一般的な許可は現行の正式Ruleではなく、Plannedで検討する。

**Domain Object ↔ UseCase**

Domain ObjectはContext内で共有するConcept Meaningの標準表現であり、KernelだけでなくCapabilityも自身のDomain Meaningを所有し得る。Context `shared/domain/` は`Money`等の中立Valueを所有する。図中のDomain Object / Valueは所有可能な概念の種類をまとめて示したものであり、全てを同一Objectとして共有する意味ではない。

例えばBudgetingでは、`BudgetSetting` はCapability側のDomain Meaningだが、`BudgetOverview` はApplication OutputでありDomain Entityではない。UseCaseはApplication Operationを所有する。

UseCaseの存在だけで独立したDomain ConceptやCapabilityを要求しない。

**Kernelと内部形式は別：** KernelはContext内のSemantic Ownershipを表す単位であり、UseCase / Repository / Infrastructure / Presentationの全ディレクトリを必須とする雛形ではない。例えば `Analytics/kernel/Tracking` は、小さい目的別Tracking API、UI側の依存取得口、Adapterから始めてよい。CQ ExecutionはUseCaseのUI向けReactive Lifecycleが必要な場合の仕組みであり、送信状態をUIが利用しないベストエフォートTrackingに形式的に追加しない。KernelがCapabilityに依存しない制約は従来どおり。

**UseCase ↔ Repository ↔ Infrastructure**

RepositoryはDomain / ApplicationとInfrastructureの意味境界を明確化するための任意の契約である。単なる委譲なら導入しないこともできる。

InfrastructureはPromise-based I/Oを担当する。Repositoryを設ける場合も、Contextの意味的な契約と外部接続の実装を分ける。

### Formal Owners

- [01 — Structure and Ownership](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/01-structure-and-ownership.md) — Context boundary、Kernel、Capability
- [02 — Contexts and Domain](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/02-contexts-and-domain.md) — Domain、UseCase、Repository、Infrastructure

## 3. Application Operation / Reactive UI Relations

```mermaid
flowchart TD
    QUC["QueryUseCase"]
    CUC["CommandUseCase"]
    QEX["QueryExecution"]
    CEX["CommandExecution"]
    PRES["Presenter (optional adapter)"]
    VM["ViewModel / Form"]
    UI["Page / Widget"]
    QWATCH["Query Watcher / onDataUpdated"]
    WATCH["Execution Watcher / UI reaction"]
    RULE["Single State Ownership"]
    PAGE["PageModel / WidgetModel"]

    QEX -->|"invokes"| QUC
    CEX -->|"invokes"| CUC
    QEX -->|"reactive source when needed"| PRES
    PRES -->|"adapts into"| VM
    VM -->|"UI-purpose representation"| UI
    QEX -->|"data / status / error"| UI
    CEX -->|"data / status / error"| UI
    QEX -->|"onDataUpdated"| QWATCH
    QWATCH -->|"Form / ViewModel synchronization"| VM
    QEX -->|"failure / transition"| WATCH
    CEX -->|"invocation completion"| WATCH
    WATCH -->|"toast / navigation / refresh"| UI
    PAGE -->|"coordinates when needed"| QEX
    PAGE -->|"coordinates when needed"| CEX
    PAGE -->|"coordinates when needed"| VM
    PAGE -->|"supports"| UI
    RULE -->|"prohibits same-meaning mirror"| VM
```

図の `invokes` は実行時の呼び出し方向（Execution → UseCase）、`reactive source / adapts` はUI向けの状態供給・変換、Watcherの2枝はそれぞれPresentation同期と命令的UI反応を表す。依存・適応・観測を同じ種類の矢印として解釈しない。PresenterやPageModelは常に必須ではない。

### Key Relationships

**UseCase ↔ Execution**

UseCaseは命令的Application Operationであり、Vue/NuxtのReactive APIを知らない。

ExecutionがUseCaseを呼び出し、その実行ライフサイクルをUI側のReactive Stateへ適応する。

QueryExecutionはNuxt AsyncDataを利用し、CommandExecutionは独立したCustom Executionである。

両者のAPI語彙を近づけても、Query IdentityとCommand Invocationの意味を無理に統一しない。

**Execution State ↔ Presentation State**

Executionが所有する`data / error / status / pending`等を、同じ意味のPresentation `ref`に二重保存しない。

一方、Form、UI-purpose ViewModel、選択状態などは独立したPresentation Meaningを持つ。FormはViewModelの一種であり、Presenterは必要に応じてReactive SourceをUI向け表現・編集状態へ適応するMechanismである。

したがって、Execution Stateから必要に応じてPresenterを通じてFormへ適応することと、Execution StateをMirrorすることは異なる。

**Execution Watcher ↔ Declarative UI**

UIの表示条件はExecution Stateから導出する。

Query Watcherの`onDataUpdated`は、SSR時の取得済みdataやhydration時の既存dataも現在の実行環境で観測し得る、Form / ViewModelへのSynchronization・Presentation AdaptationのHookである。Form同期を一律にbrowser-onlyとして扱わず、未保存編集の保護やForm置換条件はPresenter / Vertical SliceのMeaningに従う。

一方、WatcherはExecutionの変化・各Command invocationのCompletionを受けて、Toast、Navigation、Focus、Modal Close、関連Query RefreshなどのImperative UI Operationにも利用する。Browser-only Operationには呼び出し側で必要なGuardを設ける。

Commandの結果を表示する目的だけで、`onSuccess`から別Stateへコピーすることを既定にしない。

**Page / Widget ↔ Execution Ownership**

PageやWidgetはそれぞれのUI ScopeでExecutionを所有・調整できる。

PageModel / WidgetModelはOrchestrationの複雑さが実際に生じた場合の任意の分離単位であり、ViewModelとは別Conceptである。

### Formal Owners

- [03 — CQ UseCases and Execution](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/03-cq-usecases-and-execution.md) — UseCase boundary、Execution、Watcher、Command concurrency
- [04 — Presentation and UI](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/04-presentation-and-ui.md) — Presenter、Form、Presentation State、PageModel
- [10 — UI Composition Units](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/10-ui-composition-units.md) — Part、Component、Widget、Page

## 4. Transport / Error / Observability Relations

```mermaid
flowchart TD
    UC["UseCase"]
    REPO["Repository"]
    INF["Infrastructure"]
    SCHEMA["Request / Response Schema"]
    DTO["HTTP DTO"]
    DOMAIN["Domain / Application Value"]
    LOWER["Lower-level Error"]
    USEERR["Concrete UseCaseError"]
    UIERR["UiError"]
    FAIL["CQ Execution terminal failure"]
    ELOG["ExecutionLogger"]
    LOG["support/Loggers"]

    UC -->|"uses"| REPO
    REPO -->|"implemented by"| INF
    INF -->|"owns schemas / mapping"| SCHEMA
    SCHEMA -->|"validates"| DTO
    INF -->|"maps into"| DOMAIN
    UC -->|"catches / interprets failure"| USEERR
    LOWER -->|"preserved as cause"| USEERR
    USEERR -->|"Presentation converts for safe display"| UIERR
    USEERR -.->|"may reach Execution boundary"| FAIL
    FAIL -->|"terminal observation"| ELOG
    ELOG -->|"technical output / formatting"| LOG
```

図の `uses / implemented by` はContract Dependencyと実装の対応、`owns / maps / validates` はTransport上の責務、Error枝は意味変換、破線はFailureの伝播可能性、`terminal observation` はCQ Execution終端の観測を表す。UseCaseErrorが直接Loggerを呼ぶ図ではない。

### Key Relationships

**Domain Object ↔ HTTP DTO ↔ ViewModel**

これらは異なるBoundaryに属する表現である。

- Domain Object：Context内で共有する標準的なConcept Meaning
- HTTP DTO：Transport Boundaryにおける外部表現
- ViewModel：UI目的に適した表現

通信境界ではZodによるRequest / Response検証を行い、Context Infrastructureが必要なDomain / Application表現へのMappingを所有する。

**Repository Error ↔ UseCaseError ↔ UiError**

ErrorはLayer間で意味を変換し得るが、UiErrorへの最終変換直前までは元のFailureへ辿れることを基本とする。

UseCaseは下位ErrorをConcrete UseCaseErrorとして解釈し、元のErrorを`cause`に保持する。PresentationではUseCaseError等からUiErrorへ変換し、安全なメッセージ表現を提供する。UiError自体をLoggingの主体にしない。

**Error Meaning ↔ Logging**

UseCaseやRepositoryのError変換と、実際にログ出力する責務は別である。

Query / Command ExecutionはFailureをReactive Stateへ受け止める終端で観測し、ExecutionLoggerはCQ実行固有の観測語彙、Loggersは技術的な出力とCause chainの整形を所有する。QueryではNuxt/H3のError wrapperを含めて観測し、CommandではError instanceを不要に再生成しない。

同じFailureを各Layerで重複出力するのではなく、Causeを保ったうえで適切な終端境界で観測する。Executionを経由しない直接UseCase caller等の終端も存在する（詳細は07）。

### Formal Owners

- [05 — Transport and API Boundary](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/05-transport-and-api-boundary.md)
- [06 — Errors and Traceability](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/06-errors-and-traceability.md)
- [07 — Logging and Observability](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/07-logging-and-observability.md)

## 5. Cross-Context Relationships

```mermaid
flowchart TD
    SRC["Source Context (Event example)"]
    CON["Consumer Context"]
    PROVIDER["Provider Context public capability"]
    P["Presentation Composition"]
    UI["Page / Widget"]
    CUC["Consumer UseCase"]
    PORT["Consumer-owned narrow Port"]
    ADAPTER["Adapter"]
    SERVER["Source operation completed"]
    EV["Application / Domain Event (candidate)"]
    OBS["Observability Adapter"]
    TECH["Technical Observation"]
    TARGET["Other Context public operation (e.g. Analytics Tracking)"]

    SRC -->|"UI state when composed"| P
    CON -->|"UI state when composed"| P
    P -->|"combines executions"| UI
    UI -->|"may invoke purpose-specific operation"| TARGET

    CON -->|"owns"| CUC
    CUC -->|"synchronous contract dependency"| PORT
    PORT -->|"implemented by"| ADAPTER
    ADAPTER -->|"calls public capability"| PROVIDER

    SRC -->|"may complete"| SERVER
    SERVER -.->|"possible publication point"| EV
    EV -.->|"independent reaction candidate"| CON

    SRC -.->|"terminal technical observation"| OBS
    CON -.->|"terminal technical observation"| OBS
    OBS -->|"reports"| TECH
```

この図はContext間で成立し得る代表関係を示す。`owns / contract dependency / implemented by / calls` は同期的なApplication依存、`UI state when composed` と `may invoke purpose-specific operation` はUI側の異なるComposition（状態参照と目的別Operation呼出し）、破線は独立反応の候補や技術観測を表す。Source ContextとProvider Contextは例ごとの役割であり同一Contextを要求しない。特定のEvent PublisherやImport Graph、Operationの保存とEvent発行のAtomicity、Delivery保証を確定しない。

### Key Relationships

**Context間連携 ↔ UI Composition**

複数ContextのStateを同じPage / Widgetへ表示するだけなら、Presentationが各Executionを組み合わせればよい。

**UI CompositionはStateの組み合わせに限らない。** UIが一方のContextのAction/Command Completionを知っていて、別Contextの目的別Operationを呼ぶ意味がある場合、Page / Widget / PageModel等の外側のCompositionからその公開APIを呼べる。例えばUIがPlan保存成功を観測してAnalyticsのTrackingへ明示的に通知する。これはTravelPlanner UseCaseからAnalyticsをimportすることでも、Application Eventをpublishすることでもない。

```ts
// PR #83 の概念例。公開APIの形は採用済みだが、保存成功Operationの具体名は未決・未実装。
const tracking = useTracking()

watchCommandExecution(planSaveCommand, {
    onSuccess: (plan) => {
        tracking.planSaveSucceeded({ planId: plan.id })
    },
})
```

`tracking.helpClick(...)` もUI actionから呼ぶ目的別Operationであり、`onHelpClick()` といったUI Action自体とは責務が異なる。`useTracking()` はAnalytics Dependencyの取得入口で、VendorのEvent NameやSender SDKはAnalytics内部に隠す。初回にEventBus・Synchronous Consumer Port・新しいUseCase/Executionを強制しない。

**この直接呼出しは未実装のTracking公開契約がbest-effort / no-throwを満たすことが前提**。同期例外を呼出元へ伝播させず、内部の非同期送信失敗（Promise rejection）も隔離する責務をTracking側が持ち、実装・テストで確認する。`void`という戻り値型だけでは保証できず、UIの各`onSuccess`へ個別の`try/catch`を散在させる趣旨でもない。詳細は[#83 Tracking Planned §5](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/proposal/analytics-context-application-events/docs/architecture/planned/analytics-tracking-context.md#5-tracking-実行と失敗隔離)を参照する。

**Context間連携 ↔ Synchronous Port**

あるOperationに他Contextの能力が同期的に必要な場合、利用側Contextが限定したPort / Policyを所有する。`Consumer UseCase → narrow Port / Policy → Adapter → Provider Contextの公開能力`が依存・呼び出しの代表経路であり、Providerの内部実装への直接依存を意味しない。

**Technical Observation ↔ Observability**

CQ Executionの失敗は、UI側の`onFailure(UiError)`とは別に、元のErrorを持つterminal observation boundaryで扱う。将来の`Observability/kernel/ErrorReporting`はFramework所有のObserver PortへAdapterとして接続する案があるが、まだ実装済みではない。Observer Port（注入された依存への明示通知）とEventBus（購読者登録・配送）は同一の必須Mechanismではない。Sentry等の外部SDKをFramework/TravelPlanner UseCaseに直結させない。

**Context間連携 ↔ Event**

SourceのOperation完了後にConsumer Contextが独立して反応できる場合、Application / Domain Eventが候補となる。図中の発行点は概念上の候補であり、保存確定と発行／配送がAtomicであることも、RetryやIdempotencyが備わることも保証しない。

Eventは同期的な戻り値の代替でも、直接呼び出しを隠す仕組みでもない。

**Application Event ↔ Execution Watcher**

両方とも何かへの反応を扱うが、責務が異なる。

Execution WatcherはUI側のReactive Executionに関する反応を担当する。Cross-Context EventはApplication間の意味的な連携候補である。

特にClient上のCommand成功反応と、Server-sideで権威あるOperationが確定する時点を混同しない。

### Formal Owner

- [08 — Cross-Context Integration](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/08-cross-context-integration.md)

関連するContext / Execution / Observabilityの詳細契約は01・03・07を参照する。

## 6. Important Cross-Document Constraints

このConcept Mapで特に見落としを防ぎたい、複数文書間のRule Relationshipをまとめる。

| 関係するConcept / Rule | 関連文書 | 重要な区別 |
|---|---|---|
| Context ↔ Kernel / Capability | 01・02 | Semantic BoundaryとContext内部の機能分割は別 |
| UseCase ↔ Execution | 02・03 | Application OperationとReactive Lifecycleは別 |
| Execution ↔ Presentation State | 03・04 | Executionの同一意味Stateは二重管理しない |
| Query Data ↔ Form | [03 Query watcher](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/03-cq-usecases-and-execution.md#query-watcherクエリの監視)・[04 Presenter / Form](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/04-presentation-and-ui.md) | Query Snapshotと未保存編集状態は別。onDataUpdatedはSSR / hydrationでも同期し得る |
| Execution ↔ Page / Widget | 03・04・10 | Operation LifecycleとUI Orchestrationを区別 |
| Domain ↔ HTTP DTO ↔ ViewModel | 02・04・05 | Semantic・Transport・UI-purposeの表現を分離 |
| Repository ↔ Error | 02・05・06 | 技術的FailureをRepository/Application Meaningへ変換 |
| UseCaseError ↔ UiError ↔ Logging | [06 Error / Logging](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/06-errors-and-traceability.md#logging-responsibility-is-separateログ出力の責務は分離する)・[07 Execution logging](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/main/docs/architecture/07-logging-and-observability.md#execution-logging-architecture実行状態ログの構造) | 意味変換・安全な表示・終端観測は別。UseCase catchは原則logしない |
| Execution Watcher ↔ Application Event | 03・08 | UI反応とContext間のApplication反応を混同しない |
| Presentation Composition ↔ Cross-Context Integration | 04・08・10 | UIのState組合せと、別Contextの目的別Operationの明示呼出しを含む。UseCase同士の横断依存を当然視しない |
| UI Command Completion ↔ Analytics Tracking | 03・04・08 | `onSuccess`によるUIが観測した成功と、Serverで確定した全事実は別。Tracking OperationはEventBusを必須としない |
| Terminal Error Observation ↔ Observability | 03・06・07・08 | 元のErrorを持つFramework終端観測と`onFailure(UiError)`のUI Reactionを区別。Observer Portは将来案 |

## 7. Worked Navigation — PR #83（UI Tracking / Observability / 後続Event）

現行の [PR #83 — Analytics Tracking](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/83) を利用例とする。当初のServer `TravelPlanCreated` → Analytics購読・集計案は、UI-driven Marketing Trackingという実際の要件を明確にした結果、今回の実装範囲から外れた。**Concept Mapの役割は、最初に思い付いたPatternを固定せず、意味・Ownership・実際の発火点に適した関係を見つけること**である。

### A. 今回採用したUI-driven Tracking（PR #83 実装候補）

```text
TravelPlanner CommandExecution
  → UI / Page / Widget の onSuccess（個別invocation completion）
  → tracking.planSaveSucceeded({ planId })（説明用候補名）
  → Analytics Context / Tracking Kernel
  → Tracking Adapter（GTM / Munchkin等は内部・将来）
```

- `Analytics` は目的別Tracking語彙、ProviderごとのEvent Name/Mapping、Consent・Privacyを所有する。`Analytics/kernel/Tracking` の内部にすべてのClean Architecture層やCQ Executionを強制しない（§2）。
- UIが操作の発生・Clientで確認したCommand成功を知っているため、**UI Compositionが他Contextの公開Operationを呼ぶ**（§3・§5）。TravelPlannerのDomain/UseCaseへAnalytics具象依存を作らない。
- **採用済みなのは**`const tracking = useTracking()` → `tracking.<purposeOperation>(...)`というConcept-ownedな公開API形式。`tracking.helpClick(...)`は例示する計測対象、`tracking.planSaveSucceeded(...)`は保存成功の**説明用候補名**であり、実際のCreate/Saveに対して`planCreateSucceeded`等のどの名前を使うかは[#83 Planned §4](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/proposal/analytics-context-application-events/docs/architecture/planned/analytics-tracking-context.md#4-公開-api-は目的別trackinghelpclick-を採用)に従い実装時に決める。単独`trackHelpClick(...)`やgeneric Event Type + Vendor Event Nameは初回採用しない。外部SDKやEventBusを今回のTrackingで必須としない。
- Clientが成功Responseを観測した事実はServerで確定した**全Operation**と同義ではない。`onSuccess`はinvocation-specificで、`status`のaggregate状態を成功Event代わりに扱わない。
- Tracking失敗で元のCommand Completion、Toast、Navigationを壊さないため、**Tracking側の公開Operation / Adapterがbest-effort / no-throwを守り、同期throwと非同期のPromise rejectionを隔離することが実装・テストの前提（現時点では未実装）**。識別子を受け取ることと外部送信可能なPayloadを認めることは別。

### B. Observability: 同じ「通知」でも別のOwnership（設計のみ）

```text
CQ Execution terminal failure（original Error）
  → Framework-owned Observation Port（将来案）
  → Observability / ErrorReporting Adapter（将来案）
  → Sentry等のProvider（将来）
```

`onFailure(UiError)`はToast等のUI Reactionであり、汎用Sentry連携の主要入口にしない。FrameworkはObservability具象を知らず、Observability Adapterが公開Portを実装する。Observer PortとEventBusの意味、No-throw、SSR Scope、外部情報開示を区別する。**この経路はPR #83では実装しない。**

### C. Server-side Application Event: 別の要件が出た場合

```text
Server Operation committed
  → Source Context-owned TravelPlanCreated（将来の候補）
  → Integration / Delivery（未決）
  → Independent Consumer（将来）
```

Serverで確定した全業務事実を別Consumerへ独立配送する要件が出て初めてPublisher/Subscription/Idempotency/Retry/Outboxを評価する。公開Eventの意味は発行元Contextが所有し、Consumerがいるからといってglobal `shared/`へ移す必要はない。このEvent方式の採否・Delivery保証はまだ決めない。

**横断的な反例（B/Cの理解にも有用）：** ServerでPlan保存が確定した後、Response Schema検証に失敗し、Client Commandが`Unexpected`なFailureとなることはあり得る。`Client Command failure ≠ Serverでの保存未確定`。03のCommand lifecycle、05のResponse検証、06のErrorと再送不確実性、08のEventの意味を合わせて読む。この例は実装済みの障害報告でも、Event配送の保証でもない。

Mapは経路の候補を比較する補助であり、上記の採用・未決・将来案の正本はPR #83のPlannedと各Formal Ownerにある。新しいFrameworkやContext連携手段をこのMapだけで導入しない。

## 8. Evaluation

今回のConcept Mapは次の観点で評価する。

- 複数Formal Ownerにまたがる関連Conceptへ到達できるか。
- 個別文書だけでは分かりにくい制約・責務の関係を明確にできたか。
- 概念間の関係と実際のコード依存を混同させないか。
- 正式Ruleの複製・不整合を生まないか。
- すでに存在する文書間リンクやArchitecture Motivationに対して追加価値があるか。
- Mapの存在が不要なReadや判断コストを増やしていないか。

**採用条件は図を作れたことではなく、複数Formal Owner間の関係を正確に理解する助けになったこととする。** PR #83でまず実際に使い、実装とReviewで見つかった誤解、不要なEventBus等の過剰抽象、Context依存、SSR/Privacy/失敗隔離の抜け漏れを具体的な判断・差分に紐付けて記録する。消費量・時間の導入前後比較を必須条件にせず、良い実装も不備もMap単独の因果的な効果とは断定しない。

このMapは任意の補助資料であり、Rootから必ず経由する中間層にはしない。