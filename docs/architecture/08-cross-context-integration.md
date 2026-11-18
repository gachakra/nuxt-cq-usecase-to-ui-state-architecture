# Cross-Context Integration（コンテキスト間連携）

Context 同士を直接依存させることを基本形にせず、**依存関係 の意味**に応じて接続方法を選ぶ。

```text
UI 上で複数 Context の State を組み合わせる
→ Presentation で複数 Execution を組み合わせる

UI 操作や Command Completion を別 Context に通知する
→ UI Composition が目的別の公開 Operation を呼ぶ

Application Operation の成立に他 Context の能力が同期的に必要
→ Consumer-owned Port / Adapter

Operation 完了後に他 Context が独立して反応する
→ Application / Domain Event

ログ / trace / metrics
→ 技術的な観測点 / Adapter
```

Context 間連携を一律に Event や UI 構成 に寄せない。

## Presentation composition（プレゼンテーションでの組み合わせ）

複数 Context の State を同じ Page / Widget で表示・利用するだけなら、Context 依存関係 を Application layer に作らず Presentation がそれぞれの Execution を組み合わせる。

```text
TravelPlan QueryExecution
Auth State / Execution
        ↓
Page / PageModel / Widget
```

UI は、自分が観測した操作や個別 Command Completion を契機に、別 Context の目的別 Operation を呼べる。呼び出しは Page / Widget / PageModel 等の Composition が所有し、Context の Domain / UseCase 同士に依存を追加しない。実例は [Analytics Tracking](#analytics-tracking分析対象の記録) を参照。

## Synchronous Application dependency（同期的なアプリケーション依存）

ある Application Operation の成立に、別 Context の能力が同期的に必要なら 利用側が所有する Port / Policy を使う。

```text
Consumer Context UseCase
→ narrow Port / Policy
→ Adapter
→ 提供側 Context の capability
```

Provider Context の 具体実装 / 内部 Domain model へ直接依存しない。

Synchronous 依存関係 を Event の request / response で擬似 RPC 化しない。

## Event-based reaction（イベントによる独立反応）

Operation 完了後に別 Context が独立して反応できる場合は Application / Domain Event を候補とする。

```text
Context A operation completed
→ Event
→ Context B 独立して反応する
```

Event を 同期的な戻り値 の代替や 直接呼び出し 隠蔽のために使わない。

## Auth integration（認証・認可連携）

Authentication / セッション / Authorization を一括して同じ接続方法にしない。

### UI visibility（UIの表示可否）

```text
Presentation
→ Auth / 権限状態 を compose
```

例えば button visibility / navigation availability 等。

### Current actor / Application authorization（現在の主体 / アプリケーション認可）

```text
UseCase
→ 限定された Actor / Permission Port / Policy
```

Application Operation の成立条件として同期的に必要な能力だけを 限定された契約として依存する。

### Server-side enforcement（サーバー側の強制適用）

Server が 最終的な に保証する。

Frontend の 表示可否 / 検証 は UX 改善 であり、server authorization の代替ではない。

## Observability integration（可観測性連携）

Logging / tracing / metrics 等は Domain / Application UseCase から 外部サービス SDK を直接呼ぶ形を基本にしない。

```text
既存の技術境界 / ライフサイクル境界
→ 観測 Adapter
→ Observability service
```

詳細は [Logging and Observability](07-logging-and-observability.md) を参照。

## Analytics Tracking（分析対象の記録）

`Analytics/kernel/Tracking/` は、UI が観測した操作やQuery dataの利用可能性に関する計測語彙と記録方針を所有する。Pageや共通Layoutはsetupで `useTracking()` を取得し、次の目的別Operationを利用する。

| Operation | 記録時点 |
| --- | --- |
| `planCreateRequested()` | 作成フォームの入力・操作可否を検証し、作成 Command を実行する直前 |
| `planCreateSucceeded()` | 作成 Command の個別 invocation の成功を UI が観測した時点 |
| `planCreateVisitAdded()` | 作成 Form へ訪問予定を追加した時点。未保存の編集でありServer保存成功ではない |
| `headerNavigationClicked(destination)` | 共通 Header メニューの「ホーム」「旅行プラン一覧」「場所の一覧」をクリックした時点 |
| `placeListDataObserved()` | 場所一覧Pageで `onDataUpdated` によりClientがQuery dataを観測した時点 |

作成成功の記録は `createCommand.watch({ onSuccess })` に置く。Command の集約 status に依存せず、作成に関するTrackingはSSR・hydration・mount自体では記録しない。クライアントが応答から観測した成功の件数を記録するため、Serverで確定した全作成の件数とは異なり得る。

共通 Header メニューの行き先は `HeaderNavigationDestination` の `Home` / `TravelPlanList` / `PlaceList` から選ぶ。
Tracking は各行き先を別の内部 Event に変換し、Adapter に Event 種別だけを渡す。
GTM 名は `header_home_clicked` / `header_travel_plan_list_clicked` / `header_place_list_clicked` とする。
ブランドロゴと各画面の文脈固有 Link は対象外。記録の単位はクリックで、遷移の成否や到着画面の閲覧数とは区別する。
旧 `place_list_link_clicked` は Plan List 本文にあった Place 導線のクリックを表す。本文導線の廃止以降、新規には記録しない。

場所一覧の `placeListDataObserved()` は `listQuery.watch({ onDataUpdated })` のClient側Reactionで記録する。`onDataUpdated` は `immediate: true` のdata同期hookであり、SSR payloadからhydrateされた既存dataも通知対象となる。再取得時もdataが変化しなければ通知されないため、**API取得成功の回数・ページ表示回数・検索結果閲覧数ではない**。Server側では記録しない。

公開 Operation は best-effort で、Adapter の同期例外と返却された Promise の rejection を Tracking 内部で隔離する。元の Command・Toast・Navigation は記録結果を待たずに進む。

Client plugin は Nuxt `runtimeConfig.public.trackingAdapter` により `in-memory`（既定）または `gtm` を選び、Vue app instance ごとに Tracking を登録する。`NUXT_PUBLIC_TRACKING_ADAPTER` のサンプルは `.env.example` を参照。InMemory Adapter は `Analytics/kernel/Tracking/infrastructure/` に置き、種類別の件数のみを app のメモリに保持する。SSRと未登録clientはno-op。GTM Adapterは同意判定を通過した記録時に限り、既存 `window.dataLayer` を再利用する（未定義ならその時点で生成）。同意がない状態ではGetter/Setterにも触れず、取得・初期化・pushの例外はTrackingのno-throw境界で隔離する。GTM Container Scriptを自動読み込みしない。

GTMへのpushは開発環境で明示的に `NUXT_PUBLIC_TRACKING_GTM_DEMO_CONSENT=true` とした**擬似同意デモ**に限る。既定のfalseとproduction buildでは、`gtm`を選んでもイベントをpushしない。設定値は**実際のユーザー同意ではない**ため、本番で送るには同意管理・GTM Consent Mode・Tag/Triggerを別Sliceとして設計する必要がある。いずれのAdapterにもPlan ID・User ID・フォーム内容を渡さない。

## Candidate Contexts（将来候補のコンテキスト）

### Observability Context（可観測性コンテキスト）

Sentry 等の Error 報告 / trace / metrics / performance 監視 を扱う Context。

```text
Observability
├─ Error Reporting
├─ Tracing
├─ Performance Monitoring
├─ Metrics
└─ Session Replay
```

Sentry だけに Concept を固定せず、必要なら OpenTelemetry 等へ適応できる 意味上の境界 とする。

技術 logger 自体をすべて Observability Context へ移す必要はない。

### Auth Context（認証・認可コンテキスト）

認証 / セッション / 認可に関する Application Operation を扱う。

```text
Auth
├─ Authentication
├─ セッション
└─ Authorization-related Application Operations
```

Application 上の意味 を持つ Auth の関心事 を単なる token utility として `support/` へ置かない。
