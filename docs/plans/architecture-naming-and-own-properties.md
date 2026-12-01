# Architecture Naming / Dependency References / Own Property Mapping

> Status: Planned implementation brief — 2026-11-30. ユーザーは下記3項目を一つの Refactoring PR にまとめることを指定。ユーザーの追加指示により #116 / #118 と並行して #117 の実装・Commit / Push を行う。#116 Merge 後に最新 main を Merge Commit で取り込み、必要な conflict 解消と統合検証を行う。

## 目的・前提

既存の製品機能・Application / Domain / CQ / Transport / UI の意味契約を維持し、名前と依存の明確さ、Property Presence を保つ変換の可読性・型安全性を改善する。3項目を同一 PR に集約するが、独立して確認可能な意味単位の Commit とする。#116 の Shell / Loading / interaction 契約を変更しない。

Source of Truth は着手時の main の正式仕様・Agent Rules・実装・Tests。#105 の未 Merge Planned を丸ごと branch に取り込まない。以下の固定 SHA の議論を必要な範囲だけ参照し、実装と正式仕様を整合する。

## 1. Error Translation Decorator Naming

| 現行 | 第一候補 |
| --- | --- |
| MapUseCaseError | UseCaseErrorTranslation |
| MapRepositoryError | RepositoryErrorTranslation |
| MapReadPortError | ReadPortErrorTranslation |
| internal/MapError | internal/ErrorTranslation |

- 公開名・Primary Export / Filename・明示 imports・全 call sites・tests / type tests・正式仕様・Agent Rules を整合する。必要性のない旧 alias は追加しない。
- 同期 throw / native Promise rejection、this / arguments / success result、nominal brand による converter の取り違え防止、Concrete from(error) の分類・cause / traceId / identity、recovery / cleanup の明示 catch を維持する。Decorator は分類を所有しない。
- ReadPortError / BudgetQueryError は維持。QueryError への基底型 rename、BudgetQuery 自体の rename、CQ Error Projection の変更は Scope 外。
- HttpRequestFailureStatus.isInvalidInput は Context 固有の 400/409/422 mapping policy のため Support/Http/HttpErrors に移さない。現行判定も維持。
- [議論記録（#105 固定 SHA）](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/f0002178992a1af0ef856bc5c284881d57e4aaf9/docs/architecture/planned/error-translation-naming.md)

## 2. Dependency Reference Naming

- 単一の Repository は scope で明確なら repository、単一の HttpApiClient は apiClient を優先。複数同種依存は budgetSettingRepository / travelPlanRepository 等の Subject / purpose で区別する。api / mapper 等も意味ある role 名とする。
- constructor parameter / parameter property / field / local variable を対象に、具体依存を曖昧な dependency / dep と呼ぶ箇所を整理する。汎用 DI や意味のある dependencies object は例外。
- Provider / UseCase / Query / Command の Domain-first naming、公開 Concept / Module の名称、DI contract / dependency direction / behavior は変更しない。単なる全 Repository 整形は行わない。
- #105 にある [Dependency reference naming 規則案](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/f0002178992a1af0ef856bc5c284881d57e4aaf9/docs/agent/coding-rules.md#dependency-reference-naming) を現行規則と照合し、正式 Coding Rules / Module Conventions に整合させる。

## 3. Objects.mapOwnProperties

既存 app/support/Object/Objects.ts の Named Concept に追加し、CostEstimateChanges の検証・部分更新を具体例として置換する。単なる rename ではなく新しい Support API の導入なので、この項目は専用 Commit と独立した型/runtime 検証を持つ。

第一候補の call site（着手時の実際の型・Invariant と照合する）:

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

### Semantic Contract

- mapper が指定された key の own property が存在するときのみ処理。absence・prototype のみなら mapper を呼ばず結果にも key を作らない。explicit undefined は mapper に渡し、mapper が undefined を返しても結果の own property を保持する。未指定 key はコピーしない。
- source を変更せず新しい null prototype の Object を生成。省略した Object.prototype と同名の key を読み出しても undefined を返し、Partial の結果型と整合させる。未マップの Object 標準 member を optional never として型に表し、暗黙の prototype method 呼び出しを拒否する。同名 key を明示的にマップした場合はその値型を維持する。union output では標準 member の除外を各分岐に適用し、分岐固有の同名 key を隠さない。own key は通常の data property とする。mapper は this を束縛せず、明示的な receiver を必要とする mapper を this: void で拒否する。mapper throw は元の Error のまま伝播。Support は Domain validation / API null / partial update policy を所有しない。
- JSDoc にユーザー指定の趣旨を明記する: **Own は単なる実装上の詳細ではなく、明示的に存在する Property だけを処理するという Semantic Contract の一部である。** prototype 除外・absence / explicit undefined・非変更・mapper の責務も説明する。
- source property に基づく mapper 引数型・戻り値からの出力型推論、key typo の検出、optional / readonly、union / index signature の扱い、変数経由と literal の excess property check の差を確認する。型安全性を過大に主張しない。
- string / symbol / numeric key、non-enumerable、mapper の own/enumeration、getter、__proto__ 等の特殊 key の契約を実装前に明示。必要なら対応範囲を限定し、unsafe cast や先回りの汎用化を避ける。単一 field helper は必要性なしに追加しない。
- runtime test: 空、absence、継承、own undefined、mapper returns undefined、false / 0 / empty string、未指定 field、source 非変更、throw identity、採用した key / prototype 契約。type test: key typo、引数・戻り値推論、explicit undefined と optional の整合。CostEstimate の既存 partial update / Error semantics を維持する。
- exactOptionalPropertyTypes の現行有効値を確認するが今回は compiler option を変更しない。他の Context への機械的な一括置換をしない。
- [Own Property Mapping の詳細議論（#105 固定 SHA）](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/f0002178992a1af0ef856bc5c284881d57e4aaf9/docs/architecture/planned/map-own-properties.md)

## Commit / Acceptance

- Error Translation rename、dependency reference cleanup、Objects.mapOwnProperties + 具体利用・専用 tests、必要な文書整合を意味ある単位で記録。一つの Commit に圧縮しない。各変更の関連 tests / 文書は当該 Commit と整合させる。
- 旧名・import・型契約・関連仕様の残存、実際の差分、Format / Typecheck / 全 Test / Production Build / Decorator lowering と代表 HTTP / SSR・関連 Browser regression を確認。#116 の Shell / Loading と #108 Error Projection を維持する。
- 最終 HEAD の独立 Reviewer が 3 項目の意味境界・behavior preservation と新 API の型/runtime contract を確認。Blocking / Non-blocking を問わず修正指摘を解消。検証結果・未検証事項を記録。
- Coordinator / Developer / Reviewer は既存 Agent Rules に従い、重複した探索・不要な Agent 起動を避ける。UI変更がないため Designer は原則不要。#116 を先に Merge し、#117 は統合後の独立 Review・検証を経て Owner が main への Merge を判断する。
- #105 の該当 Planned は採用・実装の実態と合わせて後で整合する。#105 全体の Merge を必須前提にしない。README は明示承認なしに変更しない。

## Scope 外

CalendarDate / Instant、exactOptionalPropertyTypes の有効化、Structured Query Keys / Execution API、Module / Concept の広範な rename、Performance 計測、Budgeting UI 分割、製品機能の変更、HTTP failure policy の Support 化。新しい課題を見つけてもこの PR へ無断で追加しない。

関連: [#116](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/116)、[#105](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/105)、[#114](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/114)、[#108](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/108)。
