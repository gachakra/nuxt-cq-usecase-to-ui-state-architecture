# 最小構成から責務分離への発展

この Architecture は、**小さな機能でも `Imperative CQ UseCases → Reactive Execution State → Declarative UI` を保ち、必要な責務だけを後から追加できる**ことを目指している。Repository・Domain Entity・Presenter・PageModel などを、すべての機能に最初から要求するものではない。

本書は最小の TravelPlan Query を入口に、同じ責務分類の中でコードがどのように増え、Kernel / Capability の意味境界をどう判断するかを示す**説明用のガイド**である。実装の全手順や必須 Scaffold、正式な依存規則を新たに定義しない。現行仕様は [Structure and Ownership](architecture/01-structure-and-ownership.md)、[Contexts and Domain](architecture/02-contexts-and-domain.md)、[CQ UseCases and Execution](architecture/03-cq-usecases-and-execution.md)、[Presentation and UI](architecture/04-presentation-and-ui.md)、[Transport and API Boundary](architecture/05-transport-and-api-boundary.md) を優先する。

後半で参照する [Kernel / Capability の意味境界と進化パターン](architecture/planned/kernel-capability-boundaries-and-evolution.md) は **Proposal / Under Review** である。特に単一 Kernel に基づく Capability、Capability-first、Capability 間の依存などの緩和案は、現在の正式規則として扱わない。

## 1. 最小ディレクトリ構成

例えば、旅行プラン名の一覧を読み取って表示するだけの小さな機能なら、初めは次の構成で成立する。

```text
app/
├─ contexts/
│  └─ TravelPlanner/
│     └─ kernel/
│        └─ TravelPlan/
│           └─ usecases/
│              └─ useTravelPlanListUseCase.ts
├─ framework/
│  └─ cq-execution/            # 既存の共通機構。機能ごとには複製しない
└─ ui/
   └─ pages/
      └─ travel-plans/
         └─ example.vue       # 説明用の仮想 Page
```

この例には `domain/`、`infrastructure/`、`providers/`、`presentation/`、`capabilities/` が存在しない。**必要な責務がまだない**からであって、Architecture の境界を無視するためではない。実際の Repository にはすでにこれらの責務を必要とする TravelPlanner 実装があり、以下のコードはその現在のファイル内容を示すものではない。

## 2. 最小の TravelPlan QueryUseCase

以前の Greeting の概念例と同様、ここでは `QueryUseCase<void, readonly string[]>` を使い、専用の Domain Entity や複雑な Input / Output 型を作らずに Query から UI までを接続する。説明を明瞭にするため、まずは外部 I/O を持たない固定のサンプルデータを返す。

`app/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanListUseCase.ts`:

```ts
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

/**
 * 最小構成を説明するための旅行プラン一覧 Query。
 *
 * 実アプリの TravelPlanListUseCase とは異なり、
 * この例では取得元も Domain Entity も必要としない。
 * Vue / Nuxt Reactive API や UI 操作は所有しない。
 */
class TravelPlanListUseCase implements QueryUseCase<void, readonly string[]> {

  public execute(_query: void): Promise<readonly string[]> {
    return Promise.resolve(['京都への旅', '直島への旅'])
  }
}

/**
 * 依存のない UseCase を UI 側へ提供する最小の取得境界。
 */
export function useTravelPlanListUseCase(): QueryUseCase<void, readonly string[]> {
  return new TravelPlanListUseCase()
}
```

`app/ui/pages/travel-plans/example.vue`:

```vue
<script setup lang="ts">
import { useTravelPlanListUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanListUseCase'
import { createQueryExecution } from '~/framework/cq-execution/query/createQueryExecution'

const travelPlanListUseCase = useTravelPlanListUseCase()

const travelPlanListQuery = createQueryExecution(
    'travel-plan:list:scaling-example',
    travelPlanListUseCase,
    () => undefined,
)

const { data, hasData, isError, isPending } = travelPlanListQuery
</script>

<template>
  <p v-if="isPending">読み込み中…</p>
  <p v-else-if="isError">取得できませんでした</p>
  <ul v-else-if="hasData">
    <li
        v-for="title in data"
        :key="title"
    >{{ title }}</li>
  </ul>
</template>
```

```text
TravelPlanListUseCase.execute()
          ↓ Promise<readonly string[]>
createQueryExecution() → Nuxt AsyncData
          ↓ Reactive data / status / isPending / error
Vue template → 宣言的表示
```

`useTravelPlanListUseCase()` は UseCase の取得境界であり、`TravelPlanListUseCase.execute()` 本体は命令的 Application Operation のままである。Query Execution は Nuxt の AsyncData に適応するが、UseCase は `ref`、`computed`、`useAsyncData` を知らない。

ここで固定配列を返すのは**説明用**であり、実際の TravelPlan 一覧の保存・取得・Domain Contract を `string[]` に置き換える意図はない。現在の Repository の `TravelPlanListUseCase` は `TravelPlanRepository` を使用し、`readonly TravelPlan[]` を返している。Query Output は常に Domain Entity でなければならない、という規則もない。

また、この最小例には下位の失敗を解釈する I/O がない。通信や Repository が加わった UseCase は、現行の Error Architecture に従って lower-level Error を Concrete UseCaseError へ変換する。

## 3. 責務が増えたら、必要な境界を追加する

「最小 → 完成した巨大構成」という一本道ではない。**何が必要になったか**で責務の Owner と依存関係を判断する。

| 必要になったもの | 追加する責務の例 | 不要な決めつけ |
| --- | --- | --- |
| プランの Identity、日付や状態など固有の意味・不変条件 | `domain/` の Entity、Value Object、Domain Rule | Query Output を必ず Entity にする |
| 保存先・取得元の意味的な契約 | `TravelPlanRepository` 等の Port | Repository を全 UseCase に作る |
| HTTP 通信・Zod 検証・DTO の変換 | Context `infrastructure/` の小さな I/O Operation、Schema、Mapper、必要なら Repository Adapter | HTTP DTO を Domain / ViewModel と同一視する |
| Repository / UseCase の依存生成や提供 | `providers/` の DI / Composition | 依存のない最小例にも Provider 一式を要求する |
| Application Operation 固有の入力・結果・失敗 | `usecases/inputs/`、`outputs/`、`errors/` を必要に応じて導入 | Query と Command で必ず Directory を分ける |
| UI で使う目的別表現や編集用状態 | `presentation/view-models/`、必要なら `presenters/`、`converters/`、`validations/` | Domain Entity をそのまま Form / HTTP DTO として使う |
| 一つの Page に複数 Execution、Form、Refresh、Toast、Navigation 等の調整が増える | 対応する Page のそばに PageModel を切り出す | すべての Page に PageModel を強制する |

### 3.1 取得に外部 I/O が必要になった場合

例えば TravelPlan の永続化された一覧を取得するなら、次のような責務を分けられる。

```text
TravelPlanListUseCase
    └─ TravelPlanRepository（業務データの取得契約）
         └─ Context Infrastructure（HTTP Adapter）
              ├─ HttpApiClient / $api / $fetch
              ├─ Response Zod Schema
              └─ DTO → Domain / Application Output Mapper
```

Repository が意味的な契約として不要なら、UseCase が小さな Infrastructure I/O Operation に直接依存する構成も成立する。ただし、**実際の HTTP Request / Response の Zod 検証と Transport 表現の所有は Context Infrastructure に置く**。最小構成を示すために、UseCase 内で `$fetch` と `schema.parse` を直接実行する概念例が過去にあっても、それを現行 Transport 規約に沿った実装配置として推奨しない。

また、**Repository だけが必要で Domain Entity は不要**な Query 固有 Output の取得もあり得る。逆に、通信せず Domain Rule を利用する UseCase なら Repository / Infrastructure は不要である。Domain と Repository の導入順は固定しない。

### 3.2 Kernel の内部が充実する例

TravelPlan の基本操作を追加しても、それらが TravelPlan の基本 Concept に自然に属する間は Kernel 内で発展させられる。

```text
app/contexts/TravelPlanner/kernel/TravelPlan/
├─ domain/
│  ├─ entities/TravelPlan.ts
│  ├─ value-objects/TravelPlanTitle.ts
│  └─ repositories/TravelPlanRepository.ts
├─ usecases/
│  ├─ useTravelPlanListUseCase.ts
│  ├─ useTravelPlanFindUseCase.ts
│  ├─ useTravelPlanCreateUseCase.ts
│  ├─ useTravelPlanUpdateUseCase.ts
│  └─ errors/
├─ infrastructure/             # HTTP が必要なら
├─ providers/                  # 依存注入が必要なら
└─ presentation/               # UI 向け適応が必要なら
   ├─ view-models/
   └─ presenters/
```

**これは拡張可能な配置例であり、現行ディレクトリの完全な複製でも必須 Scaffold でもない。** Domain Model の数、UseCase 数、Query / Command の割合、HTTP endpoint 数だけでは新しい Capability の必要性は決まらない。

### 3.3 UI の複雑化は Domain Module の増設理由ではない

一つの Page に Query / Command、Form、Error、Toast、画面遷移が増えたときは、必要に応じて PageModel をその Page の近くへ置く。UseCase の結果を別の UI Purpose へ変換するなら ViewModel / Presenter を追加できる。

```text
Query / Command Execution
       ↓ reactive snapshot
Presenter / ViewModel（必要なら）
       ↓
Page / PageModel（必要なら）
       ↓
Declarative UI
```

Execution の `data / error / status / isPending` を同じ意味の別 `ref` に複製しない。Form の未保存 Editing State は、Query の結果とは異なる Meaning を持つため独立してよい。Watcher は Toast・Navigation・Focus・Query refresh・必要な Form 同期などの imperative reaction / adaptation に使う。

複数 Kernel の Query を一つの Page で表示するだけなら、まず UI Composition で足りるかを考える。**複合表示があるという理由だけで Capability を作らない。**

## 4. 構造の拡張と、Kernel / Capability の意味境界は別の判断

同一 Kernel 内で `domain/` や `presentation/` を追加することと、新たな Kernel / Capability を発見することは異なる。

```text
Context（最上位 Domain Boundary）
├─ kernel/
│  ├─ TravelPlan/               # Plan の基本 Concept と Operation
│  └─ Place/                    # Place の基本 Concept と Operation
├─ capabilities/
│  └─ Budgeting/                # 複数 Kernel を使う固有の予算管理目的
└─ shared/                      # 特定 Module の単独所有でない共有契約
```

**現行規則**では、Kernel は Context 内でそれ以上意味のある Domain 単位へ分割できない Core Domain、Capability は複数 Kernel の組み合わせを必要とする場合に導入する。依存は `Capability → Kernel` を許可し、`Kernel → Capability` を禁止する。必要な Kernel → Kernel の公開 Domain Concept 参照は現行の限定条件で判断する。Kernel と Capability は Clean Architecture の上下 Layer ではなく、どちらも `domain/`、`usecases/`、`infrastructure/`、`providers/`、`presentation/` を必要に応じて所有できる。

次の判断は、追加されたコードの量より**意味・所有者・変更理由**を見て行う。

| 状況 | まず検討すること | 詳しい検討記録 |
| --- | --- | --- |
| TravelPlan の基本的な Create / Edit / Find / Rule が増えた | 同じ TravelPlan Kernel 内で責務を充実させる | 進化パターン A / E / I |
| 独立した Place Concept が必要になった | Place Kernel を追加し、公開 ID / Domain の依存を限定する | パターン A / F |
| TravelPlan と Place を同時に画面へ表示したい | Page / PageModel の Query Composition。必要なら Read Port | パターン H |
| TravelPlan、Place、CostEstimate の意味を組み合わせた固有の Budgeting が成立した | Capability の独立した Purpose / Operation / Output を所有させる | パターン F |
| 画面固有の Form / ViewModel が必要 | 対象 UI Purpose の Presentation に追加する | Module 分割とは別軸 |

この判断をより詳しく扱うのが [Kernel / Capability の意味境界と進化パターン](architecture/planned/kernel-capability-boundaries-and-evolution.md) である。

ただし、その文書の **B（単一 Kernel Capability）、C（Capability-first）、D（Capability から Kernel を抽出）、G（一部の独立 Capability を初めから配置）や Capability → Capability の依存緩和**などは、意味的に検討する価値のある **未採用の Proposal** を含む。本書の例やリンクを理由に、現行の Capability 成立条件・依存規則を自動的に変更しない。採用は具体的 Vertical Slice と Review で判断する。

また、Kernel / Capability はチームの人数や Organization Chart と1対1で対応させる必要はない。Module の公開 Domain / UseCase / Presentation Contract の再利用をどこまで許すかは、[Module Public Contract と Cross-team 再利用（PR #89・未マージの Proposal）](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/0036559c09549b7a351329c03b81aaef63caffac/docs/architecture/planned/module-public-contract-and-cross-team-reuse.md) に未採用の検討として分けている。

## 5. 進化するときに維持するもの

最初が QueryUseCase 一つでも、Kernel が複数に増えても、Capability が導入されても、中心は変わらない。

- **Application Operation** は命令的な Query / Command UseCase。Vue / Nuxt の Reactive API を持たない。
- **Execution** は Query を Nuxt AsyncData-backed、Command を Custom CommandExecution で Reactive State に適応する。対称性のために両者の Semantics を歪めない。
- **UI** は Execution State を宣言的に利用し、反応を imperative UI Operation として分ける。
- **Ownership** は Context → Kernel / Capability の意味と公開契約で判断し、技術的 Layer や File Count だけで Module を増やさない。
- **Transport / Error** は必要になった時点で正式規則に従って責務を置き、HTTP DTO、Domain、Application I/O、ViewModel を混同しない。
- **Vertical Slice** を通して必要な抽象だけを導入・検証する。汎用機構の先行実装、全 Module の一律 Scaffold 化を避ける。

言い換えると、**「小さいときは構造が不要」でなく、「一貫した責務の分類を持ち、必要な責務だけを実体化する」**という考え方である。完成形のディレクトリツリーへ全アプリが順番に到達することを目標にしない。

## 関連資料

- [Structure and Ownership](architecture/01-structure-and-ownership.md) — Context / Kernel / Capability、任意の抽象、拡張の正式規則
- [CQ UseCases and Execution](architecture/03-cq-usecases-and-execution.md) — Query / Command、Execution、最小概念例
- [Presentation and UI](architecture/04-presentation-and-ui.md) — ViewModel / Presenter / PageModel の責務
- [Transport and API Boundary](architecture/05-transport-and-api-boundary.md) — HTTP DTO / Zod の所有
- [Kernel / Capability の意味境界と進化パターン（Proposal）](architecture/planned/kernel-capability-boundaries-and-evolution.md) — 発見・分離・移動の多様な検討パターン
- [UseCase 契約配置と Frontend Domain Rule（Proposal）](architecture/planned/usecase-contracts-and-frontend-domain-rules.md) — CQ 契約と File Organization の関係
