# UseCase / Repository Error Conversion Decorator（Historical proposal）

> **Status: Historical proposal / #109・#114 により採用・実装済み。**
>
> 以下は導入前の議論記録。#114 で Read Port 向けの契約も追加し、#117 で公開名を `UseCaseErrorTranslation` / `RepositoryErrorTranslation` / `ReadPortErrorTranslation`、内部名を `ErrorTranslation` とした。旧名は当時の例であり、現行契約は [Errors and Traceability](../06-errors-and-traceability.md) を参照する。後続の命名議論は [Error Translation Naming](error-translation-naming.md) に記録した。
>
> この文書は2026-11-23の議論を記録する。現行の `AGENTS.md` / `docs/agent/`、Architecture Specification、Error契約を変更するものではない。

## 目的・導入前の実装

Nuxt版のConcrete UseCaseでは、Domain validation / Repository operationを `try/catch` で囲み、`TravelPlanFindUseCaseError.from(error)` / `TravelPlanUpdateUseCaseError.from(error)` / `CostEstimateCreateUseCaseError.from(error)` 等でApplication Errorへ意味変換する構造が繰り返される。HTTP Repositoryでも `TravelPlanRepositoryError.from(error)` 等へのInfrastructure Error変換が繰り返される。

個々のError分類はそれぞれのConcrete Error `static from(...)` が所有しており、汎用的な `toUseCaseError()` にDomain/Application Meaningを集約しない。この意味の所有関係を維持したまま、**例外の捕捉と再throwという機械的な周辺処理**だけをDecoratorへ移す案を検証する。

## 検討するAPI

第一候補は標準TypeScriptのMethod Decoratorによる、変換先を明示した**2種類の公開Decorator + 1種類の内部Mechanism**とする。

```ts
// UseCase
@MapUseCaseError(TravelPlanFindUseCaseError.from)
public async execute(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
  return this.repository.find(id)
}

// HTTP Repository
@MapRepositoryError(TravelPlanRepositoryError.from)
public async find(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
  // HTTP取得 / Mapping
}
```

`MapUseCaseError` / `MapRepositoryError` は受け取る変換関数の戻り値をそれぞれ `UseCaseError` / `RepositoryError` に制限する薄いDecorator。内部の `MapError` は **try/catch、指定された `from(error)` の実行、変換後Errorの再throwという共通Mechanismだけ**を持つ。**分類、User Message、traceId抽出、cause chainの構築は指定されたConcrete Error側に残す**。UseCaseの同期的なValidation FailureもPromise Rejectionも、従来の `try/catch` と同じ範囲で捕捉する。元のMethodの `this`、引数とReturn型を維持する。すべての `try/catch` にDecoratorを機械的に適用しない。

### 第一候補のOwnership / Package Boundary

```text
app/framework/error/
├── AppError.ts
├── UseCaseError.ts
├── RepositoryError.ts             # 現在のContext sharedからの移動候補
├── MapUseCaseError.ts             # public: UseCaseError型を要求
├── MapRepositoryError.ts          # public: RepositoryError型を要求
└── internal/MapError.ts           # Framework内部だけのmechanism
```

- `MapError` は技術的には汎用化できるが、**今回はFramework Error Boundaryに参加する専用Mechanism**として所有・使用し、ライブラリの公開APIにはしない。独立した汎用Error MapperやDecorator Frameworkを設計しない。将来別用途で本当に汎用化する必要があれば、その時にOwnershipを再評価する。
- `RepositoryError` 基底クラスは現状 `app/contexts/TravelPlanner/shared/errors/RepositoryError.ts` にある。Domain-specificなError分類を持たないため、**Frameworkの任意採用可能なError Contractへ移す候補**とする。これは現在のArchitecture Specification（Context所有）からの明示的な変更案であり、実装・採用時にはOwner文書、Import、既存テストを整合させる。Concrete `TravelPlanRepositoryError.from()` 等はContext Infrastructureに維持する。Repository Port自体をFramework必須にはしない。
- `framework → support` の内部Importが存在しても、Support全体の公開API化は必要ない。独立ライブラリへの抽出時は**実際に使用するSupport依存だけ**を同梱・移設・外部依存として解決し、Public Exportを別途制御する。現状の `AppError → TraceId`、`ExecutionLogger → Loggers` も同じPackage設計の検討対象。無関係な `Strings` 等を公開したり、一括してFrameworkに移したりしない。
- 公開Decoratorを2種類にするのはLayer名の装飾ではなく**誤ったError変換関数の指定をTypeScriptで検出するため**。ただしDecoratorを付けるMethodが本当にUseCaseかRepositoryかまでは、ErrorのReturn型だけでは証明できない。

### Nominal Brand / static from 契約

`UseCaseError` と `RepositoryError` は共通して `AppError` を継承し構造が似ているため、構造的型付けだけでは相互の誤代入を防げない。各基底クラスに**別々のprivate declare Brand**を設ける案を第一候補とする。

```ts
// 既存の基底型に追加する部分だけの概念例
class UseCaseError extends AppError {
  private declare readonly __useCaseErrorBrand: void
}

class RepositoryError extends AppError {
  private declare readonly __repositoryErrorBrand: void
}
```

`declare` によりRuntime fieldを生成せず、型レベルで区別する。Concrete Errorの `from(error)` が意図しない別BoundaryのErrorを返したとき、`@MapUseCaseError(...)` / `@MapRepositoryError(...)` の指定位置でType Errorにできることを検証する。既存のsubclass、Test Double、型互換性への影響も検証する。

`static from(error)` を**全Concrete Errorクラスに基底クラスの継承だけで強制するとは限らない**。TypeScriptのClass instance側とstatic側の型は異なり、単純なabstract instance methodではstatic factoryを強制できない。まずDecoratorの引数を `(error: unknown) => UseCaseError` / `(error: unknown) => RepositoryError` とし、**利用するConcrete Errorの `from` が存在し、正しいError型を返すこと**をCompile時に検査する。すべてのErrorに不要な `from` を新設する規則とはしない。

## 変えてはならない意味と検証項目

- **UseCaseが内部Errorを必ずcatchし、Concrete UseCaseErrorの意味へ変換する契約を維持する。** Decoratorによる捕捉が従来の `execute()` のValidation、Repository呼び出し、非同期Rejectionまで届くことを確認する。Decoratorで意味変換をCQ Execution側へ移管しない。
- 変換前のOriginal Error、`cause`、`traceId` / Serverとのcorrelationを保持する。すでに該当Concrete Errorだった場合の再変換・二重wrap挙動も確認する。ErrorのCode・Message・Identityは既存テストと比較する。
- Query/Command両UseCaseと代表的HTTP Repositoryで型推論、複数引数、`this` binding、Error経路を検証する。**UseCase/Repositoryの変換関数取り違えがType Errorになる負例テスト**を追加する。Method DecoratorのTypeScript仕様（標準DecoratorとLegacy方式の差）およびNuxt 4のTypeScript/Vite Build・Lint・Test環境で実際にコンパイルできることを確認する。
- `createQueryExecution` のNuxt AsyncData/H3 Error normalization、`createCommandExecution` のinvocation-specific completionとError instance保持、`UiError.from()` によるPresentation変換、Execution Loggerは**今回のDecoratorの責務外**とし、それぞれの既存Semanticsを維持する。
- Decoratorの暗黙性がImport Graph、IDE上の参照検索、Testability、例外の発生箇所の可読性を悪化させないか、従来の明示的 `try/catch` と比較する。効果が限定的または互換性に問題があれば、明示的実装を維持する。

## 当時の実施順・範囲

次の**CQ関連の実装修正に併せて小さく検証**することを候補とする。ただし、CQ ExecutionのPublic APIやCancellation、Query Keyの変更と同一責務だとはみなさず、同じPRで実施する場合も**意味のある独立Commit・テスト**に分ける。CQ修正をDecorator導入のためにBlockしない。

最初は `TravelPlanFindUseCase` 等の代表的な1 UseCaseと、必要な最小限の型検査用Repository例で、現行の `try/catch` と振る舞いが等しいことをTest/Typecheck/Buildで確認する。Repositoryへの本格適用・既存基底クラス移動は互換性を確認して段階的に判断する。Architecture Frameworkへの先行した一括導入や、汎用Interceptor群の設計は行わない。

関連: [CQ UseCases / Execution](../03-cq-usecases-and-execution.md)、[Error and Traceability](../06-errors-and-traceability.md)、[CQ Execution改修案 PR #96](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/96)。
