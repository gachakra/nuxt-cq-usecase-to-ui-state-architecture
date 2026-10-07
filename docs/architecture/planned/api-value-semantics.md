# API Value Semantics（API利用値の意味規定）

> Status: Planned
>
> この文書は API 契約における値の意味規則の策定予定を整理する。ここにある方針は現在の有力な設計方向であり、現在の Architecture Rule として扱わない。

通信境界では、値が存在しないこと、明示的に値が無いこと、空の値を持つことを同一視しない。

この設計では、まず値そのものの意味を定め、その値を POST / PATCH 等の操作へ適用した結果を分けて考える。

```text
Value Semantics
→ 値そのものが何を意味するか

Operation Semantics
→ その値を操作へ適用したとき何が起こるか
```

## Boundary policy（境界方針）

UI / Presentation / Application / Domain では、`null` を原則として値表現に使用しない。

```text
UI / Presentation / Application / Domain

undefined / optional
→ value absence

null
→ 原則使用しない
```

HTTP Transport では、JavaScript / TypeScript 内部表現をそのまま契約へ流さず、Request / Response Schema と Mapper を通して Transport 上の表現へ変換する。

Transport でも `null` を汎用的な absence / clear 記号にはしない。現在の方向性では、明示的な「値なし」を契約として必要とする単一値のプロパティ、または三値を持つ値に限定して許可する。

## Core value semantics（基本値の意味）

現在の基本候補は次のとおり。

```text
property なし / undefined
→ unspecified

null
→ explicit no value

[]
→ explicit empty collection

{}
→ Schema が受理する場合だけ valid object

false
→ explicit boolean false
```

`''` は API 全体の共通 Value Semantics として特別扱いしない。主に UI / Form input の表現として扱う。

重要なのは、`undefined` / `null` / 空値を機械的に相互変換せず、契約上の意味を先に決めてから Validation / Normalization を選ぶこと。

## Undefined and absent property（undefined とプロパティ省略）

API 契約上、`undefined` とプロパティ自体が存在しないことを別の意味として扱わない。

```text
{}
{ value: undefined }

→ Transport 上はいずれも unspecified
```

JSON は `undefined` を値として表現しないため、Request serialization では通常プロパティ自体が省略される。

したがって、`Object.hasOwn(...)` 等を利用して「プロパティあり + undefined」と「プロパティなし」に別の Application 意味を与えることを共通規則にはしない。

## Null（明示的な値なし）

`null` の基本意味は、HTTP method に依存せず次で統一する。

```text
null
→ explicit no value
```

`null = clear command` と定義しない。

PATCH で既存値へ `null` を適用した場合、結果としてその値が解除されるため、操作上は clear に見える。

```text
Value Semantics
null
→ explicit no value

PATCH Operation Semantics
existing value + null
→ no value
→ 結果として clear
```

Transport で `null` を許可するのは、そのプロパティに「明示的な値なし」が契約上必要な場合に限定する。

現在の方向性では主に次を対象とする。

```text
single value property
→ string / number / ID / enum 等
→ nested object 内の property を含む

ternary value
→ 例: true / false / null
```

required / non-nullable な値に `null` を送ることは Validation Error とする。

## PATCH / partial update（PATCH / 部分更新）

PATCH の共通 Operation Semantics は、値の種類ごとに特殊な command を増やすのではなく、次の組み合わせとして考える。

```text
property なし / undefined
→ unspecified
→ 更新しない

property あり
→ supplied value を適用する
```

このため、

```text
name property なし
→ unchanged

name: "Alice"
→ "Alice" を適用

name: null
→ explicit no value を適用
→ 結果として既存値を解除
```

となる。

`null` 自体の意味は POST と PATCH で変えない。

## POST / create（POST / 作成）

POST でも Value Semantics は同じ。

```text
property なし / undefined
→ unspecified

null
→ explicit no value

value
→ explicit value
```

unspecified な項目を Server default とするか、Validation Error とするか、別の初期値を採用するかは endpoint 契約で決める。

POST だけ `null` に別の意味を与えない。

## Collection（コレクション）

Collection 自体は原則 non-nullable とする。

```text
property なし / undefined
→ unspecified

[]
→ explicit empty collection

[value, ...]
→ explicit collection value

null
→ 原則 invalid
```

PATCH で `[]` を適用すると Collection が空になるため、操作上は clear に見える。しかし `[]` の Value Semantics はあくまで「明示的な空 Collection」であり、clear command ではない。

```text
tags property なし
→ unchanged

tags: []
→ empty collection を適用

tags: ['a', 'b']
→ collection value を適用
```

## Object（オブジェクト）

Object 自体も原則 non-nullable とする。

`{}` に clear / remove のような特別な Transport semantics を与えない。`{}` は、その Object Schema が空 Object を正当な値として受理する場合だけ valid な値になる。

```ts
type Address = {
  postalCode: string
  city: string
}
```

この場合、

```text
{}
→ invalid
```

一方、例えばすべてのプロパティが optional で空 Object を正当な値として許可する契約なら、

```text
{}
→ valid empty object
```

となる。

Object 内の個々のプロパティには、それぞれの Schema に応じて通常の Value Semantics を適用する。Nested Object のプロパティが explicit no value を許可するなら、そのプロパティでは `null` を使用できる。

Object 全体を whole replacement とするか、nested partial update とするかは Value Semantics とは別の endpoint 契約として決める。共通規則として `{}` や nested `null` へ暗黙の部分更新 semantics を与えない。

## Empty string（空文字列）

`''` は API 全体の共通 Value Semantics として特別扱いしない。

空文字列は主に UI / Form input で発生するため、その入力を、

```text
valid string
invalid input
undefined へ変換
別の Domain value へ変換
```

のどれとして扱うかは UI / Presentation 側の具体的な入力契約で決める。

Transport Boundary へ到達した `''` は、Schema が許可するなら通常の string value、許可しないなら Validation Error とする。

`''` を共通 helper で自動的に `undefined` / `null` へ変換しない。

## Boolean and ternary state（真偽値と三値状態）

`false` を missing value と扱わない。

```text
boolean
→ true / false

ternary boolean
→ true / false / null
```

三値にするのは「明示的な値なし」に Application / API 上の意味がある場合だけとする。

必要なら `booleanValue` / `ternaryBoolean` 等の語彙を Schema DSL で検討するが、Value Semantics の方を先に決める。

## Optional is not Nullable（省略可能と null 許容は別概念）

次を同義にしない。

```text
optional
nullable
optional + nullable
```

現在の方向性では、

```text
optional
→ unspecified を許可する

nullable
→ explicit no value を許可する
```

と意味を分ける。

特に PATCH では、

```text
optional
→ 更新しないことを表現できる

nullable
→ no value を明示的に適用できる
```

という違いが現れる。

## Validation vs normalization（検証と正規化）

概念上分ける。

```text
Validation
→ この value を契約として受け入れるか

Normalization
→ accepted / candidate value を canonical representation へどう変換するか
```

Zod transform / preprocess で両方を実装する場合でも、責務の意味は混同しない。

特に `null` / `undefined` / `''` を「便利だから」という理由で一律に相互変換しない。

## Request / Response role（リクエスト / レスポンスの役割）

`request-only` / `response-only` は値の意味規則ではなく契約上の役割。

Request / Response の形が似ている場合は、まず Zod `.extend()` 等の合成で十分かを確認する。

Role-specific helper を Schema DSL に先行追加しない。

## Compatibility / evolution（互換性と API 進化）

既知フィールドの意味規則を厳密にすることと、API の進化に対する許容方針を分けて考える。

例:

```text
known field semantics
→ strict

additive response fields
→ compatibility policy として別途判断
```

## Questions to decide（今後決めること）

現在の議論で基本的な Value Semantics はかなり絞られた。残る主な論点は次。

- Response で optional field の省略をどこまで許可し、canonical response representation をどうするか。
- Collection の要素自体に `null` を許可する契約を認めるか。認める場合も Collection 自体の nullable とは分ける。
- クエリパラメータ / パスパラメータ / ヘッダーでは JSON の `null` 表現をそのまま利用できないため、同じ Value Semantics をどこまで適用するか。
- required property を持つ Object 全体の removal が具体的に必要になった場合、`null` / `{}` を汎用化せず、どの明示的な API 契約で表現するか。
- Object の whole replacement / nested partial update を具体的な endpoint でどう使い分けるか。これは Value Semantics ではなく更新契約として Vertical Slice で検証する。

## Design order（設計順序）

```text
Concrete API Contract
→ Value Semantics
→ Validation / Normalization rule
→ repeated pattern
→ Schema DSL vocabulary
```

Schema DSL を先に設計して値の意味規則を後付けしない。
