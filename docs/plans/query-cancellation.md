# Query Execution Cancellation — Vertical Slice

> Status: Implementation task / design details pending verification. #138 HTTP Support の統合を前提とする。起票時点では実装未着手。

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

