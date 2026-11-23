# UseCase / Repository Error Conversion Decorator（Planned）

> **Status: Planned / CQ関連改修と併せた小さな実装実験。未実装・未採用の設計候補。**
>
> この文書は2026-11-23の議論を記録する。現行の `AGENTS.md` / `docs/agent/`、Architecture Specification、Error契約を変更するものではない。

## 目的・現行実装

Nuxt版のConcrete UseCaseでは、Domain validation / Repository operationを `try/catch` で囲み、`TravelPlanFindUseCaseError.from(error)` / `TravelPlanUpdateUseCaseError.from(error)` / `CostEstimateCreateUseCaseError.from(error)` 等でApplication Errorへ意味変換する構造が繰り返される。HTTP Repositoryでも `TravelPlanRepositoryError.from(error)` 等へのInfrastructure Error変換が繰り返される。

個々のError分類はそれぞれのConcrete Error `static from(...)` が所有しており、汎用的な `toUseCaseError()` にDomain/Application Meaningを集約しない。この意味の所有関係を維持したまま、**例外の捕捉と再throwという機械的な周辺処理**だけをDecoratorへ移す案を検証する。

## 検討するAPI

第一候補は標準TypeScriptのMethod Decoratorによる、変換先を明示した宣言。

```ts
@MapUseCaseError(TravelPlanFindUseCaseError.from)
public async execute(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
  return this.repository.find(id)
}
```

`MapUseCaseError` は例外を捕捉して指定された `from(error)` を呼び、変換されたErrorをthrowするだけのMechanism。**分類、User Message、traceId抽出、cause chainの構築は指定されたConcrete Error側に残す**。UseCaseの同期的なValidation FailureもPromise Rejectionも、従来の `try/catch` と同じ範囲で捕捉する。元のMethodの `this`、引数とReturn型を維持する。

HTTP Repository向けに `@MapRepositoryError(TravelPlanRepositoryError.from)` 等を共通化するかは、UseCase側で成立した後に別途判定する。UseCaseとRepositoryで共有する `MapError` Mechanismを設けるか、その命名・配置は確定しない。すべての `try/catch` にDecoratorを機械的に適用しない。

## 変えてはならない意味と検証項目

- **UseCaseが内部Errorを必ずcatchし、Concrete UseCaseErrorの意味へ変換する契約を維持する。** Decoratorによる捕捉が従来の `execute()` のValidation、Repository呼び出し、非同期Rejectionまで届くことを確認する。Decoratorで意味変換をCQ Execution側へ移管しない。
- 変換前のOriginal Error、`cause`、`traceId` / Serverとのcorrelationを保持する。すでに該当Concrete Errorだった場合の再変換・二重wrap挙動も確認する。ErrorのCode・Message・Identityは既存テストと比較する。
- Query/Command両UseCaseで型推論、複数引数、`this` binding、Error経路を検証する。Method DecoratorのTypeScript仕様（標準DecoratorとLegacy方式の差）およびNuxt 4のTypeScript/Vite Build・Lint・Test環境で実際にコンパイルできることを確認する。
- `createQueryExecution` のNuxt AsyncData/H3 Error normalization、`createCommandExecution` のinvocation-specific completionとError instance保持、`UiError.from()` によるPresentation変換、Execution Loggerは**今回のDecoratorの責務外**とし、それぞれの既存Semanticsを維持する。
- Decoratorの暗黙性がImport Graph、IDE上の参照検索、Testability、例外の発生箇所の可読性を悪化させないか、従来の明示的 `try/catch` と比較する。効果が限定的または互換性に問題があれば、明示的実装を維持する。

## 実施順・範囲

次の**CQ関連の実装修正に併せて小さく検証**することを候補とする。ただし、CQ ExecutionのPublic APIやCancellation、Query Keyの変更と同一責務だとはみなさず、同じPRで実施する場合も**意味のある独立Commit・テスト**に分ける。CQ修正をDecorator導入のためにBlockしない。

最初は `TravelPlanFindUseCase` 等の代表的な1 UseCaseで、現行の `try/catch` と振る舞いが等しいことをTest/Typecheck/Buildで確認する。成立を確認できた後に他のUseCaseやConcrete Repositoryへ段階展開するか判断する。Architecture Frameworkへの先行した一括導入や、汎用Interceptor群の設計は行わない。

関連: [CQ UseCases / Execution](../03-cq-usecases-and-execution.md)、[Error and Traceability](../06-errors-and-traceability.md)、[CQ Execution改修案 PR #96](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/96)。
