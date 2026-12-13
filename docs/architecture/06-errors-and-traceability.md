# Errors and Traceability（エラーと追跡可能性）

Error は 境界ごとに意味を変換してよいが、UiError 直前までは 元の failure まで辿れる 追跡可能性 を失わない。

## Architecture-level Error vocabulary（アーキテクチャ共通のエラー語彙）

Architecture 全体の契約 は `app/framework/error/` が所有する。

```text
Error
└─ AppError
   ├─ UseCaseError             # nominally distinct from RepositoryError
   ├─ RepositoryError          # Framework-owned base contract
   ├─ ReadPortError            # Application Read Port boundary
   ├─ UiError
   └─ Concrete Application-defined Error
```

`AppError` は native `Error` を直接継承し、native `message` / `cause` / `stack` の意味規則 と、Application Error に共通する 任意の `code` / `traceId` 形式 を持つ。

Application-defined Error は `AppError` を継承し、`instanceof AppError` で識別可能にする。


### Framework と Context の Error Ownership

`AppError` / `UseCaseError` / `UiError` は CQ UseCase 契約・Execution と一貫した Error Handling をライブラリとして提供するため **`framework/error/` に維持する**。ただし、Repository / Domain 固有の失敗意味を Framework が所有するわけではない。

PR #44 では `app/contexts/TravelPlanner/shared/errors/DomainInvariantError.ts` を**実験的な Context 共有 Error** として導入する。具体的な `TravelPlanInvariantError` は `kernel/TravelPlan/domain/errors/` に置き、`TravelPlanInvariantErrorCode` と対応する内部診断 Message を同じファイルで所有する。Entity は違反の判定と Error 発生だけを担い、UseCaseError は Entity file ではなく具体的な Error file を参照する。`AppError` を継承し、親 Visit ID 不一致・現在の重複制約を判定するのは `TravelPlan` Domain、原因の Application Meaning への変換は Concrete `XxxUseCaseError.from()` が担当する。元 Error の `cause` を保ち、ユーザー入力の重複と内部的な親 ID 不一致を機械的に同じ UI failure にしない。必要なら安定した違反識別情報を Domain が提供し、message 文字列の解析による分岐は避ける。Shared Error を作っても Domain Rule を Framework へ移さない。

`RepositoryError` 基底型は `app/framework/error/RepositoryError.ts` に配置する。下位 failure の `cause` / `traceId` の継承と、Repository Errorとしての型契約だけを所有する。具体的な `TravelPlanRepositoryError`、`TravelPlanVisitRepositoryError`、`PlaceRepositoryError` はContext Infrastructureに留まり、個別のcodeと `from(error)`によるHTTP / Schema意味変換を所有する。Repository Portの存在や配置をFrameworkに強制しない。`TraceId`自体はError専用ではなく、`support/Tracing/TraceId.ts` に維持する。

## Application Error vs technical Error（アプリケーションエラーと技術的エラー）

`AppError` hierarchy の対象は Domain / Application / Context Infrastructure 等で **Application 上の意味** を持つ Error。

一方、`support/` の domain-agnostic 技術的な failure は native `Error` を直接継承してよい。

```text
support/Http/ApiError
support technical Error
```

技術的 Error を Context の Error へ変換するときに 元の failure を `cause` に保持する。

```text
FetchError
→ HttpApiError
→ TravelPlanRepositoryError
→ TravelPlanUpdateUseCaseError
→ UiError
```

## Meaning conversion ownership（意味変換の責務）

Repository / Context Infrastructure は 技術的な仕組みに固有の failure を Context / Repository 上の意味 へ変換する。

UseCase は 下位の Error を必ず catch し、Application Operation として意味のある 具体的な UseCaseError へ変換する。単純な変換のみの catch は原則として `@UseCaseErrorTranslation(ConcreteUseCaseError.from)` に委譲する。Error の意味分類は引き続き Concrete Error が所有する。

汎用的な `toUseCaseError(error)` 一箇所に Application 上の意味規則 を集約しない。

具体的な Error が 下位の Error を解釈し、必要なら concept が所有する Factory を持つ。

```ts
TravelPlanUpdateUseCaseError.from(error)
```

UseCase Error は原則として `usecases/errors/` に置く。同じ Application 上の意味 を複数 UseCase が共有する場合は 共有 Error にしてよい。

TravelPlan の Create / Update / Rename / Find / List は `TravelPlanUseCaseErrorDefinitions` の code / 文言を参照する。
共通の入力不正・対象なし・競合・取得データ不正の定義を共有し、各操作の failure 文言は区別する。
各 operation の Error class と `from()` が原因の分類を所有し、共有定義に変換処理を集約しない。
cause / traceId は発生ごとの Error instance が保持する。

Create / Update / Rename の不正 Response は `Unexpected` に分類する。元の Repository / transport failure は
cause に保持する。`Unexpected` は Server で変更が未適用であることや、再送の安全性を保証しない。
Find / List の不正 Response は取得データの不正を表す既存の `InvalidData` 分類を維持する。

TravelPlanTitle.parse は trim 後の1〜80文字に違反した場合、`TravelPlanInvariantErrorCode.InvalidTitleLength` を持つ `TravelPlanInvariantError` を投げる。Create / Rename / Update が直接受けたこの invariant は既存の InvalidTitle として扱う。同じ Error が HTTP response reconstruction で発生した場合は Mapping Error → Repository Error の段階を経由するため、入力不正に分類しない。任意の RangeError を Title 不備と推定しない。

## Error変換のMethod Decorator（Framework / 標準適用）

`app/framework/error/` に `UseCaseErrorTranslation` / `RepositoryErrorTranslation` / `ReadPortErrorTranslation` を置き、
それぞれ変換関数の戻り値を `UseCaseError` / `RepositoryError` / `ReadPortError` に制限する。
`ReadPortError` は独立した Application Read Port の失敗を示す型契約であり、Domain Repository や UseCase の Error と区別する。既存の `BudgetQueryError` はこれを継承し、code・cause・traceId・分類は従来どおり Context が所有する。
共通の `internal/ErrorTranslation` は変換元`unknown`・変換先`AppError` の範囲で、
同期throwと通常のasync methodのPromise rejectionを捕捉し、指定された`from(error)`を呼ぶのみ。
HTTP/Domain/Applicationの分類・cause/trace構築を行う汎用Converterではない。

```ts
@UseCaseErrorTranslation(TravelPlanFindUseCaseError.from)
public async execute(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
  return this.repository.find(id)
}

@RepositoryErrorTranslation(TravelPlanRepositoryError.from)
public async find(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
  // validated HTTP Request とDomainへの変換
}
```

`UseCaseError` / `RepositoryError` / `ReadPortError` の base class は**それぞれ異なる private declare brand**を持つ。
これによって、Decoratorに指定するfrom関数の型取り違えをコンパイル時に検出できる。
brandはRuntimeフィールドを生成せず、既存の`instanceof`/cause/traceIdの意味を変えない。
ただしDecoratorを付けたmethodが正しいArchitecture Layerに置かれているかは型では保証できない。

このMechanismは標準TypeScript Method Decorator（legacy experimentalDecoratorsではない）を使う。
Nuxt 4.6.2 は `experimental.decorators: true` で Vite Client / SSR と Nitro 向け
Decorator Lowering を有効化する。Nuxt 公式が指定する Babel Plugin
`@babel/plugin-proposal-decorators` と `@babel/plugin-syntax-jsx` を開発依存に追加する。
独立した `vitest.config.ts` は Nuxt 設定を継承しないため、
Vite 8 が推奨する `@rolldown/plugin-babel` を明示して
TC39 Stage 3 の `version: '2023-11'` を同じく適用する。
Vite 8 の Oxc 単独では native Decorator の Lowering が未対応のため、
型チェックとBuild成功だけを Runtime 検証の代わりにしない。
Test / Server / Client / Nitro が実行可能なJSを生成すること、HTTP結果を検証する。
通常の`async` methodが返すnative Promiseを対象とし、独自Thenable等へ適用する汎用Interceptorではない。
PR #109 では `TravelPlanFindUseCase.execute()` と `TravelPlanHttpApi.find()` で標準 Decorator の Vertical Slice を検証した。後続では、現行 TravelPlanner の全 CQ UseCase（14件）と全 HTTP Adapter（5 class・16 operation）へ適用する。単純な `catch (error) { throw ConcreteError.from(error) }` を標準 Decorator へ置き換え、既存の入力検証・HTTP・Mapper・Error converter は保持する。

- UseCase の execute は `@UseCaseErrorTranslation(ConcreteUseCaseError.from)`、Domain Repository adapter の公開 operation は `@RepositoryErrorTranslation(ConcreteRepositoryError.from)` を原則とする。
- Application Read Port の operation は `@ReadPortErrorTranslation(ConcreteReadPortError.from)` を使用する。`BudgetHttpApi.find()` / `setLimit()` は Repository、`findOverview()` は Application Read Port であり、同一 class でも変換先の型・意味を区別する。
- recovery、部分的な catch 範囲、複数段階の変換、cleanup 等の独立した責務がある場合は必要な明示的 try-catch を維持する。内部 helper や provider、異なる契約の Tracking adapter、Server/support の technical error handling へ機械的に波及させない。内部 `ErrorTranslation` を Context から直接利用しない。
- 同期入力検証と Promise rejection の双方が既存 converter に届くこと、正常値・引数・this・cause/traceId・Error identity policy の維持、型の取り違え、Format / Typecheck / 全 Test / Build / Runtime を検証する。
元のErrorの変換・二重wrapを抑止するかどうかも、各Concrete `from(error)` の既存Policyに従う。

## Cause preservation（原因の保持）

UiError へ変換する直前までは 元の failure へ辿れることを基本とする。

```text
UseCaseError
  cause → RepositoryError
    cause → ApiError
      cause → native / transport Error
```

同一 process 内では `cause` chain / stack を利用する。

Error を意味変換するときに message だけを copy して original Error の同一性 / cause の連鎖 を失わない。

## CommandExecution Error semantics（コマンド実行状態のエラーセマンティクス）

CommandExecution は UseCase が throw した `Error` instance を Presentation 変換 せず保持する。

```text
CommandUseCase throws Error
→ same Error instance
→ CommandExecution.error / failure completion
```

JavaScript は Error 以外の値 も throw できるため、その場合だけ native Error で wrap して 元の throw 値 を `cause` に保持する。

```text
non-Error throw
→ new Error(..., { cause: thrownValue })
```

## QueryExecution Error semantics（クエリ実行状態のエラーセマンティクス）

QueryExecution は Nuxt AsyncData を利用するため、handler rejection が Nuxt / H3 正規化境界 を通る。

具体的な UseCaseError class の同一性 が `QueryExecution.error` にそのまま保持されることを 公開契約 にしない。

Query boundary では 同一実行環境での診断情報 と SSR / hydration 境界 を分離する。

```text
same runtime diagnostics
original UseCaseError / Error
→ normalized Error.cause

SSR / hydration 境界
ブラウザへ公開可能な UseCaseError の一部
→ normalized Error.data
```

Query failure は wrapper を先に生成し、same wrapper を logging と throw の両方に使う。

```text
original Error
→ createExecutionError(original)
→ Nuxt / H3 wrapper
   cause → original Error
→ log wrapper
→ throw same wrapper
→ AsyncData.error
```

## Browser-safe UseCaseError payload（ブラウザ公開可能なユースケースエラーデータ）

`AppError` 全体を Browser に公開可能な とみなさない。

`UseCaseError` は UI / ブラウザ境界 へ公開され得る Application Error として、次の 一部をブラウザ公開可能であることを不変条件 とする。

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

Query の `error.data` へは Browser に公開可能な subset だけを serialize 可能な payload として格納する。

予期しない Error の 内部 message / stack / cause / 任意 metadata を browser payload へ入れない。

## UiError（UI向けエラー）

Presentation 境界 では `UiError.from(error)` を 標準 Factory とする。

```text
直接渡された UseCaseError
→ browser-safe userMessage / code / traceId

Nuxt/H3-normalized Query Error
→ 検証済みの `error.data` payload
→ UiError

other Error / unknown
→ 汎用的な安全メッセージ
```

UI 表示には `UiError.userMessage` を使用する。

`UiError.from()` は Context 固有の Error code を巨大な Framework の switch で再解釈しない。Application 上の意味の解釈は 具体的な UseCaseError 生成時点で完了させ、UiError は UI 向けの安全な表現 への 最終的な正規化を担う。

Toast / inline rendering / logging / telemetry を Factory 内で実行しない。

## ExecutionのUI Error Projection（宣言的Error表示）

`QueryExecution` / `CommandExecution` は、現在の`isError`と`error`から
`uiError: ComputedRef<UiError | undefined>` と
`uiErrorMessage: ComputedRef<string | undefined>` を導出する。
`uiError = isError && error !== undefined ? UiError.from(error) : undefined`、
`uiErrorMessage = uiError?.userMessage`という意味を持つ。

- Queryのre-fetch Pending中は前回のErrorが残っても`isError === false`なら投影しない。Nuxt/H3正規化とSSR/Hydrationのsafe payloadを再利用する。
- Commandのaggregate Pending中は直近に完了したfailure snapshotが存在しても投影しない。各invocationのfailure completionはWatcherが個別に通知する。
- `error`の元Instance、`cause`、`traceId`、Executionの`clear()`やCompletionは変更しない。UI Error Projection自身に通知履歴・操作・別途のReset policyを持たせない。
- Toast / Focus等のimperative reactionはWatcher、inline等のcurrent Error表示はProjectionを利用できる。独立Lifecycleの通知を禁止しない。

`UiError.userMessage`は従来のProperty名を維持する。`Execution.uiErrorMessage`はそのread-only Reactive Projectionであり、
内部診断用`Error.message`を公開するものではない。

## `traceId` and `errorId`（トレースIDとエラーID）

`traceId` は Error 専用 ID ではない。

```text
traceId
= request / Application Operation / distributed trace の相関

errorId
= individual Error イベント の識別
```

正常系でも同一 trace に `traceId` は存在し得る。

HTTP boundary を跨ぐ場合は 内部構造を持たない `traceId` / `errorId` 等で ブラウザ側の failure とサーバー側の cause の連鎖 を接続できる。

### 正常 decode 後の Response Schema failure

`ApiResponseSchemaContractError` は、Schema parse が throw した original ZodError instance と、その Body を返した同一 HTTP Response の traceId（受理できなければ undefined）を保持する。通信成功の可能性があるため HttpApiError と区別する。Request Schema failure へ架空の traceId を付与しない。非 ZodError の schema callback 例外は元の値を伝える。

```text
decoded HTTP response (body / traceId)
→ ApiResponseSchemaContractError (cause: original ZodError, traceId)
→ Concrete RepositoryError / ReadPortError
→ Concrete UseCaseError
→ browser-safe payload / UiError
```

### Response Mapping / Domain reconstruction failure

Schema 成功後の `WithMeta<Data, HttpResponseMeta>` から同期再構成する場合は、`HttpResponseMapping.apply()` が original thrown value と同一応答の traceId を `ApiResponseMappingError` に保持する。

```text
validated response (data / meta.traceId)
→ synchronous response mapping
→ ApiResponseMappingError (cause: original thrown value, traceId)
→ Concrete RepositoryError / ReadPortError
→ Concrete UseCaseError
→ browser-safe payload / UiError
```

ApiResponseMappingError は失敗段階を示す technical Error であり、InvalidResponse の保証ではない。Concrete RepositoryError / ReadPortError が direct cause の既知の invariant / response consistency failure を判断し、該当する場合だけ既存の InvalidResponse に変換する。未知の RangeError / TypeError / その他の programming failure・nested cause は Mapping 段階の Unexpected として保持し、ユーザーの InvalidInput と推定しない。例えば TravelPlan 固有 invariant、Visit の要求 Place と応答の不一致、CostEstimate / Budget の既知の identity / snapshot consistency はそれぞれの Context が解釈する。変換処理を共通の Repository converter へ集約しない。Mapping scope 外の既存 native Error 分類全体を一律に再設計する契約ではない。

既存の trace extraction と Error Translation を利用し、cause を書き換えない。同一 runtime の original identity と SSR / hydration の安全な payload は別契約。応答 Header 欠落時に wrapper の traceId を捏造しないことと、Errors.extractTraceId が既存の cause に trace を探索できることは区別する。非成功 HTTP response の Header-only trace や本文読み取り failure についても、既存 transport failure contract を超える保証を追加しない。

HTTP Client で当該 signal の中断が確認された場合、original signal.reason を技術的な HttpApiError へ正規化しない。UseCase / Execution 全体の cancellation error classification は後続 Task とする。

内部 stack / cause を Browser へ公開しない。

## Logging responsibility is separate（ログ出力の責務は分離する）

Repository / UseCase の `catch` は Error 意味変換点 であり、原則として ログ出力点 ではない。

同じ failure を各 layer で繰り返し出力せず、cause の連鎖 を維持したまま 終端境界 で観測する。

Logging の詳細は [Logging and Observability](07-logging-and-observability.md) を参照。
