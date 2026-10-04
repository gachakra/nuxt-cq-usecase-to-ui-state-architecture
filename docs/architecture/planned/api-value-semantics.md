# API Value Semantics（API利用値の意味規定）

> Status: Planned
>
> この文書は API 契約における値の意味規則 の策定予定を整理する。ここにある候補を 現在の Architecture Rule として扱わない。

通信境界 では、値が存在しないこと・空であること・明示的に解除することを同一視しない。

現在、少なくとも次の意味境界を明確化する必要がある。

```text
property なし
undefined
null
[]
''
false
```

## Current direction（現在の方向性）

既存の設計検討では、次を基本候補としている。

```text
undefined
→ property なし / unspecified

null
→ explicit no value

[]
→ 明示的な空 collection

''
→ explicit empty string

false
→ explicit boolean false
```

ただし 契約ごとに正規化 が必要な場合はあり得る。

重要なのは、`undefined` / `null` / 空値 を機械的に同一視せず、**契約上の意味 を先に決めてから 正規化を選ぶ**こと。

## Optional is not Nullable（省略可能とnull許容は別概念）

次を同義にしない。

```text
optional
nullable
optional + nullable
```

例えば「field 自体が省略可能」と「field は存在するが 値が無い」は別 契約上の意味 になり得る。

## PATCH / partial update（PATCH / 部分更新）

特に PATCH / 部分更新 では、同じ Type の形 でも 値の有無 に Application / Transport 上の意味 が生じる。

候補となる意味規則:

```text
undefined / absent
→ unchanged

null
→ clear

value
→ replace
```

これはまだ 一般規則 として確定していない。具体的な endpoint の 更新時の意味規則 を通して検証する。

## Empty string（空文字列）

`''` を次のどれとして扱うかは field の契約 ごとに決める。

```text
valid explicit empty string
invalid value
undefined へ normalize
null へ normalize
```

UI Form の 空入力の意味規則 と HTTP 契約上の意味 を自動的に同一視しない。

## Empty collection（空コレクション）

`[]` は通常 明示的な空 collection を表す 候補。

```text
undefined / absent
→ not specified

[]
→ specified as empty
```

ただし endpoint の意味規則で差がない場合は、その事実を Contract として明示する。

## Boolean and ternary state（真偽値と三値状態）

`false` を missing value と扱わない。

```text
boolean
→ true / false

ternary boolean
→ true / false / no value
```

必要なら `booleanValue` / `ternaryBoolean` 等の語彙を Schema DSL で検討するが、Value Semantics の方を先に決める。

## Validation vs normalization（検証と正規化）

概念上分ける。

```text
Validation
→ この value を Contract として受け入れるか

Normalization
→ accepted / 候補 value を canonical transport representation へどう変換するか
```

Zod transform / preprocess で両方を実装する場合でも 責務 の意味は混同しない。

## Request / Response role（リクエスト / レスポンスの役割）

`request-only` / `response-only` は 値の有無の意味規則 ではなく 契約上の役割。

Request / Response の 形が似ている場合は、まず Zod `.extend()` 等の 合成 で十分かを確認する。

Role-specific helper を Schema DSL に先行追加しない。

## Compatibility / evolution（互換性とAPI進化）

既知 field の意味規則 を厳密にすることと、API の進化に対する許容方針 を分けて考える。

例:

```text
known field semantics
→ strict

additive response fields
→ compatibility policy として別途判断
```

## Questions to decide（今後決めること）

- `undefined` と property なし を 実行環境 / JSON 境界 でどう扱うか。
- Request body で `undefined` をどこまで許可するか。
- Response 契約 で `undefined` を許可するか、それとも JSON 表現 として `null` / absent に限定するか。
- PATCH / 部分更新 で `undefined = unchanged`, `null = clear` を general 語彙 にするか。
- 空文字列の正規化 を 共通 helper にする条件は何か。
- Empty collection / nullable collection の意味をどう定めるか。
- Boolean / ternary boolean の canonical representation をどうするか。
- Query parameter / path parameter / header へ同じ意味規則 を適用するか。

## Design order（設計順序）

```text
Concrete API Contract
→ Value semantics
→ Validation / normalization rule
→ repeated pattern
→ Schema DSL 語彙
```

Schema DSL を先に設計して 値の意味規則 を後付けしない。
