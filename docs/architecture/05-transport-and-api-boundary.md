# Transport and API Boundary（通信とAPI境界）

通信 / Transport の詳細を UI / UseCase から分離し、Domain / Application representation と HTTP DTO を同一視しない。

```text
UI
→ UseCase
→ Repository / Context Infrastructure
→ HttpApiClient
→ $fetch
```

代表的な data flow:

```text
Domain / Application Value
→ Request Mapper
→ Request Zod Schema
→ HTTP
→ Response Zod Schema
→ Response Mapper
→ Domain / Application Value
```

## Infrastructure I/O（インフラストラクチャの入出力）

Infrastructure は Promise ベースの I/O を使用する。

```text
$fetch
$api
HttpApiClient
```

Repository / Infrastructure 内で `useFetch` / `useAsyncData` を使わない。Nuxt AsyncData ライフサイクル は QueryExecution が所有する。

## Domain / Application / Presentation and transport shapes（ドメイン / アプリケーション / プレゼンテーションと通信形式）

次を直接流用しない。

```text
Domain Object
≠ HTTP DTO
≠ 生の API Response
≠ UI ViewModel
```

HTTP Response は 通信境界 で Zod parse した後、できるだけ早く必要な Domain / Application representation へ変換し、transport 語彙 を閉じ込める。

```text
canonical Domain concept がある
HTTP Response
→ Zod parse
→ Domain Object
→ Repository / QueryUseCase
→ QueryExecution
→ Presentation

Query-specific projection がある
HTTP Response
→ Zod parse
→ Application Query Output
→ QueryUseCase
→ QueryExecution
→ Presentation
```

## `HttpApiClient`（HTTP 通信機構）

汎用的な HTTP 通信の仕組み。

```text
HttpApiClient
→ $fetch abstraction
→ Request の検証
→ HTTP request
→ Response の検証
→ HTTP / Schema Error normalization
```

Domain / Application 上の意味を持たない技術的な仕組みとして `support/Http/` が その責務を持つ。

現在の代表構成:

```text
app/support/Http/
├─ HttpApiClient.ts
├─ HttpErrors.ts
├─ HttpMethod.ts
├─ HttpStatus.ts
├─ createHttpApiClient.ts
└─ errors/
   ├─ ApiError.ts
   ├─ HttpApiError.ts
   ├─ ApiRequestSchemaContractError.ts
   └─ ApiResponseSchemaContractError.ts
```

`HttpStatus` は意味を持って参照する status の Named Constant Set であり、外部 response の exhaustive type ではない。Unknown status を保持できるよう、技術的 Error 側の status は `number | undefined` としてよい。

## Request / Response Schema ownership（リクエスト / レスポンススキーマの責務）

Schema 自体は `HttpApiClient` が所有しない。

```text
何を validation するか
→ Context Infrastructure / Transport Schema

いつ validation するか
→ HttpApiClient
```

Client-side Context Infrastructure の Request / Response Schema は、その Context の `infrastructure/schemas/` に置く。

Zod を使うという理由だけで `support/` / `framework/` へ移さない。

Architecture / Domain 上の意味 を持たない 汎用的な Zod helper は `support/` に置ける。

## Request validation（リクエストの検証）

Request の検証 は HTTP request より前に行う。

Schema violation 時は request を送信しない。

Zod transform / coercion を使う場合、parse 結果 を実際の request body として送信する。

```text
request candidate
→ requestSchema.parse(...)
→ validated / normalized request body
→ HTTP request
```

## Response validation（レスポンスの検証）

HTTP response は 外部値 として扱い、Response Schema がある場合は値を返す前に parse する。

```text
HTTP Response
→ responseSchema.parse(...)
→ validated response
→ Mapper / Context Infrastructure
```

現在の schema は 同期的 なので `.parse()` を使用する。非同期 refinement / transform を採用する 具体的な必要性 が出た場合は `.parseAsync()` への変更を 検証の実行方式 と合わせて設計する。先回りで 非同期抽象 を作らない。

## Mapper ownership（マッパーの責務）

通信 / 永続化表現 と Domain / Application value の マッピングは Context Infrastructure が所有する。

汎用的な `Mapper<S, D>` フレームワーク を先に作らない。

## Configured API connections（接続先ごとのAPIクライアント構成）

`HttpApiClient` は 汎用的な仕組み。

接続先固有の base URL、認証情報の方針、認証 header、trace header、Error envelope 等が 具体的な契約 になった場合は 接続先設定済みの connection Concept を分ける。

```text
HttpApiClient
= generic HTTP + Zod + Error normalization

BackendApiClient
= Backend API 向け 接続先設定済みの connection

NuxtServerApiClient
= Nuxt / Nitro Server API 向け 接続先設定済みの connection
```

現在の Nuxt app / request スコープ に適応する 取得操作 には `useXxx` 命名 を利用できる。

```ts
const backendApiClient = useBackendApiClient()
```

`useXxx()` は同一の instance を返すことを意味しない。現在の実行環境 / provider / request スコープに適応する操作であることを表す。

## SSR credential forwarding（SSRでの認証情報引き継ぎ）

現在のリクエストの認証情報を、モジュールスコープで共有されるクライアントに保持しない。

```text
Nuxt / request-aware composition
→ required cookie / session / auth / trace information
→ 明示的な転送方針
→ configured HttpApiClient
```

受信 header を外部 backend へ一括転送しない。その 送信先 へ送信してよい cookie / session / authorization / trace metadata を明示的に選ぶ。

Nuxt 内部 API へ SSR request context を引き継ぐ場合は `useRequestFetch()` 等を 候補とし、具体 requirement が出た時点で 接続先設定済みの transport を設計する。

## Nitro server boundary（Nitroサーバー境界）

Nitro server の request 受信 / response 送信 schema は サーバー境界 が所有する。

```text
server/api/**
```

endpoint 固有 で小さい schema は endpoint に co-locate してよい。Server 内で再利用される場合は サーバー側の用途に基づく schema モジュール へ分離する。

Client Context の `infrastructure/schemas/` を Nitro server から直接 import して schema sharing しない。

クライアント / サーバー の両方が同一 schema モジュール に依存する必要が実証された場合のみ、実行環境に依存しない通信契約 として別途 Architecture Decision を行う。

## Technical API errors（API境界の技術的エラー）

HTTP / API Boundary の Domain に依存しない failure は native `Error` を基底とする 技術的な Error 階層 で扱う。

```text
Error
└─ ApiError
   ├─ HttpApiError
   ├─ ApiRequestSchemaContractError
   └─ ApiResponseSchemaContractError
```

`ApiError` は `AppError` ではない。

Context Infrastructure が 技術的な failure を Application 上の意味 へ解釈した時点で 具体的な Infrastructure / Repository Error へ変換し、元の技術的な failure を `cause` に保持する。

```text
HttpApiError(404)
→ TravelPlanRepositoryError.NotFound

ApiResponseSchemaContractError
→ TravelPlanRepositoryError.InvalidResponse
```

詳細は [Errors and Traceability](06-errors-and-traceability.md) を参照。

## Place / Visit の HTTP 契約

Client の Place / TravelPlan Infrastructure と Server の `http/schemas/` が、それぞれ独立した
Zod Schema で ingress / egress を検証する。Client Domain / Schema を Server から import しない。

| API | 成功値 | 失敗 |
| --- | --- | --- |
| GET /api/places | 200 `{ id, name, locality }[]` | 不正な collection raw path は400 |
| GET /api/travel-plans/:id/visits | 200 `{ place_id }[]`、既存 Plan の未登録は `[]` | 未知 Plan は404 |
| POST /api/travel-plans/:id/visits | body `{ place_id }`、新規201 `{ place_id }` | 同一組409、未知 Plan / Place 404、body schema 不正422 |
| DELETE /api/travel-plans/:id/visits/:placeId | 204（body なし）、既存 Plan / Place の未登録関係も成功 | 未知 Plan / Place 404、不正な両 URL ID / raw path 400 |

Visit endpoint は元の raw pathname 全体を照合して ID segment を一度だけ decode し、
不正な URL ID / handler に到達した別 raw path を400で拒否する。
Router が endpoint に対応付けない URL は404となり、既存 Plan や別 endpoint へ alias させない。
削除用 member endpoint も専用 guard で両 ID を検証する。既存 Plan 用 `getTravelPlanRouteId()` の完全一致 guard は緩めない。
Server error は安全な code / message / traceId のみを返し、内部 cause は process log に残す。

Visit response は URL context の検証済み Plan ID と PlaceId.parse の結果から Domain relation に戻す。
追加 response が要求と異なる Place を返した場合は InvalidResponse とし、成功として公開しない。
重複を成功へ変換せず、各 Command invocation の完了を既存 Execution の semantics で通知する。

## Planned: API Value Semantics and Schema DSL（策定予定：API利用値規定とスキーマDSL）

`undefined` / `null` / 省略 / 空値 の 意味規則と、Zod 上の薄い Schema DSL はまだ策定中。

- [API Value Semantics](planned/api-value-semantics.md)
- [API Schema DSL](planned/api-schema-dsl.md)

この2つを 現在の仕様 として先取りしない。

## TravelPlan の operation ごとの HTTP 契約

| Operation | Body と意味 |
| --- | --- |
| POST collection | 新規作成。ID / Draft status は Server が決める。description は省略 / null / string を受理 |
| PUT existing ID | 既存 Plan の6つの Content field 全体を置換。description も required nullable。unknown ID は404、upsert しない |
| PATCH existing ID | strict title-only Rename。旧 Full Edit body や description 等の余分な field は拒否 |

PUT の description null は明示的な値なし、highlights [] は明示的な空配列であり、どちらも有効。
PUT の省略・不正値は422、不正 ID / raw path は400、正形式 unknown ID は404。失敗時に Store は変更しない。
PUT は既存の ID / status を変更せず、POST だけが ID を発行・保存する。全 field と日付順序を Server で検証し、
Client / Server の response Zod validation はそれぞれの boundary に残す。

Domain Content / Application Input の description は optional で、Create は省略も受理する。
Repository の全 Content 更新では description の省略 / undefined をどちらも説明なしとし、
Mapper は必ず JSON body に description: null / string を出力する。旧説明がある場合も、省略で消去する。
Domain / Application の optional と、HTTP PUT の required nullable は異なる boundary の契約として両立する。
Repository の create / update は新規作成と既存値置換の意図を明示するため分離する。
任意 Content の部分更新が必要な場合は別の slice で設計し、現行の strict title-only PATCH を先行して一般化しない。
現在の prototype は version / ETag / If-Match を持たないため、Form 取得後の他者変更を PUT が上書きし得る。
競合検出は今後 Server の永続化・version 契約で設計し、CommandExecution へ代替の順序保証を追加しない。
