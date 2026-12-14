# Logging and Observability（ログ出力と可観測性）

ログ出力は Error の意味変換と分離する。

主な Error の観測点は、Error を Reactive State / Response / result / UI 処理 へ受け止めて通常の 伝播 を終える **終端境界**。

```text
Repository catch
→ meaning conversion
→ cause preservation
→ 原則 log しない

UseCase catch
→ meaning conversion
→ cause preservation
→ 原則 log しない

CQ Execution
→ Error を Execution State へ吸収
→ terminal observation

UseCase の直接呼び出し元
→ caller が catch して処理を終える
→ terminal observation
```

## Execution logging architecture（実行状態ログの構造）

CQ Execution 固有の event 語彙 は `ExecutionLogger`、技術的な出力 / 整形 は `support/Loggers` が所有する。

```text
createQueryExecution
createCommandExecution
watchQueryExecution
watchCommandExecution
        ↓
framework/cq-execution/shared/ExecutionLogger
        ↓
support/Logging/Loggers
```

### `ExecutionLogger`（CQ実行固有のログ出力）

所有するもの:

```text
Query / Command の何をイベントとするか
error / debug level
boundary
UseCase display name
Query key
internal Command invocationId
イベント名 / metadata vocabulary
```

代表 API:

```ts
ExecutionLogger.queryFailed(error, useCase, key)
ExecutionLogger.commandFailed(error, useCase, invocationId)
ExecutionLogger.queryReaction(key, reaction)
ExecutionLogger.commandReaction(reaction)
```

### `Loggers`（技術的な出力と整形）

CQ Execution 固有の語彙 を知らない 技術的な仕組み。

所有するもの:

```text
実行環境の判定
出力先 / 有効化
header の整形
Error / stack / cause-chain formatting
1 payload / 1回の出力
best-effort / 例外を投げない
```

UseCase の直接呼び出し元 や サーバー側の終端境界 も同じ 汎用的な trace formatter を再利用できる。

## Terminal failure logging（終端失敗のログ出力）

### Query（クエリ失敗）

```text
QueryUseCase throws original Error
→ createExecutionError(original)
→ Nuxt / H3 wrapper
   cause → original Error
→ ExecutionLogger.queryFailed(wrapper)
→ Loggers.error(wrapper)
→ throw same wrapper
→ AsyncData.error
```

Trusted 完全な trace に Nuxt / H3 wrapper を含めるため、original Error を先に log しない。

### Command（コマンド失敗）

```text
CommandUseCase throws Error
→ ExecutionLogger.commandFailed(same Error)
→ Loggers.error(same Error)
→ settle(failure with same Error)
```

Non-Error throw の場合だけ native Error で wrap し、original value を `cause` に残す。

## Watcher logging（監視反応のログ出力）

Watcher は 失敗 trace の観測点 ではなく、imperative UI 反応 の **dispatch** を確認する debug イベント。

```text
query.watch.dataUpdated
query.watch.failure
command.watch.success
command.watch.failure
```

Watcher failure event で 完全な trace を再出力しない。

```text
終端失敗 log
→ 何が失敗したか

watcher の反応 log
→ Presentation callback dispatch まで到達したか
```

Watcher の debug log は callback 呼び出し直前に出力する。callback の正常完了を意味しない。

Callback が登録されていない 反応 は log しない。

## Direct UseCase caller（ユースケースの直接呼び出し元）

Execution を通さず UseCase を直接呼び、その caller が Error を catch して 伝播 を終える場合、呼び出し元が終端境界。

```ts
try {
  await planUpdateUseCase.execute(...)
}
catch (error) {
  Loggers.error(error, {
    title: 'UseCase execution failed',
    metadata: {
      boundary: 'SomeServerHandler',
      useCase: 'TravelPlanUpdateUseCase',
    },
  })

  // caller-specific failure handling
}
```

直接呼び出し元に `ExecutionLogger.commandFailed()` を流用しない。`boundary: CommandExecution` 等の嘘の Architecture 上の意味 を付けないため。

## Error trace format（エラー追跡情報の形式）

Error instance 自体を Logger へ渡し、cause chain を辿る。

```text
Command execution failed
boundary: CommandExecution
useCase: TravelPlanUpdateUseCase
invocationId: 7
runtime: client

[TravelPlanUpdateUseCaseError]
Failed to update travel plan
    at TravelPlanUpdateUseCase.execute (...)

[TravelPlanRepositoryError]
Failed to persist travel plan
    at TravelPlanHttpApi.update (...)

[HttpApiError]
PATCH /api/travel-plans/123 failed with status 409
    at HttpApiClient.request (...)
```

Formatting 方針:

- 1 failure = 1 formatted payload / 1 出力先 call。
- Error block 内では message と最初の stack frame の間に空行を入れない。
- Error block 同士は1行空ける。
- Native stack header の `ErrorName: message` が重複する場合は frame 部分だけを使う。
- non-Error cause を扱う。
- stack 不在を扱う。
- circular cause chain を検出する。
- 64 entries を超える chain は truncation を明記して打ち切る。
- Diagnostic property getter 自体が throw しても Logger が caller を壊さない。

専用 `ErrorTraceFormatter` 抽象 は現時点では作らない。Formatting が独立 責務 として育った場合に抽出する。

## No-throw invariant（ログ出力が例外を投げない不変条件）

Logging は Application の意味規則 より下位の best-effort な補助的関心事。

```text
Logging failure
× original Error replacement
× Query wrapper replacement
× Command completion suppression
× pending lifecycle change
× watcher callback suppression
× result change
```

`ExecutionLogger` / `Loggers` の 公開操作 は no-throw とする。

## Runtime / sink policy（実行環境 / 出力先方針）

初回実装方針:

```text
server development
→ error ON
→ debug ON

server production
→ error ON
→ debug ON

開発環境のクライアント
→ error ON
→ debug ON

本番環境のクライアント
→ error OFF
→ debug OFF
```

### Server（サーバー）

Development / production とも trusted server console / 出力先 として有効。

- 終端失敗 → 完全な trace
- watcher 反応 → debug イベント / metadata

Production SSR で発火する `query.watch.dataUpdated` / `query.watch.failure` 等も debug output 対象。

初回は `error` / `debug` で別 有効化 方針 を導入しない。Production server の debug volume を制御する 具体的な要件 が出た時点で分離を検討する。

### Development client（開発環境のクライアント）

Browser console へ debugging 用 完全な trace / debug イベント を出力する。

### Production client（本番環境のクライアント）

**この設計の Logger による ブラウザ console logging** を無効にする。

Nuxt / third-party / application 全体の `console.*` を抑止する意味ではない。

Production client では trace / metadata の整形 より前に return し、非公開 stack / message / Query key 等を inspection しない。

## Disclosure policy（情報開示方針）

Execution の識別情報 や Error の metadata は、存在するだけで 本番環境のクライアント / 外部出力先へ安全に送信できる とはみなさない。

特に次を無条件で外部 出力先 へ送らない。

```text
raw Query key
native Error.message
cause
stack
inputs
outputs
HTTP body
```

本番クライアント / 外部テレメトリ が必要になった場合は 明示的に許可された code / traceId / 安全に送信できる context 等だけを送る 設計を別 Vertical Slice として行う。

## Observability（可観測性）

技術的なログ出力の仕組み と Application の可観測性連携 を分ける。

```text
support/Logging
→ 汎用的なローカルログ出力 / 整形の仕組み

Observability Context
→ 何を observe するか
→ Sentry / OpenTelemetry 等の service へどう接続するか
```

Domain / Application UseCase から 監視サービス を直接呼ぶことを基本形にしない。

既存の境界 を 観測点 として利用する。

```text
HTTP boundary
UseCase / Execution lifecycle
Application Event
```

HTTP の応答単位の traceId は `HttpApiTransportResponse` から `HttpResponseMeta` へ伝え、Response Schema / 同期 Mapping failure の cause と関連付ける。既存の Error Translation・Logging が参照できる診断情報であり、全 HTTP request の計測や Client telemetry の追加を意味しない。Header が欠落した場合や非成功応答・本文読み取り failure の制約は [Transport](05-transport-and-api-boundary.md) / [Errors and Traceability](06-errors-and-traceability.md) に従う。

Production client telemetry は現時点では未導入。クライアントだけで発生する failure が サーバー境界 へ到達しない場合、運用側へ自動収集されないことを初回の対象範囲 として受け入れる。

## Deferred candidates（将来候補）

具体的な要件 が出た場合に検討する。

```text
Execution start / success debug log
durationMs
HTTP request / response / failure
traceId / errorId correlation
structured logging
本番環境のクライアント telemetry
Observability provider integration
severity policy for expected / unexpected failures
```

汎用的な仕組み を先回りで追加しない。
