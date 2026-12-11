# Own Property Mapping — Objects.mapOwnProperties

> **Status: Historical proposal / #117 で採用・実装済み（2026-12-11 整理）。**
>
> 以下は2026-11-28 の導入前議論。現行契約は `app/support/Object/Objects.ts` の JSDoc、runtime / type tests、[実装記録](../../plans/architecture-naming-and-own-properties.md) を参照。#117 では null prototype、own mapper key、symbol / numeric key、`this: void`、未マップ標準 member の型マスクと union 分岐の扱いまで具体化した。古い例を現行実装・未着手 Task と扱わない。単一 field 用 API 等の追加は採用していない。

## 背景と利用形

CostEstimateChanges の部分更新候補を検証する処理では、各 field の Object.hasOwn と conditional spread が繰り返される。存在判定用の key と property access / 出力 key を別々に記述する必要があり、Object.hasOwn 自体は keyof による typo 検査を行わない。

提案当時の記述例:

```ts
const validated: CostEstimateChanges = {
  ...(Object.hasOwn(changes, 'name')
      ? { name: CostEstimateValue.parseName(changes.name ?? '') }
      : {}),
  ...(Object.hasOwn(changes, 'amount')
      ? { amount: Money.create(changes.amount?.amount ?? NaN, changes.amount?.currency) }
      : {}),
  ...(Object.hasOwn(changes, 'visitId')
      ? {
        visitId: changes.visitId === undefined
                     ? undefined
                     : TravelPlanVisitId.parse(changes.visitId),
      }
      : {}),
}
```

第一候補:

```ts
const validated: CostEstimateChanges =
    Objects.mapOwnProperties(changes, {
      name:    name => CostEstimateValue.parseName(name ?? ''),
      amount:  amount => Money.create(amount?.amount ?? NaN, amount?.currency),
      visitId: visitId => visitId === undefined
                             ? undefined
                             : TravelPlanVisitId.parse(visitId),
    })
```

上記は議論中の call-site 例であり、着手時の最新実装・実際の型・Invariant を確認する。既存 app/support/Object/Objects.ts を配置の第一候補とする。単一 field の mapOwnProperty を別途公開する必要は実利用から判断する。

## Semantic Contract

**Own は単なる実装上の詳細ではなく、明示的に存在する Property だけを処理するという Semantic Contract の一部である。**

| source の状態 | 処理 |
| --- | --- |
| key が存在しない | mapper を呼ばず、結果にも key を作らない |
| own property に具体値がある | その値を mapper へ渡す |
| own property に undefined がある | undefined を mapper へ渡す |
| mapper が undefined を返す | 結果の own property として undefined を保持する |
| prototype から継承した property のみがある | mapper を呼ばず、結果にも key を作らない |
| mapper が定義されていない property | 結果へコピーしない |
| mapper が throw する | Error を握り潰したり再生成したりせず伝播する |

指定した mapper の対象を個別に判定し、source は変更せず、新しい Object を構築する。すべての key が揃うことを条件にしない。値の truthiness、undefined 判定、in 演算子で own property 判定を代替しない。Class instance でも自身の property は対象になり得るが prototype 上の getter 等は対象外。own property を検査することだけで prototype pollution 対策が完結するとは考えない。

Support は Domain Validation / partial update / API null の意味を解釈しない。各 mapper が変換・検証を所有し、出力を既存 Object に適用する責務も呼び出し側に残す。replace ではなく map とするのは、既存 Entity を置換する Operation ではなく、指定 field の変換結果を構築する Operation だからである。

## 当時の JSDoc 要件（ユーザー指定）

Objects.mapOwnProperties の JSDoc に、以下の趣旨を明示する。単なる Object.hasOwn の実装説明にしない。

```ts
/**
 * 指定された own property が存在する場合のみ、
 * 対応する mapper で値を変換し、新しい Object を構築する。
 *
 * Own は単なる実装上の詳細ではなく、
 * 明示的に存在する Property だけを処理するという
 * Semantic Contract の一部である。
 * Prototype から継承した Property は処理対象に含めない。
 *
 * Property absence と explicit undefined を区別し、
 * mapper が undefined を返した場合も該当 Property を保持する。
 * 元の Object は変更せず、Domain 固有の値の意味は mapper が所有する。
 */
```

## 当時の型契約・検証候補

- 対応する mapper の入力型を source の property 型から推論し、出力型を各 mapper の戻り値から導出する。誤った key の指定を可能な範囲で compile-time error にする。直接の object literal と変数を渡す場合の excess property check の差も検証し、型安全性を過大に主張しない。
- optional key の absence と explicit undefined を区別する。exactOptionalPropertyTypes の有無、mapped type、optional / readonly / union / index signature の扱いを確認し、返却型が実際に存在し得る key と整合するようにする。Object.hasOwn は型を自動で絞り込まないことにも留意する。
- mapper の列挙順、key の範囲（string / symbol / number の正規化）、own non-enumerable property、prototype 上の mapper、__proto__ 等の特殊 key をどう扱うかは実装前に明示する。対象を plain data object / string key に限定する設計も比較し、未検証の汎用性を約束しない。
- 空 Object、継承 property、own undefined、mapper の undefined 戻り値、false / 0 / empty string、未指定 field、Error identity、source 非変更を runtime test で確認する。key typo、mapper の引数・戻り値、明示 undefined の型契約を type test で確認する。
- CostEstimate の既存 partial update で同等の挙動・Error semantics を確認する。不要な全体置換・共通 validation DSL・一括リファクタ・型エラー回避のための unsafe cast は避ける。性能向上を目的とするものではない。

関連: [API Value Semantics](api-value-semantics.md)、[Performance Architecture](performance-architecture.md)。
