# CommandExecution Invocation Result と Execution Instance Ownership — 設計提案

> **Status: Proposal / Architecture Review pending (2026-11-18).** 本書の Option、推奨方向、テスト候補は未採用・未実装。現行仕様は [CQ UseCases and Execution](../03-cq-usecases-and-execution.md) と現在の実装を優先する。
>
> 背景: Article Architect との CQ Architecture / React・Next.js 検討から派生した、Framework 非依存な公開契約の再評価。React 移植・記事執筆自体は Scope 外。

## 1. 現行契約と問題点

現在の `CommandExecution.execute(...inputs): Promise<Output | undefined>` は、成功時の Output を返し、UseCase が throw した Error は Execution の `error` と個別 `completion` に反映したうえで `undefined` を返す。このため **Success(undefined) と Failure(error) を Promise の戻り値だけでは識別できない**。

現在の実装は次の責務を分けている。

- `completion`: invocation ごとの Success / Failure Event。開始順と完了順が逆でも全件通知する。
- `data / error`: **最後に完了した** invocation の表示用 Result Snapshot。
- `status / isPending / pendingCount`: 全 invocation の Aggregate Lifecycle。未完了がある間は Pending。
- `clear()`: 表示 State の Reset。進行中 Operation の中止や Completion 抑止ではない。

同じ Execution 内の他の Invocation が Pending なら、`await command.execute()` 後の `command.isSuccess.value` は当該 Invocation の成否を表さない。`data.value` もその Invocation の Output とは限らない。

## 2. なぜ重要か — Application Operation と UI Lifecycle を混同しない

通常の Toast / Navigation / Related Query Refresh は従来どおり `.watch({ onSuccess, onFailure })` による **Imperative UI Reaction** を基本とする。

一方、呼び出し元が特定の Invocation の結果に基づき命令的な処理を続ける場合、Aggregate State / Latest Completed Snapshot からその成否を推測するのは正しくない。たとえば `Promise.all()` で複数 Command を待つとき、`undefined` だけでは全件成功を判定できない。

同時に、**UI の役割・Lifecycle が異なるなら、まず独立した Execution Instance を所有する**という指針にも合理性がある。

```ts
const planUpdateCommand = createCommandExecution(planUpdateUseCase)
const planUpdateAndCloseCommand = createCommandExecution(planUpdateUseCase)
```

それぞれ異なる UI Reaction / Pending を所有する。同じ UseCase を再利用してよい。ただし **UI Action ごとに必ず Instance を増やす規則ではない**。同じ Lifecycle を共有するなら同じ Instance でもよい。複数 Instance を作っても Server-side 競合制御・二重送信防止は保証しない。

Query では Key が State / Cache Identity を定義し、Command では生成 Instance が Lifecycle を所有する。両者の共通点は **UseCase Identity と Execution Lifecycle Identity が一致する必要はない**こと。仕組みまで同一視しない。

## 3. 代替案

| Option | Public Contract | 利点 | 懸念 |
| --- | --- | --- | --- |
| A. 現状維持 | `Promise<Output \| undefined>` | 既存 Caller / Watcher と互換 | Success(undefined) と Failure の曖昧さが残る |
| B. Completion を返す | `Promise<CommandExecutionCompletion<Output>>` | 既存 Discriminated Union を再利用し Invocation-specific Result を型安全に扱える | API 変更、Watcher と Continuation の重複、通知順序の定義が必要 |
| C. Failure で reject | `Promise<Output>` | Promise 慣習と `try/catch` に合う | `void execute()` Caller の Unhandled Rejection、Execution Error State との二重処理リスク |

**B は有力な検討候補であり、採用決定ではない。** B を選ぶ場合でも新たな Result Framework の先行導入は不要と考えられる。ただし `CommandExecutionCompletion` を「購読 Event」と「戻り値」の両方に用いる意味・Identity を Review する。

## 4. 現 Architecture を維持するなら

提案 B の概念的な処理順序:

```text
invocation-specific UseCase execution
  → Success / Failure を正規化（Error instance / cause 保持）
  → Aggregate Snapshot 更新
  → invocation-specific Completion Event 発行
  → 同一 invocation の Completion Result を返却
```

- 最新 Result Snapshot と個別 Event を別意味として維持し、同じ Outcome を新しい Reactive Ref に二重保存しない。
- Error を throw した UseCase の Error Instance を原則保持する。非 Error throw のみ native Error + `cause` で包む。
- `clear()`、異順完了、同じ Output 値の連続 Completion、同じ Error Instance の再利用を妨げない。
- `watchCommandExecution` の `flush: 'sync'` と、Watcher からの再入・例外が `execute()` の Resolve / Reject に及ぼす影響を **実装に基づき検証**してから契約化する。
- Watcher は UI 側の Imperative Reaction、戻り値はその Invocation の Imperative Continuation に使う。**Declarative UI の表示値は従来どおり `execution.data / error / status` 等から導出する**。戻り値を別 Ref に転記しない。
- UI Purpose が異なる CommandExecution Instance を分ける指針は Result Return の採否と独立して判断する。

## 5. 調査・テスト項目

- Success(Output)、**Success(undefined)**、Failure(Error) を戻り値で区別できるか
- 同一 Error Instance / `cause` の保持、非 Error throw
- 並行 Invocation の逆順 Completion と Aggregate Pending
- `clear()` 後も各 Completion / Result が続くこと
- 同値 Output、同一 Error でも Completion を毎回通知すること
- `watch()` 内で `execute()` / `clear()` へ再入する場合
- Watcher 例外による Completion / Promise / Log への影響
- 既存の `void command.execute()`、`await` Caller、型チェックとテストの変更量

## 6. Architecture Review で決めること

1. Instance 分離を **推奨する設計指針**として明文化するか（義務化しない）。
2. Option A / B / C の意味・互換性を比較し、Invocation Result を導入するか。
3. B を採用するなら Notification と Return の順序、および Watcher Exception Contract をどう扱うか。
4. 具体的な Vertical Slice を採用根拠とし、必要になったとき Interface / Factory / Tests / Specification を一貫して変更する。

**現時点の Status: Pending Decision。正式 CQ Execution 仕様・実装は変更しない。**

## 関連

- [CQ UseCases and Execution](../03-cq-usecases-and-execution.md)
- [CQ Execution Public API / PR #35 決定記録](execution-public-api.md)
- [Query Key / Data 同期との区別](query-data-mutation.md)
- [Topics Inventory](topics-inventory.md)
