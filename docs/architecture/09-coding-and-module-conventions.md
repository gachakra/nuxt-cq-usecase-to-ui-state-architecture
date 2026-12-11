# Coding and Module Conventions（コーディング / モジュール規約）

この Repository ではコードスタイルを単なる見た目ではなく、依存関係グラフ / 意味に基づく責務配置 / IDE での発見しやすさを読みやすくする Architecture ドキュメントの一部として扱う。

## Documentation language（ドキュメントの言語）

人間向け Architecture docs の説明文は日本語を既定とする。

表記は単語ごとに機械的に日本語化するのではなく、**Architecture 上の名前として使っているか、一般的な技術用語として文章中で使っているか**で判断する。

### Architecture Named Concept

この Repository で Architecture 上の単位・概念として定義している語は、本文中でも原則として英語表記を維持する。

```text
Context
Kernel
Capability
Domain
Application
Infrastructure
Presentation
Repository
UseCase
Query
Command
Execution
Presenter
ViewModel
PageModel
Provider
Store
Framework
Support
```

例えば次のように書く。

```text
Query UseCase を QueryExecution へ適応する。
Query と Command は UseCase レベルで分離する。
UseCase は Repository を介して Infrastructure と接続する。
Presentation は UseCase より UI 側に置く。
```

同じ Architecture Concept の並列・対比で、一方だけカタカナにしない。

```text
Repository / UseCase
Query / Command
Domain / Infrastructure
Presenter / ViewModel
```

### General technical vocabulary

Architecture の固有単位ではない一般的な技術用語は、日本語または一般的なカタカナ表記を優先する。

```text
module            → モジュール
layer             → レイヤー
semantics         → セマンティクス
vocabulary        → ボキャブラリ
programming model → プログラミングモデル
query parameter   → クエリパラメータ
path parameter    → パスパラメータ
header            → ヘッダー
```

文章内の列挙・対比では、特別な理由がない限り表記モードを揃える。

```text
クエリパラメータ / パスパラメータ / ヘッダー
```

同じ英単語に対応する表現でも、Architecture Named Concept と一般語では表記が変わり得る。

```text
Query
→ CQ Architecture 上の Query

クエリパラメータ
→ HTTP / URL の一般技術用語

Repository
→ Architecture 上の Repository abstraction

リポジトリ
→ Git repository 等の一般語
```

### Identifiers and labels

API 名、class 名、type 名、file 名、directory 名、identifier は実装上の名前をそのまま使う。

用語一覧・構造図・protocol label のように「名前そのもの」を示す箇所も英語を維持してよい。

```text
Observability
├─ Error Reporting
├─ Tracing
├─ Performance Monitoring
├─ Metrics
└─ Session Replay
```

見出しは英語を主見出しとし、日本語訳を全角括弧で併記する。括弧内では、識別子そのものを示す場合を除き、日本語または一般的なカタカナ表記を優先する。

```text
Context boundary（コンテキスト境界）
UseCase naming（ユースケースの命名）
Command concurrency semantics（コマンドの並行実行セマンティクス）
Error trace format（エラー追跡情報の形式）
```

`Concrete` のように文脈で訳が変わる語は一律置換しない。抽象との対比なら「具象」、単に特定の実装や値を指すなら「具体的な」など、文意に合わせる。

## Explicit imports（明示インポート）

Nuxt Auto Import に依存しない。

Vue / Nuxt / Component / Project Module / Store / Presenter 等を明示的に import する。

```ts
import { computed } from 'vue'
import type { Ref } from 'vue'
```

`defineProps` / `defineEmits` / `defineExpose` / `withDefaults` 等の `<script setup>` compiler macro は import しない。

型だけの依存関係は `import type` を使う。

Import 数を減らすために 依存関係 origin を隠さない。

## Do not use `app/composables/`（`app/composables/` を汎用置き場にしない）

Vue composable 自体を禁止するのではない。

`composable` は 実装形式 であり architectural 責務 ではないため、汎用的な `app/composables/` 分類 を使わない。

```text
Context 固有の reactive Form への適応
→ contexts/.../presentation/presenters/useAsXxxForm.ts

独立した Context Presentation State
→ contexts/.../presentation/states/useXxxState.ts

application 全体の共有状態
→ app/stores/useXxxStore.ts

CQ reactive adaptation
→ app/framework/cq-execution/

Architecture-independent helper
→ app/support/
```

`ref` / `reactive` を使うこと、`useXxx` prefix を持つこと自体は 配置 rule ではない。

## Barrel files（バレルファイル）

巨大な Barrel File で依存元を隠さない。

小さく意図された公開境界 として必要な場合だけ使用する。

## Filename（ファイル名）

共通 Component は role で命名し、`App` prefix を一律に要求しない。
例えば `Button.vue` / `ButtonVariant.ts` とし、CSS は `.ui-button` のような衝突を避ける名前にする。
無関係な既存 Component の一括 rename は行わない。

Primary Export の kind / name を filename に反映する。

### Named concept / class / interface / type / companion object（名前付き概念 / クラス / インターフェース / 型 / 同名オブジェクト）

PascalCase + Primary Export と一致。

```text
UserRepository.ts
UserId.ts
UiError.ts
QueryExecution.ts
TravelPlanContentForm.ts
```

### Function-primary module（関数が主役のモジュール）

lower camel case + primary function と一致。

```text
createQueryExecution.ts
watchCommandExecution.ts
useAsTravelPlanContentForm.ts
useUserFindUseCase.ts
useUserEditPageModel.ts
```

Nuxt / Vue filesystem 規約が意味を持つ filename は framework convention を優先する。

## UseCase naming（ユースケースの命名）

Domain-first の命名。

```text
Subject + Operation + UseCase
```

```text
UserFindUseCase
UserSearchUseCase
UserCreateUseCase
UserUpdateUseCase
OrderFindUseCase
```

汎用的な取得処理 では `Get` より `Find` を優先する。`Search` / `List` / `Exists` / `Resolve` 等の方が意味に合う場合はそちらを使う。

具体的な UseCase 名へ機械的に `Query` / `Command` を追加しない。

ローカル変数 も同じ Domain-first keyword を保つ。

```text
PlanFindUseCase → planFindUseCase → planFindQuery
PlaceListUseCase → placeListUseCase → placeListQuery
PlanUpdateUseCase → planUpdateUseCase → planUpdateCommand
```

Class name を完全再現する必要はない。IDE search で関連 declaration を発見しやすいことを優先する。

## Dependency reference naming（依存先の参照名）

依存先の parameter / field / local variable は、依存関係という位置ではなく、実際の意味・責務で命名する。例えば単一の BudgetSettingRepository は `repository` とし、`dependency` と呼ばない。複数 Repository を扱う場合は `budgetSettingRepository` / `travelPlanRepository` のように Subject / purpose を明示する。型名の機械的な再現を避け、単一の HttpApiClient も role が明確なら `apiClient` を優先する。汎用 DI mechanism のように依存自体が対象の場合は例外。公開 Concept の命名・既存 Domain-first の UseCase / Execution 命名とは別の規則である。具体例と適用範囲は [Coding Rules](../agent/coding-rules.md#dependency-reference-naming) を参照する。


## Positional arguments / named input（位置引数と名前付き入力）

少数の必須入力は操作の位置引数として直接表現してよい。

```ts
rename(planId: TravelPlanId, title: TravelPlanTitle)
```

単一操作の引数を包むだけの `XxxInputs` を機械的に作らない。

名前付き入力 を検討する条件:

```text
multiple 独立した契約 share the type
input itself has invariant / concept 上の意味
多数の任意 field
位置引数 become hard to read
```

## File responsibility（ファイルの責務）

Rule は `one export per file` ではない。

> **one coherent architectural 責務 per file**

QueryUseCase / QueryExecution、CommandUseCase / CommandExecution は別 責務 なので別 file。

一方、具体的な UseCase の 公開取得関数と モジュール 内限定の class 実装 は「Application Operation の取得・構成・実行」という一つの責務として同一 モジュール に置いてよい。

Repository Provider の construction / InjectionKey / register / accessor も「Repository の構成 / DI binding」という 一貫した責務 として同一 モジュール に置いてよい。

## Comments / JSDoc / TSDoc（コメント / JSDoc / TSDoc）

比較的厚めに記述する。説明文は日本語 既定。

特に次の exported 抽象 では、型シグネチャ だけでは分からない 意図 / 境界 / 不変条件 を残す。

```text
Domain Object / Value Object
UseCase
Repository
Provider
Execution / Execution Watcher
Presenter
ViewModel / Form
Converter / Mapper
Error
Factory Method
important exported type
自明でない support utility
```

必要に応じて説明するもの:

```text
何を表すか
なぜ存在するか
ownership / boundary
who creates / consumes it
invariant / normalization
副作用
Error semantics / cause preservation
SSR / Client behavior
状態の同一性 / スコープ / ライフサイクル
並行実行規則
禁止される依存関係
一般 convention と異なる理由
```

Code を日本語で逐語的に言い換えるだけの comment は避ける。

## Named constant sets（名前付き定数集合）

Named Constant Set は原則として `as const` Object + 同名の Literal Union Type。

```ts
/**
 * 旅行プランの通常利用と保管を表す状態軸。
 */
export const TravelPlanArchiveStatus = {
  /**
   * 保管へ移されていない状態。予定期間の分類からは決まらない。
   */
  Unarchived: 'unarchived',
  /**
   * 通常利用から保管へ移した状態。Plan の identity は維持する。
   */
  Archived: 'archived',
} as const

export type TravelPlanArchiveStatus =
  typeof TravelPlanArchiveStatus[keyof typeof TravelPlanArchiveStatus]
```

Status・Enum・意味のある Named Constant Set は、集合と各値の意味・成立条件・境界を複数行 JSDoc に記述する。operation を同じ Concept で公開する場合も Literal Union Type は値だけから導出する。実装例は [TravelPlan の状態軸](02-contexts-and-domain.md#travelplan-の帰着日と状態軸) を参照する。

`const enum` は 技術的理由 がある場合のみ。

## Concept-owned operations（概念が所有する操作）

操作が自然に Named Concept に属するなら `Concept.operation()` を優先する。

```text
TravelPlan.create(...)
UserId.parse(...)
SomeError.from(...)
```

Standalone function 化自体を目的にしない。巨大 Utility Namespace も作らない。

## Tree-shaking（ツリーシェイキングとモジュール設計）

小規模な内部 Domain / Application API では 細粒度の tree-shaking より次を優先する。

```text
正しい意味規則
依存境界
責務分離
Readability
IDE での発見しやすさ
Maintainability
Measured bundle impact
```

大きな任意依存 では 限定的な ESM import / 動的 import / コード分割 / 遅延読み込み / 実測したバンドル計測 を重視する。

## Vertical whitespace（縦方向の余白）

> 縦方向の余白 で 概念上の境界 を可視化する。

Blank line を 無駄な空白 と扱わない。一方、機械的に増やさない。

Opening brace 直後の空行も fixed line count ではなく 読み取りやすさ / 処理段階 で判断する。

人間にとっての読みやすさ を 最小行数 より優先する。
