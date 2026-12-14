# Query Execution Cancellation — Vertical Slice

> Status: Pre-implementation design review / proposed API, not adopted. #138 / #141 統合済み。固定比較元は下記。Production code・正式仕様はまだ変更していない。

## 背景

[Nu #96 の設計提案](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/96) の AbortSignal forwarding 議題を具体化する。Ne #36 で Query の Abort と stale suppression を別契約として実証したが、Nu では Nuxt AsyncData が lifecycle / shared key を所有する。Ne の Execution を移植しない。

Base at task creation: `eca3a13eb6bc07698a0c2f3469e8acbe2151eda2`。[#138](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/138) の Merge 後、main をこの branch に取り込み、固定実装元と比較対象を更新する。#96 全体の Merge は前提としない。

## 実装方針

AsyncData handler の signal → createQueryExecution → QueryUseCase → Repository → HttpApiClient → $fetch を接続する。Nuxt の固定依存 Version の型定義と実 Runtime から signal の供給・中断条件を確認する。最初の Vertical Slice は TravelPlanFindUseCase / TravelPlanRepository.find / Detail。Edit や他 Caller も同じ UseCase を使うため影響を確認する。非 HTTP Repository / test double の optional signal の扱いも明示する。

#96 の QueryInvocationOptions (optional second argument)、明示的な Factory forwarding option（opt-in / default none）、常時 forwarding の最小案を比較し、意味・必要性・既存互換性に基づいて Principal Architect と決める。名称・型・既定値は未確定。signal を UI が生成する仕組みや独自 registry を先行導入しない。UseCase に Vue/Nuxt API を漏らさない。

中断した invocation の original abort reason と通常 Application failure を区別する。Error Translation Decorator が cancellation を通常 failure へ変換してしまう経路を確認し、該当 operation の明示 catch と Decorator の契約変更を比較する。必要性なしに共通 Decorator 全体を変更しない。Error の名前だけで cancellation を判定しない。signal の ownership と実際の reason、競合時の policy を確認する。

古い Query の cancellation が不要な Failure Log / Toast / UI error を生まないようにする。AsyncData の stale result suppression と actual HTTP abort は別。abort が Server-side 処理停止を保証しない。共有 key の他 consumer が使用中の通信を component unmount だけで勝手に中断しない。

## 維持する契約

同期 Factory、initial/server/client/manual の現行仕様、lazy、deep、execute/refresh Promise<void>、clear、shared key、watchQueryExecution の観測意味、Error normalization / payload、SSR / Hydration を維持する。Command 成功後の必須 refresh を捨てない。Command の独立 invocation、completion、clear、retry policy を変更しない。

watch option、dedupe 公開、Reactive Query Key、Ne scopeId/outcomeId の移植、Command invocation result は対象外。Nu 既定の dedupe を無断変更しない。

## 実証・受入

- 同一 key の連続 refresh、clear、離脱 / remount、別 key、複数 consumer、最新結果の採用、後着 success/failure、既に abort、通常 failure と abort の競合、Signal 無視の adapter。
- 実遅延 HTTP の中断を観測し、古い結果を捨てただけのケースと区別。SSR / Nitro local fetch と browser、Hydration、initial/lazy/manual、ログ、watcher、Error Toast、data/status/pending の実測を記録する。
- Detail の初回取得・手動 refresh・retry、関連 Command 後の必須 refresh、Edit の Form lifecycle、既存 UI Focus の回帰。全 UseCase への一律展開は要求しない。
- 実装前に比較案・再現条件・採用予定の API を報告し、未確定事項の判断を得る。実装後に正式 Architecture Specification / JSDoc / Test と #96 の採用範囲の記録を同期する。
- Lint / Typecheck / 全 Test / Build / 実 Runtime / 羊の独立 Review。未検証範囲を明記。Owner Merge 判断まで Draft。


## 2026-12-15 — Nu Architect: 実装前比較と推奨案（未採用）

### 固定点・確認できたこと

- 実装・比較元: main [`9286fdc09d1519b0c6cc426d781e8e4aac67ff67`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/9286fdc09d1519b0c6cc426d781e8e4aac67ff67)（#138 / #141 統合後）。HTTP Client は既に optional signal、invocation 開始時の snapshot、preflight / transport catch / response validation 前の中断確認、同一応答の trace metadata を持つ。WithMeta を Query / Domain output へ移さない。
- package-lock の Nuxt 実解決 Version は 4.6.4。固定 [asyncData.ts](https://github.com/nuxt/nuxt/blob/v4.6.4/packages/nuxt/src/app/composables/asyncData.ts) の型・実装を直接確認した。handler は `(nuxtApp, { signal })`。同一 key の非 defer 再実行・clear は controller を中断し、promise identity の確認により旧完了を捨てる。scope disposal で consumer count がゼロになった場合のみ entry の _off が走り、進行中 request を中断して pending/idle を整理する。アプリからこれら private API を参照しない。
- これは固定 Version の静的確認であり、実際の app / Nitro / browser での発火条件や HTTP 停止を実測済みとは扱わない。Architect の実行環境は Node 22.16.0（指定 engines 外）であり、依存 install・実 Runtime は未実施。
- 現行 ErrorTranslation は同期 throw / native Promise rejection の全件を Concrete Error の from() へ渡す。現在のままでは signal.reason が RepositoryError → UseCaseError に包まれ、Factory の catch が Failure Log を作り得る。AsyncData の stale suppression だけではこの Log を防げない。

### Factory / UseCase の契約比較

| 案 | 利点 | 懸念 |
| --- | --- | --- |
| 現状維持 | 互換性最大 | HTTP が不要になっても継続し得る |
| optional 第2引数 + 明示 opt-in | 既存 caller の呼出し形を維持し、小さい slice に限定可能 | 同じ key の consumer は policy を揃える必要がある |
| optional 第2引数 + 常時 forwarding | UI での指定が不要 | 非対応 Query への引数追加と cancellation 診断の意味が全体に波及 |
| Signal 対応専用 UseCase interface | 対応範囲を型で表しやすい | TypeScript の構造的型付けでは実際の signal 使用を保証できず、契約・Factory の分岐が増える |

推奨: optional 第2引数 + 明示 opt-in（default false）。Factory は Signal の実値ではなく転送するかどうかを表すため `forwardAbortSignal?: boolean` を第一候補とする。現時点で2つを超える policy は実需がないため Named Constant Set の mode は先行導入しない。将来意味の異なる mode が必要なら再評価する。名称・採用は Principal / Owner の判断待ち。

```ts
// QueryInvocationOptions.ts — proposed
export interface QueryInvocationOptions {
  readonly signal?: AbortSignal
}

// QueryUseCase.ts — proposed
export interface QueryUseCase<Query, Output> {
  execute(query: Query, options?: QueryInvocationOptions): Promise<Output>
}

// createQueryExecution.ts — existing options + proposed
// readonly forwardAbortSignal?: boolean

// TravelPlanRepository.find — proposed
find(id: TravelPlanId, signal?: AbortSignal): Promise<TravelPlanWithPlaces>
```

UseCase option は Query input ではなく invocation metadata。Repository は CQ framework の QueryInvocationOptions に依存せず、必要な read operation に限って platform の optional AbortSignal を受け取る。Factory の policy は生成時に固定する。同一 key では同じ forwarding policy / handler contract を使う。Detail と Edit の find caller を明示 opt-in し、既存の別 key を維持する。他 Query / Command の公開 API、UI State、watcher は変更しない。

### Error Translation / cancellation の比較

- 推奨: 最初の find UseCase / HTTP adapter の2 operation のみ Decorator に代えて明示 try/catch。普通の failure は既存 ConcreteError.from() へ渡す。signal を呼出し開始時に snapshot し、preflight と async 終了時に確認する。HTTP Support が返す signal.reason の同一性（aborted かつ Object.is(error, signal.reason)）を確認し、その cancellation を変換せず再 throw する。AbortError という名前だけで分類しない。
- Factory handler の opt-in 経路では実行前後の signal を確認し、catch の観測時点で中断済みなら original reason を throw し、Application failure の normalization / Failure Log を発行しない。後着 success/failure の扱いは AsyncData に委ねる。中断前に既に観測・記録された通常 failure を後の abort によって遡及的に消さない。中断との競合時に lower boundary が無関係な Error まで cancellation とみなす必要はなく、Factory は不要になった invocation の UI/Log を抑える責務を持つ。非 opt-in 経路の既存引数・failure semantics は今回の範囲で維持する。
- 代替: 共通 Decorator に cancellation predicate / signal extraction option を追加する。既存全 CQ operation に影響するため、引数位置の暗黙推定や Error 名による判定は避ける。最初の2 operation だけのためには過剰。複数の実需が確認された場合に別途評価する。
- 独自 Cancellation Error / controller / registry は追加しない。AsyncData の timeout 等を新たに公開しない。signal forwarding は HTTP / Server 停止を保証しない。HTTP 成功応答の mapping trace と通常 failure の cause は #141 の契約を維持する。

### 実装前に確認する再現条件と受入証拠

固定 main の同一 key 連続 refresh / clear / consumer dispose を、遅延応答と signal を観測する fixture で先に確認する。Nuxt 自体の signal 発火、旧結果不採用、現状 HTTP 未接続を分けて記録する。複数 consumer の片方だけの離脱では signal を中断しないこと、最後の離脱・remount で pending が残らないこと、別 key が独立することを確認する。

実装後は同じ条件で、同一 signal の forwarding、HTTP client-side の中断（server-side rollback を意味しない）、signal 無視 adapter の後着完了、既中断 / non-Error reason / AbortError 名の通常 failure / abort と通常 failure の競合、正常/失敗/再試行時の status/data/error と watcher/Toast/Log を比較する。SSR / Nitro local fetch / hydration / browser の実測を区別し、Detail と Edit の form lifecycle、Command 後の必須 refresh を確認する。Mock test は factory と error boundary の contract に限定し、実 AsyncData の証拠の代替にしない。全 suite・typecheck・format:indent:check・build・独立 Review は実装後。

### 判断待ち

本節は実装契約の提案であり、正式 Specification ではない。Task に記載された事前判断（Factory policy / 型名 / Error Translation の方式）を満たすまで Production code を採用済みとして変更しない。既定の Ready 化は初回のレビュー可能な成果物が公開された段階で現行 Agent Rules に従って判断し、Merge 承認と分離する。
