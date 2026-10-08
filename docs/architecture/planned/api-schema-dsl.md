# API Schema DSL（APIスキーマDSL）

> Status: Planned
>
> Zod 上に API 契約用の薄い語彙を設ける構想。独自の検証 Framework や Zod の置き換えを目的にしない。

この設計は [API Value Semantics](api-value-semantics.md) の確定後に具体化する。

## Goal（目的）

通信境界 で繰り返す 契約上の意味 に名前を与え、Request / Response Schema の意図を読みやすくする。

```text
Zod
→ validation / transform implementation

API Schema DSL
→ repeated API 契約上の意味 の named vocabulary
```

## Non-goals（目的にしないこと）

```text
× Zod replacement
× generic validation framework
× Domain-specific business validation
× UI Form validation framework
× all possible schema combinations の先行網羅
```

## Candidate vocabulary（候補語彙）

現時点の候補であり、確定 API ではない。

```text
Required
├─ requiredValue
├─ requiredArray
└─ requiredObject

Optional
├─ optionalValue
├─ optionalArray
└─ optionalObject

Boolean
├─ booleanValue
└─ ternaryBoolean

Normalization
├─ null → undefined
├─ undefined → null
├─ empty string → undefined
└─ empty string → null
```

追加候補:

```text
nullableValue
optionalNullableValue
nonEmptyArray
patchValue
```

ただし 具体的に繰り返される意味規則 が確認されるまで追加しない。

## Ownership（責務）

汎用的な DSL / Zod helper が Domain / Application 上の意味 を持たないなら `support/` の候補。

Context-specific Schema は引き続き Context Infrastructure が owner。

```text
Context Infrastructure
→ 何を validation するか

HttpApiClient
→ いつ validation するか

Generic API Schema DSL
→ repeated technical Contract vocabulary
```

Domain 固有の helper を 汎用 DSL へ入れない。

## Validation and normalization（検証と正規化）

DSL API を設計するときも概念上分ける。

```text
requiredValue(...)
→ presence / validity semantics

normalizeEmptyStringToUndefined(...)
→ normalization semantics
```

単一 helper で実装する場合でも、名前からどの 意味規則を所有するか読み取れるようにする。

## PATCH semantics（PATCHの意味規則）

PATCH の候補 semantics は [API Value Semantics](api-value-semantics.md) に従い、property presence と value を分けて扱う。

```text
property absence
→ unchanged

internal present + undefined
→ no value を適用する意図
→ Request Mapper で Transport の present + null へ変換

Transport present + null
→ explicit no value を適用
→ 既存値がある場合は結果として clear

present + concrete value
→ concrete value を適用
```

この意味規則が複数 endpoint で安定して繰り返される場合に限り、`patchValue` 等の Named Concept を検討できる。

Shape が同じという理由だけで汎用 helper を作らない。

TravelPlan の基本情報編集では、この Value Semantics を通常の Zod Schema、Request / Response Mapper、
Server apply によって実装検証した。Schema DSL 自体は導入していない。
検証範囲は [API Value Semantics](api-value-semantics.md#implementation-verification実装による検証範囲) を参照する。

## Request / Response composition（リクエスト / レスポンスのスキーマ合成）

Request / Response がほぼ同じ shape で一部 field だけ異なる場合、まず 標準の Zod 合成 を使えるか確認する。

```text
.extend()
.pick()
.omit()
.merge()
```

`requestOnly()` / `responseOnly()` 等の DSL は、標準的な合成 で 意味上の意図が十分表現できない 具体的な必要性 が出た場合のみ検討する。

## Async schema（非同期スキーマ）

現在の transport schema は synchronous `.parse()` 前提。

Async refinement / transform が必要になった場合は `.parseAsync()` と HttpApiClient の 検証の実行方式 を同時に見直す。

DSL 側だけ 非同期抽象 を先行実装しない。

## Extraction rule（抽出ルール）

```text
Concrete Transport Schema
→ repeated Contract Pattern
→ Named Concept
→ reusable DSL vocabulary
```

最低でも複数の 具体的な利用箇所 で 意味上の繰り返し が確認できるまでは、薄い Zod helper のままか 具体 schema に留める。
