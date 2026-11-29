# Structured Query Key / QueryExecution Factory / Invalidation — 設計候補

> **Status: Proposal / 未採用（2026-11-21）。**
>
> 本文は今後の比較・検証のための候補であり、Architecture Specification、実装指示、既存APIの変更決定ではない。
> 特に **Query Group Invalidation / Tagは Idea only（着想段階）**。導入・実装・優先順位・API名・再取得Policyのいずれも未決。
> 確定済みの責務とSemanticsは [CQ UseCases and Execution](../03-cq-usecases-and-execution.md) を優先する。

## 1. 現行契約と検討動機

現在の `createQueryExecution(key: string, useCase, queryBuilder, options)` は、Nuxt `useAsyncData` の文字列KeyをそのままQuery StateのIdentityに使用する。

- 同一Keyでは `data` だけでなく `error` / `status` / `isPending` を含むQuery Lifecycleを共有する。
- 同じResource・UseCase・Inputでも、画面のFreshness、Error、Retry、Form置換等のLifecycleを共有しないなら異なるKeyを使用する。
- UseCaseからKeyを暗黙生成せず、UI/Executionを構成する側が明示する。
- `refresh()` は実行時点のQuery Inputを再構成してQueryを実行する。現行Executionは汎用Stale/Invalidated Stateを所有しない。
- SSR中にもAsyncData / QueryExecutionのReactive Stateは遷移し、`watchQueryExecution` がServer上で既存Dataや更新を観測し得る。SSRのRequest単位のNuxt App StateとHydration後のBrowser Stateを、Server常駐の共有Query Cacheとして扱わない。

現行Identity契約を守りながら、文字列連結より意図を読み取りやすいKey構成と、Concept-owned APIの可能性を評価する。

## 2. Structured Query Key（比較的具体的なProposal）

文字列Keyを維持したまま、Readonly Tuple形式も受付可能にする案。

```ts
type QueryKey =
  | string
  | readonly (string | number)[]
```

```ts
const planDetailQuery = QueryExecution.create(
  ['travel-plan', planId, 'detail'],
  planFindUseCase,
  () => ({ id: planId }),
)
```

これは **Query Identityの構造化** の候補であり、Prefix Matchingや一括無効化の採用を意味しない。Keyの各SegmentはDomain ID、Page Purpose、実際のInputなどから必要な範囲で明示する。UseCase名だけで共有を強制しない。

Nuxt AsyncDataへ渡す際には安定した文字列への正規化が必要。検証項目：

- String KeyとStructured KeyのNamespace衝突防止、およびSegment境界・型（`1` vs `'1'`）の識別。
- SSR / Hydration / Client Navigationで同じKeyを確実に再現できること。ObjectやFunction等の可変・非シリアライズ値は初期案に含めない。
- 公開 `QueryExecution.key` が元のStructured Keyを返すか、内部正規化済み文字列を返すか。
- 既存文字列Keyとの完全な後方互換、およびSame Key時のNuxt AsyncData option整合。
- Dynamic InputとKeyの関係を明示し、Input更新だけで誤って古いStateを共有しないこと。
- 同じResourceのDetail / Edit / Budgetなどを別Lifecycleへ分離する既存契約を維持すること。

先回りでGeneric Query Key DSLを大規模実装しない。

## 3. Named Key Factory（Proposal / 未採用）

Keyの構築規則を、IDEで発見可能な小さなNamed Conceptへまとめる案。

```ts
export const TravelPlanQueryKey = {
  Detail: (id: string) =>
    ['travel-plan', id, 'detail'] as const,

  Edit: (id: string) =>
    ['travel-plan', id, 'edit'] as const,

  Budget: (id: string) =>
    ['travel-plan', id, 'budget'] as const,
}
```

`TravelPlanQueryKey.Detail(planId)` のように利用する。命名、配置、Key要素の順序、UI Scope / Context Ownershipはまだ決定しない。Query KeyはUI Execution Identityなので、Domain ModelやUseCaseの純粋なOperationと混同しない。全Contextの巨大Registryも作らない。

## 4. Concept-owned Factory API（Proposal / 未採用）

現行の `createQueryExecution(...)` を残しながら、同じ実装へのAliasとして `QueryExecution.create(...)` を公開する候補。

**Namingの第一候補は `QueryExecution.create()`**。比較対象として `QueryExecution.new()`、`QueryExecution.use()` を残す。

| 候補 | 意味・検討点 |
| --- | --- |
| `QueryExecution.create()` | UseCaseとNuxt AsyncDataを接続し、Executionを構成するFactoryという意味を明確化。**第一候補** |
| `QueryExecution.new()` | Instance生成の意味は明確だが、既存AsyncDataへのKeyed State接続まで含む挙動を表現できるか |
| `QueryExecution.use()` | Composableとの親和性はあるが、既存Executionの取得なのか新規構成なのかが曖昧になり得る |
| `createQueryExecution()` | 現行契約。移行・互換・二重API公開の扱いは未決 |

TypeScriptではInterfaceと同名Valueが共存可能で、同じFactoryへの参照によりImplementationを二重化せずに済む。ただし、Module依存、Runtime Import、Generic推論、IDE検索性、Public APIの推奨入口を検証する。

名称を変更しても、Nuxt `useAsyncData` に依存する呼び出し可能なSetup Context / Effect Scopeの制約は変わらない。JSDoc等で説明する。

## 5. Invalidationの2つのScope（**Idea only**）

利用者の着想は **全体/複数Queryへの操作** と **単体Queryへの操作** を区別すること。

```ts
// 全体/複数Queryへの操作：概念例。未実装・未決。
QueryExecution.invalidateCache(tags)

// 単体Queryへの操作：概念例。未実装・未決。
planQuery.invalidateCache()

// 現行の即時実行API
await planQuery.refresh()
```

`QueryCache.invalidate(...)` のような別Concept所属も比較対象であり、Cache Registryを作ると決定したわけではない。

**`invalidateCache()` と `refresh()` は、意味を分けるなら異なる。**

- `refresh()` は対象Queryを**今、再実行する**既存Operation。
- `invalidateCache()` は対象結果を**古いものとみなす**候補。再Fetchするか、次回利用まで遅延するか、既存Dataを保持するか等は未決。
- `clear()` は現在のAsyncData実行状態をResetする既存Operation。Stale化やCache Registryからの削除と同義にしない。

現行Nuxt AsyncDataにはTanStack型の一般的Stale/Invalidation Stateはない。単に `refresh()` を呼ぶAliasなら新APIを追加する価値が小さい。仮のメソッド名からSemanticsを逆算して仕様化しない。

### 5.1 Grouping方式も未決

- Structured KeyのPrefix Matching
- Queryごとの複数Tag（Key Identityと独立）
- Explicit Key Set
- 必要なQuery Instanceへの直接`refresh()`（**現行方式**）

Tagの同一性はQuery Lifecycleの共有を意味しない。横断Invalidationを採用する場合は、対象Queryの登録・解除、Unmount後の扱い、SSR Request Isolation、Cache Lifetime、重複取得、Form初期値置換、Concurrent Refreshを検証する。

**本節はIdea onlyであり、具体的機能追加の計画・実装承認を表さない。** 必要なVertical Sliceが現れるまで既存の対象Queryを直接`refresh()`する方針を保持する。

## 6. 段階的な検証とNon-goals

先に比較対象として検証するのは、Structured Keyの型・正規化・Identityと、Concept-owned Factory Aliasの発見性・型推論。双方とも採用決定ではない。

Tag Invalidation、Global Registry、Stale Policy、GC/TTL、自動Refetchは後続の独立候補。現時点で不要なFramework一般機構を実装しない。

この文書は **Nuxt Repository内の候補のみ** を扱う。他Frameworkの独立した研究・実装方針を本Repositoryの確定規範として流入させない。
