# Query Data Mutation（クエリデータの局所更新）

> Status: Planned
>
> この文書は、取得済みの `QueryExecution.data` を client-side で局所的に更新するための `QueryDataMutation` / `createQueryDataMutation` 構想を整理する。ここにある候補を現在の Architecture Rule や確定 API として扱わない。

## Goal（目的）

一覧や詳細表示などで、すでに取得済みの Query data の一部だけを再取得せず更新したい場合に、毎回同じ null check / array check / index check / property update を利用側へ散在させない。

```text
QueryExecution.data
        ↓
createQueryDataMutation
        ↓
controlled client-side data mutation
```

対象は **QueryExecution の `data` のみ**。

```text
QueryExecution
├─ data       ← QueryDataMutation の対象
├─ error
├─ status
├─ pending
├─ execute
├─ refresh
└─ clear
```

`error` / `status` / `pending` 等の Execution State 全体を変更する仕組みにはしない。そのため、候補名は `QueryStateMutation` ではなく `QueryDataMutation` とする。

## Command との境界

`QueryDataMutation` は Application state change request ではない。

```text
Command
→ Application state change request
→ server / Application の正となる状態を変更する

QueryDataMutation
→ already loaded Query data の client-side mutation
→ 表示中の Reactive data を局所的に追従させる
```

Query data を更新したことを、Command の成功や server-side state change と同一視しない。

## Default synchronization policy（既定の同期方針）

Command 成功によって Query result が stale になる場合は、引き続き関連 Query の `refresh()` を既定とする。

```text
Command success
→ related QueryExecution.refresh()
→ authoritative source から再取得
```

`QueryDataMutation` はこれを置き換える既定 mechanism ではない。

再取得コスト、UI responsiveness、一覧中の一部更新などの具体的な要件から、取得済み Query data を直接同期する意味が明確な場合に利用する候補とする。

## Candidate operations（操作候補）

単一値、Object、Array、Array item 等の違いに応じた mutation vocabulary を検討する。

候補:

```text
root value
├─ replace

object
├─ patch
└─ property update

array
├─ replace
├─ append
├─ remove
└─ clear

array item
├─ replaceAt
├─ patchAt
├─ removeAt
└─ property update
```

具体的な API 名や網羅範囲は未確定。

万能な mutation DSL を先に設計せず、実際に繰り返される操作から抽出する。

## Guard responsibilities（防御処理）

利用側で繰り返しやすい防御処理を内部化する候補。

```text
data === undefined
data === null
array target validation
index < 0
index >= length
missing object target
```

例えば一覧 item の更新で毎回次のような処理を直接書くことを減らす。

```ts
if (!query.data.value) {
  return
}

if (index < 0 || index >= query.data.value.length) {
  return
}

query.data.value[index] = updatedItem
```

ただし invalid target を常に silent no-op にするか、boolean / result object 等で適用結果を返すかは未確定。

## `deep` semantics（deep設定との関係）

`createQueryDataMutation` は QueryExecution の `deep` 設定を検査・推測・補正しない。

```text
QueryExecution
→ Reactive observation semantics を決める

QueryDataMutation
→ 与えられた Query data を mutation する
```

Nested property / array item を同じ identity のまま直接変更し、その変更を Reactive に観測する必要がある QueryExecution は、利用側が `deep: true` として構成する。

`deep: false` の Query data に nested mutation を行う場合、その reactive semantics は caller が理解して利用する。

`QueryDataMutation` が `deep` を自動判定して clone / replace へ切り替える仕組みは導入しない。

## Candidate usage（利用イメージ）

API は未確定だが、利用イメージは次のような形を候補とする。

```ts
const planListQueryDataMutation =
  createQueryDataMutation(planListQuery.data)

planListQueryDataMutation.replaceAt(index, updatedPlan)
```

Object property の更新や Array 全体の置換なども、同じ `QueryExecution.data` ownership の中で扱える形を検討する。

## Ownership（責務）

Architecture 共通 mechanism として成立する場合は `app/framework/cq-execution/` の responsibility 候補。

Context 固有の lookup rule、Domain-specific merge rule、ID comparison、Application Meaning を generic mechanism へ持ち込まない。

例えば `planId` の意味や「どの Plan を更新対象とみなすか」といった Domain-specific rule は利用側 / Context 側が所有する。

## Non-goals（目的にしないこと）

```text
× Command の代替
× server-side state change
× optimistic concurrency control
× automatic cache invalidation framework
× QueryExecution の error / status / pending mutation
× deep setting の自動検知・補正
× Domain-specific merge semantics の共通化
× all possible collection operations の先行実装
```

Optimistic update が必要になった場合でも、server rollback / failure recovery / concurrent update 等の意味規則をこの helper へ暗黙に持ち込まない。必要な場合は別途具体的な contract を設計する。

## Questions to decide（今後決めること）

- `createQueryDataMutation` の入力を `QueryExecution.data` の reactive source に限定するか。
- root value / Object / Array を1つの API で扱うか、型ごとに surface を分けるか。
- invalid target / invalid index を silent no-op、boolean、result object、throw のどれで表すか。
- index-based operation 以外に predicate / key-based operation を共通 API として持つか。
- nested property update の API をどこまで提供するか。
- immutable replacement と in-place mutation をどう使い分けるか。
- logging / debug hook を持たせる具体的な必要性があるか。
- Optimistic update と単純な client-side synchronization の境界をどう定義するか。

## Design order（設計順序）

```text
Concrete Query data update
→ repeated null / index / collection handling
→ stable mutation semantics
→ QueryDataMutation vocabulary
→ reusable Framework mechanism
```

具体的な Vertical Slice で必要な操作を確認しながら API を絞り込み、generic mutation framework を先行して作らない。
