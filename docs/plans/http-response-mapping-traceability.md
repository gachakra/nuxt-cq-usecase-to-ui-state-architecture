# HTTP Response Mapping Traceability — Ne #37 から Nu への還元

> Status: Implementation task / 未着手。#138 の HTTP Transport / Schema Failure Traceability / HTTP AbortSignal の統合を前提とする。#139 Query Cancellation の公開契約は本 Task の対象外。

## 1. 固定 Source と採用判断

Ne #37 は Merge Commit `645322810c025b02d39534333834cb9f96fa5ed2` で統合済み。Reviewed HEAD `91d8d6b3e923e81e657ad2fecb947eb2eb2ee7b8`。
- [Ne #37](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/37)
- [Principal Architect 最終設計判断](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/37#issuecomment-7646963984)
- [実装報告](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/37#issuecomment-7647370335)
- [独立最終 Review](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/37#pullrequestreview-6311820411) — P1〜P3 なし、320/320、Lint/Typecheck/Build、Chrome Production/Development 成功。[CI](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/actions/runs/48947547314) / [CodeQL](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/runs/150546958768)。
- [Architecture Evolution](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/docs/architecture-evolution/http-response-traceability.md) §7 / [設計・実装・検証記録](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/docs/plans/http-response-mapping-traceability.md)

Nu 比較元 `eca3a13eb6bc07698a0c2f3469e8acbe2151eda2`、起票時 main `eca3a13eb6bc07698a0c2f3469e8acbe2151eda2`。#138 の統合後の固定 main をこの branch に取り込んでから実装する。#138 の既存 checkpoint・独立 Review を省略しない。#139 の設計検討は並行可能だが、同じ Repository / Client の重複変更を避けるため本 Task を先に統合する進行を推奨。#140 UI Reference は独立。

## 2. 共通 Support の直接還元

Owner 判断（2026-12-12）: 汎用 WithMeta の配置は両 Repository とも `support/Envelope/WithMeta.ts` に統一する。Ne #37 の固定 Source link は当時の `support/Value/WithMeta.ts` を指す歴史的根拠として保持する。Ne 側の配置修正が統合されたら最新の固定 Source link を追記し、移植時は新 path を使用する。Ne 側の修正待ちを #141 の必須前提としない。

Envelope は Data とそれに対応する付随情報を一つの値として関連付ける構造的 Concept。HTTP や CQ 固有の型ではない。具体的な Meta の意味・配置は利用側が所有し、HttpResponseMeta は Http に残す。将来の pagination ではまず `WithMeta<readonly TravelPlan[], PaginationMeta>` のような組合せを検討する。これは発展候補であり、PaginationMeta の形状、WithPagination / WithHeader / WithPayload 等の型の採用を意味しない。今回の追加実装はしない。旧 Value path、互換 re-export、短縮 alias を残さない。WithMeta の readonly data/meta・型引数・挙動は変更しない。


以下は Ne の確定実装を直接参照し、Alias / Nu 既存 formatting / 実依存差に必要な範囲だけ適応する。独自再設計は行わない。

| Nu path (app/) | 固定 Ne source |
| --- | --- |
| support/Envelope/WithMeta.ts | [WithMeta](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/support/Value/WithMeta.ts) |
| support/Http/HttpResponseMeta.ts | [HttpResponseMeta](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/support/Http/HttpResponseMeta.ts) |
| support/Http/HttpApiClient.ts | [HttpApiClient](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/support/Http/HttpApiClient.ts) |
| support/Http/HttpResponseMapping.ts | [HttpResponseMapping](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/support/Http/HttpResponseMapping.ts) |
| support/Http/errors/ApiResponseMappingError.ts | [ApiResponseMappingError](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/support/Http/errors/ApiResponseMappingError.ts) |

```ts
export type WithMeta<Data, Meta> = {
  readonly data: Data
  readonly meta: Meta
}
export interface HttpResponseMeta {
  readonly traceId: TraceId | undefined
}
```

WithMeta は HTTP / Error / framework 非依存の type-only Value Contract。request() は直接 WithMeta<SchemaOutput, HttpResponseMeta> を返す。Schema 未指定時は WithMeta<unknown, HttpResponseMeta>、Body identity は data で維持。Request schema.input / parse output / response schema.output / transform / NoInfer の契約を保つ。別 API、overload、HttpApiResponse alias、他の Wrapper 群、全 Header / status は追加しない。

#138 の HttpApiTransportResponse (body / traceId)、ApiResponseSchemaContractError (original ZodError / trace)、optional AbortSignal と original reason、$fetch adapter は維持。Nu の ofetch / SSR / local fetch の差を Ne native fetch で上書きしない。#138 の実装差分と固定 Ne 最終版を照合して必要な差分だけ適用。#37 の return 変更は破壊的なので全 caller / doubles / type tests を同時移行。

HttpResponseMapping.apply(response, mapper) は Context が選択した同期 Mapping を一度実行し、成功時 Mapped 自体を返し、throw 時に ApiResponseMappingError へ original thrown value と response.meta.traceId を保持する。Domain / Repository / UseCase に依存しない。WithMeta 自体に operation は追加しない。同期型制約は Nu の locked compiler / 実 Zod で検証。Ne の List inline mapper は typeof response.data の入力注釈が必要だった。意図的 widening / assertion の完全排除を目的に複雑化しない。Mapping に signal / async I/O / 独自 cancellation / retry を追加しない。Header 欠落と Errors.extractTraceId の cause fallback は区別する。

## 3. Nu 固有の Caller migration

固定 Nu Source で確認した 5 adapter / 16 operations（14 value mapping / 2 void remove）。着手時に全 repository search と型検証で再確認し、他 caller があれば追加する。以下のリンクは比較元固定 SHA。

| Adapter | Operations / 注意 |
| --- | --- |
| [TravelPlanHttpApi](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/eca3a13eb6bc07698a0c2f3469e8acbe2151eda2/app/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi.ts) | List / Create / Find / Rename / Update。Find は toWithPlaces、List は Domain array。Ne の Summary projection / List generic error を移植しない。 |
| [TravelPlanVisitHttpApi](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/eca3a13eb6bc07698a0c2f3469e8acbe2151eda2/app/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanVisitHttpApi.ts) | List / Add / Remove。Add の response.place_id 一致検証も同一応答の narrow scope。204 Remove は void のまま。 |
| [PlaceHttpApi](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/eca3a13eb6bc07698a0c2f3469e8acbe2151eda2/app/contexts/TravelPlanner/kernel/Place/infrastructure/repositories/PlaceHttpApi.ts) | List / Domain array mapping。 |
| [CostEstimateHttpApi](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/eca3a13eb6bc07698a0c2f3469e8acbe2151eda2/app/contexts/TravelPlanner/kernel/CostEstimate/infrastructure/repositories/CostEstimateHttpApi.ts) | List / Create / Update / Remove。Plan / Estimate ID 一致検証も同一応答の scope。204 Remove は void。 |
| [BudgetHttpApi](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/eca3a13eb6bc07698a0c2f3469e8acbe2151eda2/app/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/BudgetHttpApi.ts) | Find / SetLimit / FindOverview。Plan identity 検証も scope 内。RepositoryErrorTranslation と ReadPortErrorTranslation の区別を保つ。 |

Request mapping は response mapping の外。同期 DTO reconstruction とその応答整合性の検証だけを apply 内に置く。例:
```ts
return HttpResponseMapping.apply(response, TravelPlanMapper.toWithPlaces)
```
Identity check を scope 外へ残して trace を再び失わない。既存 response mismatch は既知の response failure として具体的に識別する。必要なら Context 固有の typed error/code に限定変更し、raw RangeError を全件同一視しない。HTTP Support に Domain rule を持ち込まない。Mapper が不要な Caller は response.data を直接利用可。DTO / Domain / UseCase output、null/undefined/own property、Visit/Place/CostEstimate/Budgeting の意味・保存契約は維持。

## 4. Concrete Error の適応 — Ne と異なる Nu の範囲

Ne の固定参照:
- [TravelPlanTitle](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle.ts)
- [TravelPlanInvariantError](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError.ts)
- [TravelPlanRepositoryError](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError.ts)
- [TravelPlanCreateUseCaseError](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanCreateUseCaseError.ts)
- [TravelPlanHttpApi](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/src/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi.ts)

Title.parse の trim / 1〜80 を維持して既存 TravelPlanInvariantErrorCode.InvalidTitleLength を追加。Nu には既存 Visit / Place 関連の code があるので消去しない。Create / Rename / Update の直接 RangeError → InvalidTitle は既知 typed Title invariant へ変更し、入力 failure と response failure を区別。Find/List の既存 InvalidData 等、各 mutation の Unexpected 等、既存 Conflict / NotFound / PlaceNotFound / Duplicate / InvalidInput / Unavailable 等の意味と安全な UI 文言を維持する。Nu の List は Ne と異なり Concrete Error Translation を持つため、既存 Nu の trace propagation / UiError projection を削らない。

ApiResponseMappingError は stage を示し InvalidResponse を保証しない。Concrete RepositoryError / ReadPortError が direct cause と既知 code / failure の意味で判断する。TravelPlan は Title/Region に加え nested Visit/Place reconstruction の既存 invariant を確認する。Visit Add の place mismatch は現行 raw RangeError、CostEstimate/Budget の応答 ID mismatch は現行 DomainInvariantError code。これらを例として、各 adapter の既知 response mismatch を explicit に識別し InvalidResponse の既存意味を維持。任意 Mapper RangeError / TypeError / programming failure / nested error を InvalidResponse やユーザー InvalidInput へ一律変換しない。

Place / Visit / CostEstimate / BudgetSetting / BudgetQuery の existing from() は RangeError / DomainInvariantError を直接判定しているため、wrapper 導入時に単純な .data 置換だけで分類が壊れないよう全件確認する。特に CostEstimate/Budget の raw RangeError は現在 InvalidInput に分類される。response scope の failure を入力不正として誤分類しない。既存の既知 Domain parser / Money / ID / relation failure と任意 programming failure の区別が現行型では不可能な箇所は、再現・限定案・既存契約への影響を先に報告し Principal Architect と協議する。全 Context の native Error を網羅的に再設計することは要求しない。未解決・保留は明示する。汎用 toRepositoryError() や cause chain の broad unwrapping で意味分類を集約しない。

## 5. 実装・検証と受入

- #138 の変更前特性 Test（Schema failure / whitespace title trace loss）を引き継ぐ。#138 統合後の schema trace regression を保持し、mapping failure の特性 Test を望ましい trace 保持契約に更新する。Nu の実際の DTO / Schema で 200 空白 title、201 空白 title、Rename/Update 成功応答後の reconstruction failure、nested Visit/Place failure を制御 HTTP で検証。元の typed Domain Error identity と wrapper/cause/trace、既存 Repository/UseCase/UiError の意味、UI 表示の安全性。Title 入力不正で HTTP 0回、成功応答後の POST/PATCH/PUT は自動再送なし。制御応答での受信回数は実製品保存結果と別。
- 全5 adapter の正常 data、既存 request schema/response schema、DTO presence、204 remove、既知 identity mismatch と unknown programming failure、BudgetQueryError と RepositoryError、HTTP error status / ofetch payload、trace 欠落、non-ZodError、同一 Client の並行逆順、schema transform / unknown data / readonly、同期 Mapping 型推論と正負例、original abort reason を検証。
- Nu 固有の browser / SSR / Nitro internal fetch / hydration / UseCaseErrorPayload / ErrorLogger / watcher / Toast。original instance は同 runtime で、hydration は browser-safe projection と trace を確認する。既存 Command completion / pending / clear、Query lifecycle と UI 回帰。HTTP AbortSignal の契約を保持するが QueryUseCase / Repository port への signal forwarding は #139 で行う。
- [Ne HTTP Client test](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/tests/http-api-client.test.mjs)、[Find test](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/tests/travel-plan-find.test.mjs)、[Create flow](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/tests/travel-plan-create-flow.test.mjs)、[Client type tests](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/tests/types/HttpApiClient.typecheck.ts)、[Domain test](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/645322810c025b02d39534333834cb9f96fa5ed2/tests/travel-plan-domain-presentation.test.mjs) を参照し、Nu の既存 tests/framework / tests/support / tests/contexts / tests/ui / type tests へ適応する。Ne の runner や UI test を機械移植しない。
- Nu Architect は #138 で DNS/Node 環境により実 HTTP 再現未実施と報告済み。適切な checkout / locked dependency / Node を持つ Developer で実行する。実行できなければ blocker と未検証範囲を明記し、Source 照合だけを実行済みと扱わない。
- 既存 Lint / Typecheck / 全 Test / Build / CodeQL / 必要な実 Browser 診断、独立 Reviewer の固定 HEAD Review。新規証拠と再利用証拠、未検証を区別。Architecture Specification（01-structure-and-ownership.md の Support に Envelope の一般契約・配置・ownership、05-transport-and-api-boundary.md に HTTP 利用契約、06-errors-and-traceability.md / observability に必要な関連差分。未採用 Pagination は確定仕様にしない）・JSDoc・実装記録・Planned の確定範囲を同期。#36/#37 の経緯と最終契約を区別し、全 failure の trace が保証されたとしない。
- #138 と #139 との順序を調整し、意味ある commit 単位を維持。現行 Agent / Publication Security に従う。Owner の Merge 判断まで Draft。

