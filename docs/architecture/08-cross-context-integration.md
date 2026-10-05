# Cross-Context Integration（コンテキスト間連携）

Context 同士を直接依存させることを基本形にせず、**依存関係 の意味**に応じて接続方法を選ぶ。

```text
UI 上で複数 Context の State を組み合わせる
→ Presentation で複数 Execution を組み合わせる

Application Operation の成立に他 Context の能力が同期的に必要
→ Consumer-owned Port / Adapter

Operation 完了後に他 Context が独立して反応する
→ Application / Domain Event

ログ / trace / metrics
→ 技術的な観測点 / Adapter
```

Context 間連携を一律に Event や UI 構成 に寄せない。

## Presentation composition（プレゼンテーションでの組み合わせ）

複数 Context の State を同じ Page / Widget で表示・利用するだけなら、Context 依存関係 を Application layer に作らず Presentation がそれぞれの Execution を組み合わせる する。

```text
TravelPlan QueryExecution
Auth State / Execution
        ↓
Page / PageModel / Widget
```

「UI が両方を必要とする」だけで Context A → Context B 依存関係 を作らない。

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

## Candidate Contexts（将来候補のコンテキスト）

### Analytics Context（分析コンテキスト）

マーケティング / プロダクト分析 を扱う Application 上の意味 が成立した場合に独立 Context として扱う。

```text
Analytics
├─ Marketing Analytics
├─ Event Tracking
└─ Product Usage Tracking
```

Vendor API を UI から直接呼ぶ形にはしない。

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
