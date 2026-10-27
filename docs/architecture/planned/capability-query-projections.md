# 複合 Capability における Query Interface と Domain Repository

> **Status: Planned / Proposal**。将来の複数 Kernel Vertical Slice の候補。現行 TravelPlan Find の仕様を置き換えない。現在の Architecture の Source of Truth は [Contexts and Domain](../02-contexts-and-domain.md) と [Kernel / Capability の検討](kernel-capability-boundaries-and-evolution.md)。
>
> この検討は独立 Draft PR で保持し、具体的な業務要件が揃ったら同じ PR で実装する選択もある。その際は最新 main と差分を同期・再レビューする。

## 1. 3つの独立した判断

- **Domain 拡張**：取得した関連情報が業務概念として再利用できる。現行 `TravelPlanWithPlaces` が典型例。
- **Application 固有の Output**：複数 Domain を特定の業務操作・参照目的で集計した結果を持つ。既存 Domain を画面・Query 固有の構造のために変更せずに済むことも選択理由の一つ。
- **Query Interface**：UseCase の読み取り依存契約を、Domain Repository と独立した Application Port にする。UI の `QueryExecution` とは違う。

`TravelPlanFindOutput = TravelPlanWithPlaces` のような型エイリアスは**命名の選択肢**であり、複合 Application Output の新規構造を作ることとも Query Interface を分けることとも異なる。Query Port が Domain 派生型を返す構成も成立する。

### Domain を変更したくない場合「にも」Query Interface が有用

**既存の Domain を、特定の画面や参照用途のためだけに変更したくない**ことは、Repository とは独立した Query Interface を検討する具体的な動機の一つとなる。例えば、TravelPlan・Place・予算・費用を「予算管理 Overview」という用途で複合取得する場合、各 Domain の基本表現を画面固有の集計項目で拡張せず、Application 側の Query Port がその用途の Output を返せる。

この動機には以下の判断が含まれる。

- **Domain 自体に意味がある関連情報**なら、`TravelPlanWithPlaces` のような Domain 派生型が自然。Query Interface を使う場合も同じ Domain 派生型を返せる。
- **既存 Domain の不変条件・公開契約を維持したい**、または **複数 Domain の横断結果を独立して進化させたい**なら、Application 固有の Output を設ける意義がある。`TravelBudgetOverview` がその候補。
- **取得 Port の分離**も必要なら、`TravelBudgetQuery` を定義する。一方、専用 Output を UseCase が既存 Repository の値から合成する方法も成立するため、「Domain を変更しないためには必ず Query Interface が必要」とはしない。

ここでいう Application Output は **画面用の HTML 表現・文言・表示形式を持つ ViewModel とは別物**。予算集計という Application Operation の結果であり、純粋な表示整形は `presentation/` に置く。複合 Query の Snapshot を複数の UI が利用してもよい。


## 2. 第一候補：TravelBudgeting

旅行の予算設定・費用登録・費用配分・残額算出・予算超過判定という**予算管理固有の業務目的**を所有する Capability。単なる表示用 Join だけでは Capability を増やさない。

| 概念 | 想定 Owner | 目的 |
| --- | --- | --- |
| `TravelPlan` | `kernel/TravelPlan` | 旅行・Visit の Domain |
| `Place` | `kernel/Place` | 訪問先の Domain |
| `TravelBudget` | `capabilities/TravelBudgeting/domain` | 旅行に対する予算・規則 |
| `TravelExpense` | `capabilities/TravelBudgeting/domain` | 支出・費目・任意の訪問先への配賦 |
| `TravelBudgetOverview` | `capabilities/TravelBudgeting/usecases/outputs` | Plan / Place / Budget / Expense を合成した読み取り Snapshot |

`Money` / 通貨、Expense の独立 Kernel 化、Budget と Expense の所有範囲などは実装時に決定する。下記は**説明用の TypeScript 契約**であり、現行の実装済み型を表さない。

```ts
// Capability Domain：永続化・取得の契約
export interface TravelBudgetRepository {
  find(planId: TravelPlanId): Promise<TravelBudget>
  save(budget: TravelBudget): Promise<void>
}

// Application Read Port：複合読み取りを業務上の操作名で公開
export interface TravelBudgetQuery {
  findOverview(planId: TravelPlanId): Promise<TravelBudgetOverview>
}

// Application UseCase Output：複数 Kernel + Capability Domain の集計
export interface TravelBudgetOverview {
  readonly plan: TravelPlan
  readonly budget: TravelBudget
  readonly expensesByPlace: readonly {
    readonly place: Place
    readonly expenses: readonly TravelExpense[]
    readonly subtotal: Money
  }[]
  readonly unassignedExpenses: readonly TravelExpense[]
  readonly totalSpent: Money
  readonly remaining: Money
}
```

- `TravelBudgetFindUseCase` / `TravelBudgetUpdateUseCase` は `TravelBudgetRepository` を利用する。
- `TravelBudgetOverviewFindUseCase` は `TravelBudgetQuery` に依存し、集計を Application Output として公開する。HTTP / I/O は Infrastructure、Vue Reactivity は `createQueryExecution`、UI 文字列 / 表示変換は Presentation が担当。
- `TravelBudgetHttpApi` が `TravelBudgetRepository` と `TravelBudgetQuery` の両 Interface を `implements` し、`find` / `save` / `findOverview` を公開してもよい。分けるのは UseCase が参照する依存契約であり、Concrete Adapter の実体や DI 登録を無理に二重化する必要はない。
- Domain Repository は Application 固有 Output に逆依存しない。Server 側で合成するか複数 I/O を調整するか、どの Aggregate が集計ルールを持つかは具体的 Slice で決める。

```text
TravelPlanner/
├─ kernel/
│  ├─ TravelPlan/
│  └─ Place/
└─ capabilities/
   └─ TravelBudgeting/
      ├─ domain/
      │  ├─ TravelBudget.ts
      │  ├─ TravelExpense.ts
      │  └─ repositories/TravelBudgetRepository.ts
      ├─ usecases/
      │  ├─ TravelBudgetFindUseCase.ts
      │  ├─ TravelBudgetUpdateUseCase.ts
      │  ├─ TravelBudgetOverviewFindUseCase.ts
      │  ├─ queries/TravelBudgetQuery.ts
      │  └─ outputs/TravelBudgetOverview.ts
      ├─ providers/
      ├─ infrastructure/
      └─ presentation/
```

上記は**Owner と責務の候補**であり、Layer / Directory を一律に Scaffold する規則ではない。Capability は TravelPlan / Place の二 Kernel の公開 Domain を利用できるが、Kernel から Capability への逆方向依存は作らない。

### Query Interface と Operation の命名

`TravelBudgetRepository` と並べる読み取り Port は、ひとつの返却 Shape に固定した `TravelBudgetOverviewQuery` より、**Subject を揃えた `TravelBudgetQuery`** を第一候補とする。Domain-first naming により IDE で `TravelBudget` を検索した際の関連契約を辿りやすい。取得する情報の種類は **method** に表す。

- `TravelBudgetRepository.find(planId)`：Domain `TravelBudget` の取得。更新用 `save` と同じ Repository 契約に属する。
- `TravelBudgetQuery.findOverview(planId)`：Plan・Place・Budget・Expense を合成した **Application Projection** の取得。独立して永続化された `Overview` Entity が存在することは要求しない。
- `TravelBudgetOverviewFindUseCase.execute(planId)`：その Query Port を呼ぶ CQ Query UseCase。UI 側の `createQueryExecution` や HTTP Adapter と混同しない。

`findOverview` は「対象 ID を起点に、その用途に必要な読み取り結果を取得する」という Application の操作名として自然。`buildOverview` / `calculateOverview` は取得済みの要素からローカルで構築・算出する純粋処理を強く示唆するため、I/O を含む Port の名前には優先しない。`fetchOverview` も技術的な取得動詞として成立するが、この Repository の Domain-first / `Find` 語彙との整合を優先して Port には `findOverview` を使う。

Concrete の `TravelBudgetHttpApi` が **両 Interface を直接実装する場合は `findOverview` を公開する必要がある**。`fetchOverview` を内部 HTTP I/O / DTO 取得 Helper の名前に使うことは可能だが、`fetchOverview` だけでは `TravelBudgetQuery.findOverview` の実装にはならない。HTTP Transport の Request / Response DTO と Zod Validation は別境界に維持する。

Query Interface はひとつの UseCase や Output につき必ず別型にするものではなく、**意味がまとまる複数の読み取り Operation** を持てる。ただし、名前だけのために未使用メソッドを先行追加せず、`TravelBudgetQuery` に置く自然な操作が増えたときに増やす。逆に複数の無関係な読み取り責務を単一の巨大 Query に押し込めない。

## 3. 比較と併用

| Operation | 自然な取得契約 | Output |
| --- | --- | --- |
| TravelPlan Detail | `TravelPlanRepository.find` | `TravelPlanWithPlaces`（Domain 派生） |
| Budget 自体の取得・変更 | `TravelBudgetRepository` | `TravelBudget`（Domain） |
| 場所別費用と予算・残額の横断集計 | `TravelBudgetQuery` | `TravelBudgetOverview`（Application 固有 Projection） |

Query Interface と Domain 拡張は排他的ではない。例として `TravelBudgetQuery.findBudget(planId): Promise<TravelBudget>` のような Domain 型を返す追加の読み取り Operation も構成できる（このメソッド自体は将来の選択肢）。**Repository が存在するから Query Interface は不要**、**Query Interface が存在するから Repository をなくす**、という規則は採用しない。

## 4. 実装時に検証すること

1. Budget 設定 / Expense 登録など、Query 以外にも Capability 固有の振る舞いが必要であること。単なるページ単位の Join のためだけに新設しない。
2. 集計された `totalSpent` / `remaining` の **業務規則 Ownership** と表示用 ViewModel の境界。金額の単位・通貨・丸めを曖昧にしない。
3. Plan / Budget / Expense / Place の Snapshot 一貫性、Missing Place の扱い、Transaction の要否、取得時点と Refresh の意味。単一 HTTP Request で取得しても Atomic Snapshot が自動保証されるわけではない。
4. HTTP Transport DTO は Zod による Request/Response Schema を持ち、Domain / Application Output と分離する。Trace / Error cause を切らない。
5. Query UseCase は Plain TypeScript の Imperative Operation。QueryExecution による Reactive State への適応・UI の宣言的な読み取りを維持する。複数 State の二重管理はしない。
6. `TravelPreparation`（Plan + Place + Reservation / Checklist）、`TravelRecommendation`（Plan + Place + Preference）、`TravelItinerary`（Plan + Place + Schedule）も代替候補。意味と規模が自然な Vertical Slice を選ぶ。

**作業順**：開発遅延 #60 の後は Template Formatting を優先し、複合 Capability の実装検証は後続の作業として扱う。
