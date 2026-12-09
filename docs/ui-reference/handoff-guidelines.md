# UI Reference Handoff Guidelines

> 2026-12-08 — Owner が指定した今後の UI Reference 作成・検証方針。Application Architecture の規則ではなく、製品 UI の引渡し作業を対象とする。既存 PR の検証済み成果物を遡及変更しない。

## 1. 目的と境界

UI Reference は引渡し先で未実装の製品 UI と操作仕様を伝えるための資料であり、元 Application の内部 Architecture・実装構造を移植する指示ではない。引渡し先で既に利用できる共通 UI を画面ごとに複製・再検証することを目的にしない。

着手時に元実装の Source SHA、引渡し先での実装済み UI とその製品契約、今回の対象範囲を確認する。実装済みという名称だけで同一仕様と判断せず、不明点・新しい差分がある場合は Principal Architect と確認する。UI の仕様共有と内部 Architecture の共有は区別する。

## 2. 既存 UI Part の再抽出は不要

**引渡し先で実装済みで、今回の画面で必要とする製品仕様を満たす UI Part / Widget / Shell は、原則として個別の Reference を作らない。画面固有の利用条件・文言・操作仕様だけを伝える。**

| 対象 | 伝える事項 | 原則不要な作業 |
| --- | --- | --- |
| Header / Footer / Application Shell | 必要な現在位置・遷移先・表示差分 | 共通 Shell の再抽出、再撮影、画素比較 |
| Toast | 種別、正確な文言、発生条件、遷移後に必要な扱い、既定と異なる寿命等 | Toast 専用 HTML/CSS、icon、Close の Focus 輪郭、通知位置等の再現・撮影 |
| Loading / Overlay | 表示文言、対象範囲、開始・解除条件、操作抑止の範囲、複数処理の優先順位（必要時） | 既存 Spinner / Overlay の外観・CSS・Animation の再抽出 |
| Button / Link / 削除 Part | 表示文言、役割、有効条件、配置、操作対象・画面固有の Focus 遷移 | 同一 Part の形状・hover・通常 Focus の再現検証 |
| 既存 Widget | 選択対象、初期値、制約、画面固有の使い方、既存 variant との差分 | 同一 Widget の候補・操作・外観の一式再抽出 |

上記の「不要」は、既存 Part 自体の独立した Reference、状態別 HTML/CSS、Asset、Screenshot、画素比較を繰り返さないという意味。新規画面の配置・文脈を理解するために既存 Part が写り込む、既存の簡易な表示を利用する、あるいは既存 Reference を指すことは妨げない。既存 Part を使う画面の実装時に必要な統合検証は省略しない。

文言と発生条件は Principal Architect の引渡し指示で伝達できる。画面の挙動契約として後から参照する必要がある場合には、Package の behavior.md に短く記録する。同じ共通契約の詳細を毎回転記しない。

**2026-12-09 の Owner による明確化：必要な製品仕様の伝達は省略しない。** 文言、表示条件、操作、既存仕様との差分など、テキストで十分に伝わる事項はテキストで共有する。テキストだけでは正確に伝わらない外観・配置・状態については、必要に応じて画像等を添える。既存 Part の仕様を伝えるためだけに専用 HTML/CSS や画像一式を新規作成しない。

## 3. 例外：未実装・新規仕様・変更差分

引渡し先にまだ必要な UI がない場合、既存 UI では新しい Coverage・操作・variant・アクセシビリティ上の要件を満たせない場合、製品仕様が更新された場合は、その必要範囲を抽出・検証する。共通 UI の変更を発見したからといって、元 Application を Reference 作成 PR で修正しない。

### 実装時の共通 Part とデザイン統一

Reference 作成時の重複省略と、製品 UI 実装時の共通 Part の利用・改善は別の判断である。既存の共通 Part は通常そのまま利用し、画面ごとの複製や同じ用途の別実装を作らない。安定性を理由に再利用するというより、共通 Part であること自体が再利用の理由である。

既存のデザイン差異や仕様不足が発見された場合は、その具体的な差異・期待する仕様をまずテキストで共有し、必要に応じて画像等で補足する。合意済みの製品仕様・Visual Identity に整合するよう、適切な共通 Part 側で修正・拡張する。既存 Part を変更しないことを目的にせず、同じデザインを何度も作らないことと、製品全体でデザインを統一することを両立する。Reference 専用 PR で元 Application を変更しないという従来の Scope は維持する。

例えば既存 Toast が利用できるなら、新しい保存画面では成功・失敗の文言、通知条件、失敗後の入力保持と再送可否を伝えればよい。既存 Loading が利用できても、新規保存処理中は Header を含む全画面を抑止するか、成功後のどの時点で解除するか等の画面固有契約は明記する。既存 Part の再検証省略と、新規 Operation の統合挙動の検証省略を混同しない。

## 4. 作成・独立 Review

- 新規画面固有の Layout / Form / 選択 / Validation / 状態 / Navigation / Responsive / Accessibility と、新規・変更された UI の差分を中心に、必要な静的 HTML/CSS、Fixture、Asset、Screenshot、製品仕様を作る。状態が仕様だけで十分伝わる場合は専用 HTML や撮影を増やさない。
- Source 固定 SHA と検証対象 HEAD、意図的な除外、既存 UI の再利用前提、未検証事項を coordination 側に記録する。Package は製品仕様のみ、調整・内部設計・元コード対応・Review Evidence は別にする。
- 独立 Reviewer は今回の抽出範囲と新規 Operation の統合挙動を確認する。既存 UI の一律の画素比較・大量再撮影・全操作再実行は要求しない。既存の Evidence は revision・条件・影響範囲が一致する範囲で再利用し、未検証を検証済みとしない。
- 撮影・公開・Handoff 判定は区別し、現行 [GitHub Operations](../agent/github-operations.md) / [Publication Security](../agent/publication-security.md) に従う。撮影済みであることは Binary の公開許可を意味しない。
- Reference 専用 PR の Merge / Close / 移送は個別の Owner 指示に従う。今回の省略方針は過去の受入済み Package の削除や作り直しを要求しない。

## 5. 方針の背景

Plan Create UI Reference（Nu #135）では、Create 固有の Form と保存挙動の検証に加え、既に引渡し先で実装済みの Toast の Mobile 位置、Success icon、極端に低い画面での Close Focus 輪郭に複数回の修正・再 Review が必要になった。Owner は、今後は既存 Toast 等の Reference を繰り返さず、仕様伝達に限定する方針を指定した。

目的は Token / Credit・撮影・Review 工数を削減しながら、新しい製品 UI の忠実性と操作契約の検証を維持すること。#135 の既存成果物はこの方針のためだけに削除・再抽出しない。
