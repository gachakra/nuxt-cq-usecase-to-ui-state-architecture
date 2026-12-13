# HTTP Response Traceability / AbortSignal Support — Nu への還元

> Status: 固定 Revision に対する Developer 検証・独立 Review・Nu Architect 評価を記録済み。Owner の最終採用・Merge 判断待ち。Query Execution Cancellation は後続の独立 Task。

## 背景・固定参照

Nu base: `eca3a13eb6bc07698a0c2f3469e8acbe2151eda2`。Ne #36 の統合済み Merge SHA: `1384bb647f11638ad5791d4893a741f50814002c`（Reviewed HEAD 0ba0de9d928ca483fc3eecf5d0c7fb5587d89181）。
[Ne #36](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/36) / [設計変遷](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/1384bb647f11638ad5791d4893a741f50814002c/docs/architecture-evolution/http-response-traceability.md) / [独立最終 Review](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/36#pullrequestreview-6303572992)。

従来の body-only transport は、正常 decode された HTTP 応答の traceId を Response Schema の検証前に失っていた。Ne では ID 不一致・逆順日付・不正 DTO を実 HTTP で再現し、修正を統合した。Nu の起票時点では Source 上の同構造を確認し、実行時再現は Developer 検証に引き継いだ。固定 Ne source の共通契約を再利用し、Nuxt の応答 Adapter を Nu に合わせて実装した。

## 採用対象

以下の固定 Ne source を比較し、純粋 TypeScript の意味契約と実装を再利用した。Alias、Nu 固有契約、既存 formatting に合わせ、Nu 側の修正理由は「検証結果と評価」に記録した。

- [HttpApiTransportResponse.ts](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/1384bb647f11638ad5791d4893a741f50814002c/src/support/Http/HttpApiTransportResponse.ts)
- [HttpApiClient.ts](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/1384bb647f11638ad5791d4893a741f50814002c/src/support/Http/HttpApiClient.ts)
- [ApiResponseSchemaContractError.ts](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/1384bb647f11638ad5791d4893a741f50814002c/src/support/Http/errors/ApiResponseSchemaContractError.ts)
- [HTTP Client tests](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/1384bb647f11638ad5791d4893a741f50814002c/tests/http-api-client.test.mjs)、[Find tests](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/1384bb647f11638ad5791d4893a741f50814002c/tests/travel-plan-find.test.mjs)、型 Test。

```ts
export interface HttpApiTransportResponse {
  readonly body: unknown
  readonly traceId: TraceId | undefined
}
```

Transport の正常戻り値を上記に変更。body のみ Schema parse し、ZodError instance を cause に、同一 Response の traceId を ApiResponseSchemaContractError に保持する。traceId の受理条件は既存 TraceId.tryParse。非 ZodError callback 例外は既存どおり。Request validation failure に架空の trace を付けない。request() は既存 DTO / schema.output / schema 未指定 unknown body の契約を維持。status・全 Header・URL・native Response の追加、共有 lastTraceId は不要。既存 Error Translation を利用する。

HTTP Client の optional signal を transport に伝播し、既に abort なら送信せず、transport reject / 正常終了後の中断は original signal.reason を保持する。Ne の preflight / catch / post-transport の契約を確認。Nu の `createHttpApiClient()` は ofetch の `$fetch.raw()` から decode 済み body と同じ応答の Header を取得する。Ne の native fetch adapter は移植対象外とした。非成功 HTTP の status / error.data / cause / trace、H3 error payload、ofetch の既定 retry を維持する。非成功応答の Header-only trace は既存 Error chain に投影されず、本文読み取り自体の失敗は transport failure として扱う。UI へは browser-safe な Error metadata を渡す。

## 検証条件

起票時に定めた検証条件を以下に残す。実測結果と対象 Revision は「検証結果と評価」を参照する。

- 先に Nu の実 HTTP / 実 adapter で schema failure の trace 消失を再現（制御応答）。既存 Schema を通らない DTO を使い、Ne の Find 固有 refine を Nu に機械移植しない。
- ZodError identity / cause chain、Repository / UseCase / UiError、trace 欠落・空・既存受理条件、並行逆順、schema transform / 未指定、request parse output / validation 前拒否、非 ZodError、既存 HTTP failure / decode failure、abort reason の同一性、既中断と進行中の中断、非対応 transport の後着結果を検証。
- Nu の browser と SSR / Nitro local fetch / hydration を区別。Header が取得できること、UseCaseErrorPayload の browser-safe trace を検証し、process を跨いで original Error instance が保持されるとは仮定しない。
- 既存 HttpApiClient / TravelPlanHttpApi / CreateListFlow / UpdateFlow、他 Context の transport double・constructor call を全件確認。型 Test、Lint、全 Test、Build、実 Runtime。POST/PUT 等の成功後 schema failure は未保存を意味しない。自動 Retry / 再送を追加しない。
- 独立 Reviewer には固定 HEAD と実行証拠を渡す。Source 上の判断と実測を区別する。

## 検証結果と評価

以下の実行・評価対象は Nu HEAD `d5a46202cb9e7286b3014e073835f1d19490c337`、Tree `c787fe499ecdc5a4146782eb6cf5b110da8ab1dc`、固定 base `eca3a13eb6bc07698a0c2f3469e8acbe2151eda2`。

- [Developer 検証・修正完了](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/138#issuecomment-7668682998) に、固定 base と候補の実 HTTP 比較、実 TCP 中断、Nuxt SSR / Nitro local fetch、Chrome hydration と再取得、全テスト・型検証・Build を記録した。可変 options の再利用で別リクエストの signal を参照する不具合を再現し、呼出し開始時の signal を保持する修正を加えた。
- [Independent Review](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/138#pullrequestreview-6318752939) は同じ HEAD / base に対する独立検証を記録した。
- [Nu Architect の評価](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/138#pullrequestreview-6321911466) は当該 Revision の実装と独立評価を受領した。Owner が最終採用・Merge を判断する。

同じ HTTP 200 fixture の Response Schema failure で、固定 base では traceId が失われ、候補では Repository / UseCase / UiError まで同じ traceId が到達した。空白 Title の Mapper failure では両方で traceId が欠落した。以後の main 取り込みや文書更新に対する検証は、対象 Revision を明記した PR 上の記録を参照する。

## 対象外・記録

QueryUseCase / Repository port / createQueryExecution の signal 接続は次 PR。Command cancellation、dedupe / watch option、Query key、Error Decorator の全体変更は対象外。
Mapper / Domain reconstruction failure の traceability は後続の設計対象とする。空白 Title の実測は「検証結果と評価」を参照。Domain invariant は従来の層が所有し、`request()` の envelope 化や metadata API は後続の共通設計で検討する。
正式な契約は [Transport and API Boundary](../architecture/05-transport-and-api-boundary.md) と [Errors and Traceability](../architecture/06-errors-and-traceability.md) に記録した。#96 の未採用 proposal 全体は引き続き対象外とする。

## Architect 初期実装と検証担当

Owner 指示による #138 限定の直接実装試行として、Architect が初期実装を担当した。初期実装時の DNS / Node version 制約により Architect の環境では実行検証に至らず、実装の後で Developer が固定 Nu base の変更前実測と候補の同条件比較を行う順序とした。Developer が規則照合・実行検証・必要な修正を担当し、公開と完了報告後に Coordinator が Independent Reviewer を起動した。
