# Error Translation Decorator Naming

> **Status: Historical proposal / #117 で名称変更を採用・実装済み（2026-12-11 整理）。**
>
> 以下は2026-11-28〜30の命名議論。現行名は `UseCaseErrorTranslation` / `RepositoryErrorTranslation` / `ReadPortErrorTranslation`、内部 `ErrorTranslation`。ReadPortError / BudgetQueryError と HttpRequestFailureStatus の配置・意味は維持。現行契約は [Errors and Traceability](../06-errors-and-traceability.md) と [実装記録](../../plans/architecture-naming-and-own-properties.md) を参照。

## 背景

提案当時の MapUseCaseError / MapRepositoryError / MapReadPortError は、lower-level failure を捕捉し、指定された Concrete Error.from(error) を適用して再 throw する Method Decorator。内部 MapError は例外捕捉と変換関数の適用だけを所有する。Error の意味解釈・cause・traceId は Concrete Error が所有する。

MapUseCaseError でも通じるが、UseCaseError を何かへ map するのか、UseCaseError へ変換するのかが名前だけでは曖昧。Layer を越える Error の意味変換は Exception Translation という語彙と整合するため、Translation を明示する名前を検討する。Decorator は method に振る舞いを付与する宣言なので、名詞形も自然な候補になる。

```ts
@UseCaseErrorTranslation(TravelPlanFindUseCaseError.from)
public async execute(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
  return this.repository.find(id)
}
```

| 旧名 | 採用名 |
| --- | --- |
| MapUseCaseError | UseCaseErrorTranslation |
| MapRepositoryError | RepositoryErrorTranslation |
| MapReadPortError | ReadPortErrorTranslation |
| internal/MapError | internal/ErrorTranslation |

比較候補は TranslateToUseCaseError、MapToUseCaseError、CatchAsUseCaseError、RethrowAsUseCaseError。CatchAs は捕捉後に再 throw するか曖昧、Wrap は意味変換を単なる包み直しに限定して見せる可能性がある。Translation は Concrete Error の意味変換を表すが、Decorator 自身が分類を所有するわけではない。公開名 3 種と内部名は #117 で上表のとおり採用した。

## ReadPortError と QueryError の名称比較（2026-11-30 の議論追記）

Decorator の名称変更に合わせ、Framework 基底型 `ReadPortError` を `QueryError` と呼ぶ案も検討した。現時点では ReadPortError を維持する方向とし、比較の経緯を残す。

- `QueryUseCase` は読み取りを目的とした命令的 Application Operation、`QueryExecution` はその UI 側の Reactive State への適応機構である。Application Read Port は、Application が必要とする用途別データの取得契約であり、これらとは異なる責務を持つ。
- Domain Repository を利用する QueryUseCase も存在する。例えば TravelPlanFindUseCase の下位 failure は TravelPlanRepositoryError であり、読み取り操作であることだけを理由に Read Port の Error 型へ分類しない。
- BudgetOverviewFindUseCase が依存する BudgetQuery は Application Read Port であり、その具体的な failure は BudgetQueryError として ReadPortError を継承する。具体型名は具体 Port の vocabulary、基底型名は Architecture 上の意味境界を表すため、両者が同一の接尾辞でなくてもよい。
- Framework 基底型を QueryError とすると、QueryUseCase の失敗、QueryExecution の error snapshot、Application Read Port の失敗のどれを表すか曖昧になり得る。ReadPortError は RepositoryError / UseCaseError と並列の境界契約を明示できる。

したがって、今回の名称変更候補は `ReadPortErrorTranslation` を維持する。既存の ReadPortError / BudgetQueryError の基底・具体型を変更することは今回の Scope に含めない。将来、具体 Port の `BudgetQuery` 自体を `BudgetReadPort` 等と呼ぶ方が自然かという論点は、必要性が生じた場合の独立した命名検討とし、現時点で採用・実装を決定しない。

## 関連議論：HttpRequestFailureStatus の Support 移管を見送る（2026-11-30）

当初、ユーザーは `app/contexts/TravelPlanner/shared/infrastructure/HttpRequestFailureStatus.ts` の `isInvalidInput(status)` を既存の `app/support/Http/HttpErrors.ts` に移す案を提示した。現行実装と JSDoc を照合した結果、移管は見送る方向とした。

- 現行 predicate は BadRequest (400) / Conflict (409) / UnprocessableEntity (422) を入力拒否と扱い、CostEstimateRepositoryError / BudgetSettingRepositoryError / BudgetQueryError の Concrete from(error) が共有する Context 固有の mapping policy である。
- 409 は一般には Conflict であり、楽観的排他制御などでは InvalidInput とは異なる意味を持ち得る。現行 JSDoc もこの理由で Support の汎用 HTTP 判定にしないと明示している。
- HttpErrors は transport Error-like value の technical structure を読む utility であり、現在の extractStatus は Application Meaning を分類しない。Context 固有の policy をそのまま Support へ移すとこの境界が曖昧になる。

現行の配置・名前・判定・呼び出し元・Error code / cause / traceId を維持する。今回の Error Decorator rename や後続 Refactoring の実装対象から除外し、汎用 predicate の抽出が実際の利用例から必要になった場合のみ再検討する。これは検討履歴であり、移管・分類変更を予定する新たな実装 Task ではない。

## 当時の移行・非目標

- 名前・ファイル名・明示 import・decorator call site・tests / type tests・正式 Architecture Specification / Agent Rules を整合して更新する。現行 Map 系の意味契約を維持し、名前だけを目的に独立した変換 Framework を追加しない。
- 同期 throw / native Promise rejection、this / arguments / success result、UseCaseError / RepositoryError / ReadPortError の nominal type 制約、Concrete from の分類・cause / traceId / identity を維持する。
- 明示 try/catch が必要な recovery / cleanup / partial failure 等の既存規則、CQ Execution と Presentation の責務境界を維持する。全 Error mapping API の一括 rename はしない。
- 公開 API の互換性が必要かは実際の利用範囲から判断する。単に旧名を残すための alias を先行追加しない。
- PR #114 と現行 main の正式仕様を起点に、型検査・全テスト・本番 build と独立 Review で behavior が変化しないことを確認する。

関連: [旧 Decorator 設計記録](usecase-error-conversion-decorator.md)、[PR #109](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/109)、[PR #114](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/114)、[Errors and Traceability](../06-errors-and-traceability.md)。
