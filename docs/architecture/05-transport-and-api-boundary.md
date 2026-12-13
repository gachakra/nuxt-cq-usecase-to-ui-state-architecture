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
├─ HttpApiTransportResponse.ts
├─ HttpErrors.ts
├─ HttpMethod.ts
├─ HttpResponseMeta.ts
├─ HttpResponseMapping.ts
├─ HttpStatus.ts
├─ createHttpApiClient.ts
└─ errors/
   ├─ ApiError.ts
   ├─ HttpApiError.ts
   ├─ ApiRequestSchemaContractError.ts
   ├─ ApiResponseSchemaContractError.ts
   └─ ApiResponseMappingError.ts
```

`HttpStatus` は意味を持って参照する status の Named Constant Set であり、外部 response の exhaustive type ではない。Unknown status を保持できるよう、技術的 Error 側の status は `number | undefined` としてよい。

### Transport response と optional AbortSignal

Transport の正常戻り値は、正常に decode された一つの HTTP 応答を表す `HttpApiTransportResponse` とする。Schema validation の成功を意味しない。

```ts
interface HttpApiTransportResponse {
  readonly body: unknown
  readonly traceId: TraceId | undefined
}
```

Nuxt adapter `createHttpApiClient()` は `$fetch.raw()` から decode 済み body と同一応答の `x-trace-id` Header を取得し、既存 `TraceId.tryParse()` で正規化する。欠落・空・受理不能の場合は undefined。native Response / ofetch の型や全 Header を Client の公開 contract に混ぜず、共有 lastTraceId を保持しない。既存の HTTP status / error payload / retry policy は transport に委ねる。

ofetch の既定 decoder が不正な JSON を文字列として返すときは、その値が Response Schema の検証対象となる。応答本文の読み取り自体が失敗した場合は、transport の rejection を `HttpApiError` の cause として保持する。

### 検証済み Response Data と対応する Meta

`HttpApiClient.request()` は body のみを検証し、正常結果として `WithMeta<SchemaOutput, HttpResponseMeta>` を直接返す。Schema 未指定時は `WithMeta<unknown, HttpResponseMeta>` とし、body の identity は data で維持する。Request は schema.input を受け、parse output を送る。Response Schema 違反は original ZodError と同一応答の traceId を `ApiResponseSchemaContractError` に保持する。

```ts
interface HttpResponseMeta {
  readonly traceId: TraceId | undefined
}
```

汎用 `WithMeta` は [Support / Envelope](01-structure-and-ownership.md) の構造的 Value Contract、`HttpResponseMeta` は Http の応答単位の診断情報である。全 Header / status / native Response を公開しない。meta.traceId は必須項目で、受理可能な Header がなければ undefined。並行 request の結果を共有 mutable state で関連付けない。

HTTP Client の request options と transport options は optional `signal?: AbortSignal` を持つ。呼出し開始時の signal が中断済みなら request validation 前に original signal.reason で拒否する。transport rejection の捕捉時と正常 transport 終了後の response validation 前にも、transport へ渡した同じ signal を確認する。中断済みであれば、その signal の reason で Promise を拒否する。Signal 未指定時は既存契約を維持する。HTTP transport が signal を無視しても、後着結果は中断確認時に拒否する。Server-side operation の停止・未保存・安全な再送を保証しない。

これは HTTP Support の契約であり、QueryExecution / UseCase / Repository port からの signal 接続や Error Translation における cancellation 分類は別 Task。Command に自動的な cancellation を導入しない。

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

HTTP response の同期 Mapping と同一応答の trace を関連付けるため、Context Infrastructure は `HttpResponseMapping.apply(response, mapper)` を使用する。

```ts
const response = await this.apiClient.request(path, { responseSchema })
return HttpResponseMapping.apply(response, TravelPlanMapper.toWithPlaces)
```

- Context が同期 Mapper を選択し、Request mapping は response mapping scope の外に置く。応答 DTO の再構成・その応答の identity / consistency check は同じ scope に含める。
- apply は mapper(response.data) を一度実行し、成功時は mapped value 自体を返す。元の thrown value を変更せず、failure 時は `ApiResponseMappingError` の cause と response.meta.traceId に保持する。任意の mapping failure が InvalidResponse を意味するわけではない。
- 同期 Mapping 用の型制約を設けるが、意図的な widening / assertion まで防ぐ契約ではない。非同期 I/O、独自 retry / cancellation、UseCase orchestration は扱わない。
- 正常時に HTTP metadata を Domain / Application value に混ぜない。Mapping が不要なら response.data を利用し、204 remove は従来どおり void とする。

成功した HTTP mutation の応答再構成に失敗しても、Server の操作が未適用であるとは限らない。Client が自動的な再送を追加する理由にはしない。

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
   ├─ ApiResponseSchemaContractError
   └─ ApiResponseMappingError
```

`ApiError` は `AppError` ではない。

Context Infrastructure が 技術的な failure を Application 上の意味 へ解釈した時点で 具体的な Infrastructure / Repository Error へ変換し、元の技術的な failure を `cause` に保持する。

```text
HttpApiError(404)
→ TravelPlanRepositoryError.NotFound

ApiResponseSchemaContractError
→ TravelPlanRepositoryError.InvalidResponse

ApiResponseMappingError (direct cause: known response reconstruction invariant)
→ Concrete RepositoryError / ReadPortError の既知の分類
```

詳細は [Errors and Traceability](06-errors-and-traceability.md) を参照。

## Place / Visit の HTTP 契約

> **Note:** 以下の個別 Visit GET / POST / DELETE の HTTP status は現行実装を表す。2026-10-25 合意の改修では Detail の個別操作を維持しつつ、Create / Edit に全 Visit を含めて一括保存する。

Client の Place / TravelPlan Infrastructure と Server の `http/schemas/` が、それぞれ独立した
Zod Schema で ingress / egress を検証する。Client Domain / Schema を Server から import しない。

| API | 成功値 | 失敗 |
| --- | --- | --- |
| GET /api/places | 200 `{ id, name, locality, region_id }[]` | 不正な collection raw path は400 |
| GET /api/travel-plans/:id/visits | 200 `{ id, place_id }[]`、既存 Plan の未登録は `[]` | 未知 Plan は404 |
| POST /api/travel-plans/:id/visits | body `{ place_id }`、新規201 `{ id, place_id }` | 同一組409、未知 Plan / Place 404、body schema 不正422 |
| DELETE /api/travel-plans/:id/visits/:visitId | 204（body なし）、同じ Visit ID の削除済み再試行も成功 | 未知 Plan 404、不正な両 URL ID / raw path 400 |

Visit endpoint は元の raw pathname 全体を照合して ID segment を一度だけ decode し、
不正な URL ID / handler に到達した別 raw path を400で拒否する。
Router が endpoint に対応付けない URL は404となり、既存 Plan や別 endpoint へ alias させない。
削除用 member endpoint も専用 guard で両 ID を検証する。既存 Plan 用 `getTravelPlanRouteId()` の完全一致 guard は緩めない。
Server error は安全な code / message / traceId のみを返し、内部 cause は process log に残す。

Visit response は Server 発行 UUID v7 の Visit ID、URL context の検証済み Plan ID、PlaceId.parse の結果から Domain Visit に戻す。削除は Place でなく Visit ID を対象とするため、同じ Place の再追加後に古い削除を再試行しても新しい Visit を消さない。
追加 response が要求と異なる Place を返した場合は InvalidResponse とし、成功として公開しない。
重複を成功へ変換せず、各 Command invocation の完了を既存 Execution の semantics で通知する。

## Budgeting / CostEstimate の HTTP 契約（PR #66）

Client は CostEstimate Repository / BudgetSetting Repository / BudgetQuery の behind boundary で Promise-based HTTP I/O を行う。Server と Client は独立した Zod Schema / Mapper を持ち、Domain / Application Output を DTO として直接共有しない。ID は小文字 canonical UUID v7、raw pathname の形と一度だけの decode を検証する。

| API | 意味 |
| --- | --- |
| GET /api/travel-plans/:id/budget | Plan（現行 Visit の Place 必須）・上限・見積・集計・取得可能な過去関連 Place を返す一つの複合取得 |
| GET /api/travel-plans/:id/budget/limit | Plan の任意上限を取得。設定レコードなしは未設定、Plan 不在は404 |
| PUT /api/travel-plans/:id/budget/limit | required `limit` を設定・変更。`null` は明示解除、省略は不正 |
| GET /api/travel-plans/:id/cost-estimates | その Plan の見積一覧。既存 Plan の0件と Plan 不在404を区別 |
| POST /api/travel-plans/:id/cost-estimates | 名称・金額・任意 `visit_id` を受け新規作成。Visit の所属を検証して Place snapshot を保存 |
| PATCH /api/cost-estimates/:id | 許可した field の型付き変更。省略は維持、`visit_id: null` は関連解除。Plan 所属は変更しない |
| DELETE /api/cost-estimates/:id | 見積を削除。Visit / Place / 他の見積を削除しない |

金額は JPY の非負 safe integer。上限・各金額と、導出合計の overflow を検証する。残額は負になり得る符号付き値。上限未設定の応答は limit / remaining / is_over_budget を null とし、Mapper が Application の undefined に写す。0円は未設定に変換しない。

Visit 関連の新規指定・変更は同じ Plan の有効 Visit に限る。既存の historical association を維持する部分更新では関連 field を省略できる。Visit 削除は見積へ cascade せず、取得時に現在の Visit ID と照合して表示を判断する。過去の Place が取得できない場合は取得不能として扱い、削除済みと断定しない。一方、現行 Visit の必須 Place 欠落は既存 Find の整合性エラーとして失敗させる。

Overview は prototype の同一 process 内で await を挟まず defensive copy と集計を行う取得 snapshot。変更は入力・参照・変更後全体・clone を検証した後に確定し、例外時に部分保存しない。DB / 複数 process の transaction や同時編集の version 検査は未導入。Plan 不在、関連 Visit 不正、入力違反、内部参照不良を区別し、安全な code / message / traceId を返す。内部 cause は Server に残し、Client の具体 Error → UseCaseError → Execution → UiError の境界を維持する。

## Planned: API Value Semantics and Schema DSL（策定予定：API利用値規定とスキーマDSL）

`undefined` / `null` / 省略 / 空値 の 意味規則と、Zod 上の薄い Schema DSL はまだ策定中。

- [API Value Semantics](planned/api-value-semantics.md)
- [API Schema DSL](planned/api-schema-dsl.md)

この2つを 現在の仕様 として先取りしない。


## TravelPlan の operation ごとの HTTP 契約

> **PR #44 の一括保存契約 + PR #66 の Visit ID 導入:** Create / Edit は基本情報と全訪問予定を一括保存する。タイトルのみの PATCH と Detail の個別 Visit endpoint は維持する。

| Operation | Body と意味 |
| --- | --- |
| POST collection | 基本情報 + 必須の `place_ids_to_visit: string[]`。Server が Plan ID を発行し、Visit の `travelPlanId` をすべて同じ ID にする |
| PUT existing ID | 基本情報 + 必須の `visits: { id?: string, place_id: string }[]` による**Visit を含む Plan 全体の置換**。既存 Visit は明示 ID で保持し、ID なしは新規発行。Plan ID は維持。unknown Plan ID は404、upsert しない |
| PATCH existing ID | 従来どおり strict title-only Rename。余分な field を拒否 |
| POST / DELETE visits | Detail から一件の訪問予定を即時変更。同じ Plan の Visit 状態へ反映する |

POST / PUT と Plan Response（List / Find / Create / Update / Rename）は、必須の `destination_region_ids` を選択順の配列として扱う。既知の Region コード1〜9件を重複なく許容する。空、重複、未知コード、Spot ID は POST / PUT で422。Visit は従来の UUID v7 の Spot ID を検証するため、Region コードを含む body も422。Spot の `region_id` と Destination の一致は保存条件に含めない。Place Response の `region_id` は一覧、Find、Budgeting の関連 Place で同じ既知コードを使う。

Create の `place_ids_to_visit`、PUT の `visits` は省略不可で、`[]` は「訪問予定なし / 全削除」を意味する。現行モデルでは重複 PlaceId を Create / PUT の不正入力（422）として拒否する。既存関係への個別 POST は従来の409。形式が正しい未登録 Place は404とし、**いずれの失敗でも Content / Visit とも保存しない**。この重複拒否は将来の複数回訪問を禁止する恒久規則ではない。

Application の Create Input は `placeIdsToVisit: readonly PlaceId[]`、Update Input は `visits: { id?: TravelPlanVisitId; placeId: PlaceId }[]`、成立済み Domain は ID 付き `visits`、Transport は Schema で検証された別の DTO とする。Domain Entity を HTTP DTO として送らない。`description` は Create で省略 / null / string、PUT で required nullable、`highlights: []` は空、PUT の `visits: []` は全 Visit 消去として扱う。

POST / PUT の `start_date` は必須の実在日、`end_date` は必須キーの `YYYY-MM-DD | null` とする。日付文字列の年は Form と同じ 0001–9999 を受け付ける。POST の `null` は帰着日未定の新規登録、PUT の `null` は帰着日の消去を表し、指定された日付は出発日以降とする。キー欠落、空文字、不正日付、逆順は 422。複数 Plan の日程重複は許容する。

Store と Plan Response（List / Find / Create / Update / Rename、および BudgetOverview の入れ子の Plan）も未定を `end_date: null` として保持する。Client Mapper は Domain の `endDate: undefined` と Transport の `end_date: null` を相互変換する。旧 `status` field は Store・HTTP から廃止し、予定期間の分類は日付と基準日から呼出側で導出する。

Server は基本情報、日付順序、PlaceId の形式 / 存在 / 重複を**すべて検証してから**一単位で保存する。DB / Store を複数に分けること自体は許容するが、**一 HTTP Request でも二つの Store 書込は自動的に atomic ではない**。失敗時に一方だけ保存されない具体的な commit / rollback とテストが必要。Client の PUT + 個別 Visit POST / DELETE の逐次複数 Request は採用しない。

Find / List / Create / Update の `TravelPlan` Domain Output は `visits: readonly TravelPlanVisit[]` を持つ。HTTP Response の形は Client / Server 独立 Zod Schema と Mapper で定義し、同じ訪問予定を返す。個別 Visit Command 後の Query refresh と stale Edit による上書きの concurrency は別途 Server-side 契約で扱う。安全な Error payload / cause trace / raw pathname guard を維持する。


現在の prototype は Content / Visit を一つの `StoredTravelPlan` レコードに持たせる。
全入力・参照 Place の検証と保存用・返却用 clone を済ませてから、一回の `Map.set` で確定する。
返却用 clone の例外を故障注入するテストでも、作成・全体置換とも保存前後の全値が不変となる。
`TravelPlanVisitStore` は同じレコードへの facade であり、第二の Relation Map を持たない。
これは同一 process 内の同期保存保証で、DB transaction / 複数 process / 通信結果の保証を意味しない。

基本 Plan response の `visits` は required な `{ id, place_id }[]`（Find は下記の Place 付き専用応答）。親 ID は response 外側の `id` を使って
Mapper が Domain `TravelPlanVisit` へ補う。個別 Visit API と全体 PUT はこの同じ保存値を読む。
既存 Visit ID は同じ Plan / Place の有効 Visit のみ引き継げる。同 Place による暗黙照合・削除 ID の復活・他 Plan / Place への転用は拒否し、失敗時は Content / Visits とも変更しない。古い Edit の PUT は他画面で追加された Visit を除去し得る。一般的な version / precondition は未導入。

### TravelPlan Find の関連 Place 情報（2026-10-27 実装契約）

[Contexts and Domain](02-contexts-and-domain.md#travelplan-findquery-interface-と-domain-拡張) に記載する Domain 拡張を使い、`GET /api/travel-plans/:id` は登録済み Visit と **対応する Place** を同梱する。Client は Find 専用 Response を Zod Schema で検証し、Domain `TravelPlanWithPlaces`（`visits: TravelPlanVisitWithPlace[]`）に適応する。

- `TravelPlanResponseSchema` は List / Create / PUT / PATCH の基本応答として `visits: { id, place_id }[]` を保持する。GET Find 専用の `TravelPlanFindResponseSchema` は `visits: { id, place_id, place: { id, name, locality, region_id } }[]` を必須とする。Server / Client は独立した Schema を持つ。
- Find に必要な Place 情報は専用の GET Response / Server・Client Schema で表現し、Create / Update / Rename / List の Response に一律追加しない。HTTP DTO と Domain Entity を同じ型として流用せず、Client Mapper が `visit.placeId` / `visit.place.id` を一致させて整合性を扱う。
- Select の全追加候補は別 `GET /api/places` / `PlaceListUseCase`（**A：Detail + PlaceList**）。PlaceList の失敗で、Detail Find から取得した登録済み Visit を消さない。
- `TravelPlanWithPlaces` の必須 `place` を補完できないときは欠落 Visit を黙って削除・無視しない。Server 欠落は保存済み参照の整合性 failure として HTTP 500 / `TRAVEL_PLAN_VISIT_PLACE_MISSING` を返す。Plan 不在の404 / `TRAVEL_PLAN_NOT_FOUND` とは区別する。内部の Plan / Place ID は Server log の cause に残し、応答は安全な文言・code・traceId のみ。Repository の既存5xx分類と Find UseCase は Unavailable に変換し、cause / trace を保持する。Client の Place ID 不一致は DomainInvariantError を cause とする InvalidResponse。`Partial Place` / `place?: Place` を自動採用しない。
- HTTP DTO は Domain / Application の型と独立した Transport Contract とする。Application 固有の Projection を返す場合も、Domain Repository → Application Output の逆依存は避ける。
