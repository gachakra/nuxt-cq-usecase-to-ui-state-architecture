# API Value Semantics（API利用値の意味規定）

> Status: Planned
>
> この文書は API 契約における値の意味規則の策定予定を整理する。ここにある方針は現在の有力な設計方向であり、現在の Architecture Rule として扱わない。

通信境界では、プロパティ自体が存在しないこと、プロパティは存在するが値が無いこと、空の値を持つことを同一視しない。

この設計では、値そのものの意味と、その値を POST / PATCH 等の操作へ適用した結果を分けて考える。

```text
Value Semantics
→ 値そのものが何を意味するか

Operation Semantics
→ その値を操作へ適用したとき何が起こるか
```

## Implementation verification（実装による検証範囲）

TravelPlan の基本情報編集で、次を concrete Vertical Slice として実装・検証した。

- Response の description absence を Domain の own property absence として保持する。
- 共通 Application Input の description は optional。全 Content 更新は省略 / undefined をどちらも説明なしとし、Request Mapper が PUT の description を常に出力する。値なしは null、具体値は string へ写す。
- Domain description は引き続き optional。POST は omission / null / string、全 Content 置換 PUT は required nullable を受理する。
- Form の description の空入力を present + undefined に変換し、Server 適用・再取得まで値なしを保持する。
- whitespace を含む description と、highlights の [] をそのまま保存・再取得する。
- PATCH は strict title-only Rename に限定し、全 Content 編集は PUT へ分離する。PUT の省略 / 不正値 / unknown ID は保存しない。
- 保存成功後は詳細へ SPA 遷移する。遷移先の取得失敗は保存と区別し、Detail の Retry で復旧する。

現在の実装と検証経路は [Implementation Notes](../../implementation-notes.md#travelplanner--contentform--http-operationpr-41) を参照する。
HTTP / JSON / Server apply は `tests/contexts/TravelPlanUpdateFlow.test.ts`、画面の復旧操作と Query identity は
`tests/ui/TravelPlanPages.test.ts` で確認する。

この検証は上記の具体的な契約を対象とする。nested Object update、ternary boolean、JSON Body 以外の
Transport 表現、Schema DSL の抽出は引き続き未検証であり、この文書全体を current Architecture Rule へ昇格しない。

## Boundary policy（境界方針）

UI / Presentation / Application / Domain では、`null` を原則として値表現に使用しない。

内部では、プロパティの存在とその値を別の意味として扱う。

```text
property なし
→ その Object / Operation にその項目が存在しない

property あり + undefined
→ 項目は存在するが value が無い

property あり + value
→ 項目が存在し value がある

null
→ 原則使用しない
```

HTTP Transport では、JavaScript / TypeScript 内部表現をそのまま契約へ流さず、Request / Response Schema と Mapper を通して Transport 上の表現へ変換する。

`undefined` は JSON value として表現できないため、内部の `present + undefined` を Transport へ渡す場合は、その API Contract が定める explicit no value representation へ変換する。現在の基本候補は `null`。

```text
UI / Presentation / Application / Domain
property あり + undefined
        ↓ Request Mapper
HTTP Transport
property あり + null
```

## Property presence and value（プロパティの存在と値）

この設計では、property absence と `undefined` を同一視しない。

```text
{}
→ property なし

{ value: undefined }
→ property あり + no value
```

この違いを部分更新の対象指定へ使う場合、Application Operation の候補は次になる。

```text
property なし
→ その Operation の対象外

property あり + undefined
→ その Operation の対象で、適用する value は no value

property あり + concrete value
→ その Operation の対象で、具体的な value を適用
```

これは全 Operation に共通する省略時の規則ではない。現在の TravelPlan の全 Content 更新では、
渡された Content が置換後の全値を表すため、description の省略も説明なしとして適用する。
値の representation と、それを更新対象へ適用する operation の契約を分けて定義する。

TypeScript でも、この違いを表現する必要がある場合は次を区別する。

```ts
type OptionalValue = {
  value?: string
}

type PresentButMaybeNoValue = {
  value: string | undefined
}
```

`exactOptionalPropertyTypes` を利用する場合、この差をより明示的に型へ反映できる。

strictNullChecks と併用した場合、`field?: T` は省略可だが明示 undefined は不可、`field: T | undefined` はキー必須で値なし可、`field?: T | undefined` は双方可。optional の読み取り型は引き続き undefined を含み得る。これは全 property の宣言を強制する Option ではない。型の区別と runtime の own property / JSON serialization は別の契約である。

#115 の帰着日任意化（必須 endDate: string | undefined、HTTP / Store の必須 end_date: string | null、Form の空文字）を具体例に、採用時は Nuxt 生成 tsconfig を含む app / server / tests の effective options、Zod inferred type、Partial、Mapper、Form、fixtures、CQ framework / external library types への影響を調査する。Compiler Option の有効化は独立した判断とし、型エラーを消すための一律 undefined union 追加・cast・optional 化は避ける。CalendarDate 等の日付型の候補は [Date / Time Value Concepts](date-time-value-concepts.md) に記録する。

JSON serialization が `undefined` property を省略することを理由に、内部の意味まで property absence と同一化しない。Transport へ渡す前に Request Mapper が意味を保ったまま変換する。

関連する実装済み Support: [Own Property Mapping](map-own-properties.md)（#117）。明示的な own property のみを変換し、absence / explicit undefined を維持する。Domain / Application の部分更新の意味は Support 側に移さない。現行の型・null prototype 契約は実装 JSDoc と [実装記録](../../plans/architecture-naming-and-own-properties.md) を参照。

## Core value semantics（基本値の意味）

現在の基本候補は次のとおり。

```text
property なし
→ property absence

undefined
→ internal no value

null
→ transport explicit no value

[]
→ explicit empty collection

{}
→ Schema が受理する場合だけ valid object

false
→ explicit boolean false
```

`''` は API 全体の共通 Value Semantics として特別扱いしない。主に UI / Form input の表現として扱う。

重要なのは、`undefined` / `null` / 空値を機械的に同一視せず、Boundary ごとの意味を先に決めてから Validation / Normalization を選ぶこと。

## Null（明示的な値なし）

Transport における `null` の基本意味は、HTTP method に依存せず次で統一する。

```text
null
→ explicit no value
```

`null = clear command` と定義しない。

PATCH で既存値へ `null` を適用した場合、結果としてその値が無くなるため、操作上は clear に見える。

```text
Value Semantics
null
→ explicit no value

PATCH Operation Semantics
existing value + null
→ no value
→ 結果として clear
```

Transport で `null` を許可するのは、その value に「明示的な値なし」が契約上必要な場合に限定する。

現在の方向性では主に次を対象とする。

```text
single value
→ string / number / ID / enum 等
→ nested Object 内の property を含む

ternary value
→ 例: true / false / null
```

property requiredness と nullability は独立した制約として扱う。

```text
required property
→ property absence を許可しない

optional property
→ property absence を許可する

nullable value
→ null を許可する

non-nullable value
→ null を許可しない
```

したがって required でありながら nullable な property も成立する。

```ts
const schema = z.object({
  approved: z.boolean().nullable(),
})
```

この場合は `{ approved: null }` が valid で、`{}` は invalid。property が required であることだけを理由に `null` を拒否しない。

## PATCH / partial update（一般的な候補。現在の TravelPlan は Rename のみ）

PATCH では property presence が更新対象を表す。

内部表現では次のように考える。

```text
property なし
→ 更新対象外
→ unchanged

property あり + undefined
→ no value へ更新

property あり + value
→ value へ更新
```

Transport では `undefined` を JSON value として送れないため、Request Mapper で explicit no value に変換する。

```text
Application
{ description: undefined }

↓ Request Mapper

HTTP Request
{ description: null }
```

一方、

```text
Application
{}

↓ Request Mapper

HTTP Request
{}
```

なら `description` は更新対象外となる。

Transport 上では次のように見える。

```text
description property なし
→ unchanged

description: "hello"
→ "hello" を適用

description: null
→ explicit no value を適用
→ 結果として既存値を解除
```

`null` 自体の Value Semantics は POST と PATCH で変えない。

## POST / create（POST / 作成）

POST でも Value Semantics は同じ。

```text
property なし
→ property absence

null
→ explicit no value

value
→ explicit value
```

property absence を Server default とするか、Validation Error とするか、別の初期値を採用するかは endpoint 契約で決める。

POST だけ `null` に別の意味を与えない。

## Response（レスポンス）

Response でも property absence / explicit no value / concrete value の基本的な Value Semantics は変えない。

Transport Response に property が無ければ、内部 Object でもその property が存在しない形へ変換できる。

```text
HTTP Response
{}

↓ Response Mapper

Domain / Application Object
{}
```

UI がその property に対応する入力項目を必要とするかどうかは別の Presentation concern。

例えば Response / Domain Object に `description` が存在しなくても、編集 Form がその入力項目を必要とするなら、Presentation で UI 用の field を構築できる。

```text
Domain / Application
description property なし

↓ Presentation

EditForm
description: ''
```

または UI の目的に応じて `undefined` を使うこともできる。

逆に、Response が多数の property を持っていても、Rename Form が `name` だけを扱うなら、その Form から生成される Application Input / Request には他の property を含めない。

```text
Full Response
name
description
address
...

↓ Rename Form

name

↓ Operation-specific HTTP Request

name のみ
```

Response の完全な shape を、そのまま Form や PATCH Request の shape としない。

## Form empty string（Form の空文字列）

`''` は主に UI input representation として扱う。

```text
''
→ input が空であることを表す UI representation
```

`''` を常に trim したり、常に同じ Domain value へ変換したりしない。

例えば、

```text
'   '
'  文章  '
```

は空文字列ではなく、whitespace 自体に意味がある可能性がある。共通処理で `trim()` しない。

現在の基本方向では、空入力が「値なし」を意味する field については Presentation で `''` を内部の `undefined` へ変換し、その後 Request Mapper で Transport の `null` へ変換する。

```text
Form
description: ''

↓ Presentation conversion

Application / Domain
description: undefined

↓ Request Mapper

HTTP Transport
description: null
```

ただし `''` 自体が valid value である field では、この変換を行わない。

したがって `'' → undefined` は global string normalization ではなく、具体的な Form / field の意味に基づく Presentation conversion とする。

現時点では、`''` を型レベルで一律に禁止するための `NonEmptyString` のような共通 branded type は導入しない。

```text
Boundary validation / conversion で十分
→ 共通型を追加しない

複数箇所で共有する invariant として具体的必要性が生じる
→ その時点で NonEmptyString 等を検討

特定 Domain Concept の invariant
→ PlanTitle 等、その Concept 自身が所有することを優先
```

## Collection（コレクション）

Collection 自体は原則 non-nullable とする。

```text
property なし
→ property absence

[]
→ explicit empty collection

[value, ...]
→ explicit collection value

null
→ Collection 自体の値としては原則 invalid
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

Collection の要素はそれぞれ独立した value として Schema を持つ。

したがって、Collection 自体を nullable にしないことと、Collection element に `null` を許可することは別問題。

```text
Array<string>
→ null element は invalid

Array<string | null>
→ null element を Contract が許可
```

element の `null` が何を意味するかは、その element の API Contract で決める。

UI / Presentation / Application / Domain へ変換するときは、Transport の `null` をそのまま漏らさず、内部の no value representation または適切な Named Concept へ変換する。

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

一方、例えばすべての property が optional で空 Object を正当な値として許可する契約なら、

```text
{}
→ valid empty object
```

となる。

Object 内の個々の property はそれぞれ独立した value として通常の Value Semantics を持つ。Nested Object 内の単一値が explicit no value を許可するなら、その Transport property では `null` を使用できる。

Object 全体を whole replacement とするか、nested partial update とするかは Value Semantics とは別の endpoint 契約として決める。共通規則として `{}` や nested `null` へ暗黙の部分更新 semantics を与えない。

required property を持つ Object 全体の removal が必要になった場合も、Persistence 方式だけを理由に事前の共通規則を追加しない。具体的な Domain / Application Operation が必要になった時点で、その API Contract を決める。

## Boolean and ternary state（真偽値と三値状態）

`false` を missing value と扱わない。

```text
boolean
→ true / false

ternary boolean
→ true / false / no value
```

Transport で三値を表現する場合、no value の canonical representation として `null` を利用できる。

三値にするのは「明示的な値なし」に Application / API 上の意味がある場合だけとする。

必要なら `booleanValue` / `ternaryBoolean` 等の語彙を Schema DSL で検討するが、Value Semantics の方を先に決める。

## Optional is not No Value（項目省略と値なしは別概念）

property absence と property value の no value を同義にしない。

```text
property なし
→ 項目自体が存在しない

property あり + undefined
→ 内部で explicit no value

property あり + null
→ Transport で explicit no value
```

特に PATCH では、

```text
property なし
→ 更新対象外

property あり + no value
→ no value を更新対象へ適用
```

という違いが現れる。

TypeScript の optional property と `T | undefined` は、この意味差を表すため必要に応じて使い分ける。

## Validation vs normalization（検証と正規化）

概念上分ける。

```text
Validation
→ この value を契約として受け入れるか

Normalization / Conversion
→ Boundary を越えるときに value representation をどう変換するか
```

Zod transform / preprocess や Mapper で実装する場合でも、責務の意味は混同しない。

特に `null` / `undefined` / `''` を「便利だから」という理由で一律に相互変換しない。

## Request / Response role（リクエスト / レスポンスの役割）

`request-only` / `response-only` は値の意味規則ではなく契約上の役割。

Request / Response の形が似ている場合は、まず Zod `.extend()` 等の合成で十分かを確認する。

Role-specific helper を Schema DSL に先行追加しない。

## Compatibility / evolution（互換性と API 進化）

既知 field の意味規則を厳密にすることと、API の進化に対する許容方針を分けて考える。

例:

```text
known field semantics
→ strict

additive response fields
→ compatibility policy として別途判断
```

## Questions to decide（今後決めること）

現在の議論で基本的な Value Semantics はかなり絞られた。残る主な論点は次。

- クエリパラメータ / パスパラメータ / ヘッダーでは JSON の `null` 表現をそのまま利用できないため、Body と同じ Value Semantics をどこまで適用するか。
- Object の whole replacement / nested partial update を具体的な endpoint でどう使い分けるか。これは Value Semantics ではなく更新契約として Vertical Slice で検証する。
- required property を持つ Object 全体の removal が具体的な Domain Operation として必要になった場合、どの API Contract で表現するか。
- `'' → undefined` の Presentation conversion に繰り返しパターンが現れた場合、どこまで共通 helper 化するか。共通型や大きな DSL は具体的必要性が出るまで追加しない。

## Design order（設計順序）

```text
Concrete API Contract
→ Value Semantics
→ Boundary Conversion / Validation rule
→ repeated pattern
→ Schema DSL vocabulary
```

Schema DSL を先に設計して値の意味規則を後付けしない。
