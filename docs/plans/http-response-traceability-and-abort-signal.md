# HTTP Response Traceability / AbortSignal Support — Nu への還元

> Status: Architect 初期実装候補 / Developer 実行検証・独立 Review 前。Owner と Principal Architect の合意した HTTP Support 改善を対象とする。Query Execution Cancellation は後続の独立 Task。

## 背景・固定参照

Nu base: `eca3a13eb6bc07698a0c2f3469e8acbe2151eda2`。Ne #36 の統合済み Merge SHA: `1384bb647f11638ad5791d4893a741f50814002c`（Reviewed HEAD 0ba0de9d928ca483fc3eecf5d0c7fb5587d89181）。
[Ne #36](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/36) / [設計変遷](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/1384bb647f11638ad5791d4893a741f50814002c/docs/architecture-evolution/http-response-traceability.md) / [独立最終 Review](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/36#pullrequestreview-6303572992)。

正常 decode された HTTP 応答の traceId が body-only transport contract により失われる。Ne では ID 不一致・逆順日付・不正 DTO を実 HTTP で再現し、修正を統合済み。Nu は同構造を Source 上で確認済みだが実行時再現は未実施。Ne からの逆移植と Nu 固有適応を区別する。

## 採用対象

固定 Ne source の以下を比較し、純粋 TypeScript の意味契約と実装は原則直接再利用する。Alias、Nu 固有契約、既存 formatting に適応し、差分理由を記録する。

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

HTTP Client の optional signal を transport に伝播し、既に abort なら送信せず、transport reject / 正常終了後の中断は original signal.reason を保持する。Ne の preflight / catch / post-transport の契約を確認。Nu の createHttpApiClient は $fetch.raw() 等を利用する候補。Ne の native fetch adapter は移植しない。ofetch の実型と実行環境を確認し、decode 済み body と同じ応答の Header を取得する。既存非成功 HTTP status / error.data / cause / trace、H3 error payload、既存 retry policy を不用意に変更しない。必要なら Header-only failure や JSON decode failure の現状を明示し、追加修正の意味と範囲を判断する。公開 UI へ内部診断を出さない。

## 検証

- 先に Nu の実 HTTP / 実 adapter で schema failure の trace 消失を再現（制御応答）。既存 Schema を通らない DTO を使い、Ne の Find 固有 refine を Nu に機械移植しない。
- ZodError identity / cause chain、Repository / UseCase / UiError、trace 欠落・空・既存受理条件、並行逆順、schema transform / 未指定、request parse output / validation 前拒否、非 ZodError、既存 HTTP failure / decode failure、abort reason の同一性、既中断と進行中の中断、非対応 transport の後着結果を検証。
- Nu の browser と SSR / Nitro local fetch / hydration を区別。Header が取得できること、UseCaseErrorPayload の browser-safe trace を検証し、process を跨いで original Error instance が保持されるとは仮定しない。
- 既存 HttpApiClient / TravelPlanHttpApi / CreateListFlow / UpdateFlow、他 Context の transport double・constructor call を全件確認。型 Test、Lint、全 Test、Build、実 Runtime。POST/PUT 等の成功後 schema failure は未保存を意味しない。自動 Retry / 再送を追加しない。
- 独立 Reviewer には固定 HEAD と実行証拠を渡す。Source 上の判断と実測を区別する。

## 対象外・記録

QueryUseCase / Repository port / createQueryExecution の signal 接続は次 PR。Command cancellation、dedupe / watch option、Query key、Error Decorator の全体変更は対象外。
Mapper / Domain reconstruction failure の trace は今回も未解決。Ne の空白 title 実 HTTP 特性 Test を参照し、Nu で同条件が成立するか記録する。Schema を強化して全 Domain invariant を移す、request() の envelope 化、metadata API は今回採用しない。後続の共通設計検討へ。
正式 Transport / Error Specification と Planned の実装済み範囲を同期する。#96 の未採用 proposal 全体を採用済みにしない。現行 Agent / Publication Security を遵守。意味ある単位で Commit、独立 Review、Owner Merge 判断。起票時点は指示のみ。

## Architect 初期実装と検証担当

Owner 指示による #138 限定の直接実装試行。変更前の実 HTTP 再現を省略せず、Developer が固定 Nu base の隔離 Checkout と候補 HEAD を同条件で比較する。Architect は現環境の DNS / Node version 制約により実行検証できていない。実装後に先行基準の再現を行う順序に限って変更し、比較結果が設計前提と異なる場合は Architect と協議する。Developer は規則照合・実装誤り・Test 不足を直接修正し、本人の完了 Comment / Commit / Push の後に Coordinator が Independent Reviewer を起動する。Draft 維持。#141 / #139 の先行実装なし。
