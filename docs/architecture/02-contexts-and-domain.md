# Contexts and Domain（コンテキストとドメイン）

Context は、同じ意味・概念を共有する業務や機能をひとつの領域としてまとめる最上位 Domain 境界 である。

```text
Context
├─ kernel/
│  └─ <kernel>/
│     ├─ providers/
│     ├─ usecases/
│     ├─ domain/
│     ├─ infrastructure/
│     └─ presentation/
├─ capabilities/
│  └─ <capability>/
│     ├─ providers/
│     ├─ usecases/
│     ├─ domain/
│     ├─ infrastructure/
│     └─ presentation/
└─ shared/
```

この構造を固定の雛形として要求しない。責務が発生したディレクトリだけを作る。

## Responsibility roles inside a Context（コンテキスト内の責務）

### `domain/`（ドメイン）

その機能の concept の標準表現 / 意味仕様を所有する。

Frontend Domain Object は サーバー側 DDD Entity の写像や、最終的な業務ルール強制 の主体であることを前提にしない。

```text
Domain Object
= Context 内で共有する concept meaning の canonical representation

≠ HTTP DTO
≠ Raw API Response
≠ Page-specific ViewModel
```

Plain object を 既定 としてよい。Entity / ValueObject / Aggregate / DomainService 等を 汎用的な DDD フレームワーク として先回りで作らない。

Query UseCase の意味と Domain Object が一致するなら、その Domain Object をそのまま Output にしてよい。Query 固有の投影 / 集約 / 意味 が必要な場合のみ Application Output を別途導入する。

Frontend で サーバー側の最終的なルール と同じ条件を使って操作抑制や 検証を行う場合、それは UX / Presentation 責務 として扱う。サーバー側の最終チェック は残す。

### TravelPlan ID（現在の具体例）

TravelPlan の識別子は branded `TravelPlanId` とし、`parse()` / `isValid()` は小文字 canonical
UUID v7（version / variant を含む）のみ受理する。trim / case 変換で補正せず、生成・存在確認・URL
encoding は Domain ID の責務にしない。生成は Server Store の Create 時だけに限定する。
Route / Client response / Server ingress はそれぞれ外部入力を検証し、Server は Client Context の
Schema を import しない。固定 Seed の ID 定数は neutral な `shared/demo/TravelPlanDemoIds.ts` で共有するが、
これはデモ URL の immutable な metadata に限定し、Domain Brand / Schema / mutable state は共有しない。

### `usecases/`（ユースケース）

命令的な Application Operation を所有する。

Query / Command は UseCase レベル で分離する。

```text
Query   = read
Command = state change request
```

具体的な UseCase class 実装は Vue / Nuxt Reactive API を知らない。

UseCase の取得・構成は `useXxxUseCase()` のような Context が所有する取得関数が担当できる。Vue DI を扱う処理は取得境界に閉じ込め、具体的な UseCase 実装は Plain TypeScript に保つ。

### `providers/`（依存関係の提供）

Repository 等の provider スコープで共有する依存関係について、具体実装の構成と DI binding を所有する。

代表形:

```text
providers/<xxxRepository>.ts
├─ concrete implementation selection / construction
├─ private InjectionKey
├─ registerXxxRepository()
└─ useXxxRepository()
```

Repository ごとに1ファイル とし、汎用的な `provider.ts` / `repositories.ts` へ複数 binding を集約しない。

UseCase instance 自体は provide しない。UseCase は状態を持たない Application Operation とし、`useXxxUseCase()` が必要な依存関係を取得して都度 compose する。

```text
repository-dependencies Nuxt plugin
→ registerXxxRepository(nuxtApp.vueApp, publicConfig)

UI / PageModel
→ useXxxUseCase()
→ useXxxRepository()
→ new module-private XxxUseCase(repository)
```

Provider が現在の設定に対応する 具体的な Repository を選択・生成し、Vue app ごとに binding する。SSR request 間で 可変な依存 instance を共有しない。

### `infrastructure/`（外部接続）

HTTP / 永続化 / 外部サービス との接続を所有する。

Infrastructure は Promise ベースの I/O を使用し、`useFetch` / `useAsyncData` を持ち込まない。

Repository 実装、通信スキーマ、通信 Mapper、Context 固有の API 等を必要に応じてここに置く。

### `presentation/`（UI 向け表現・適応）

Context 固有の UI 表現 / 適応 / 編集上の意味 を所有する。

Presenter / ViewModel / Form / Converter / Presentation State 等の詳細は [Presentation and UI](04-presentation-and-ui.md) を参照する。

## Repository boundary（リポジトリ境界）

Repository は Architecture core の必須 抽象 ではない。

導入する主な意義は、UseCase / Domain の語彙と Infrastructure / 通信の語彙の境界 を 利用側から明示すること。

```text
UseCase / Domain
→ Repository contract
→ Infrastructure implementation
→ Transport
```

複数実装や test double のためだけに Repository を作る、という理解に限定しない。一方、Repository が単に method の委譲 を増やすだけで 意味上の境界 を作らないなら導入しない選択もある。

具体的な Repository 契約 は Context / Domain がその責務を持つ。

汎用的な `Repository<Entity, Id>` 等へ Domain の意味規則 を押し込めない。

Domain Repository と Application Read Port は、戻り値の表現とは別の判断軸で選択する。Domain の取得・保存契約は `domain/repositories/`、用途固有の複合 Query は `usecases/` に置く。Application Output を返すために Domain Repository を Application へ逆依存させない。具体例は後述の Budgeting と、TravelPlan Find の比較を参照する。

## Domain-owned operations（ドメインが所有する操作）

操作が自然に Named Concept に属する場合は `Concept.operation()` を優先する。

```text
TravelPlan.create(...)
UserId.from(...)
UserId.parse(...)
SomeError.from(...)
```

目的は 概念上の名前空間、IDE での発見しやすさ、可読性、意味的な凝集性。

Domain Behavior と UseCase orchestration は混同しない。

## Named constant sets（名前付き定数集合）

意味を持つ constant set は原則として `as const` Object + 同名 Literal Union Type を使用する。

```ts
/**
 * 通常利用と保管を表す TravelPlan の状態軸。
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

Magic String や Anonymous Literal Union を必要以上に散在させない。

## Persisted work-in-progress Draft（永続化される作業途中データ）

サーバー側に永続化され、再開 / 自動保存 / 所有関係 / 有効期限 / クリーンアップ等の独立したライフサイクルを持つ作業途中データは、成立済み Entity の単なる `Draft` status として扱わず、目的を持つ作業途中の concept としてモデリングする。

```text
UserCreationDraft --register--> User
UserCreationDraftId           UserId

User + UserEditDraft --apply--> updated User
```

規則:

- 裸の `Draft` を避け、`XxxCreationDraft` / `XxxEditDraft` のように目的を名前へ含める。
- Presentation 内だけの未保存入力は Domain Draft にせず `XxxForm` とする。
- `XxxCreationDraftId` と成立後の `XxxId` は別の識別子。
- `register` / `apply` は単なる CRUD `update` に意味を潰さず、業務遷移として明示する。
- Storage のマッピングを先に決めず、Domain の識別 / ライフサイクル / 不変条件 / トランザクション境界 を先に決める。
- `Draft<T>` のような 汎用的な抽象 を先回りで作らない。


## TravelPlan Content と操作（PR #44）

> **2026-10-25 の設計合意を実装:** Domain、HTTP、Server 保存、UI を同じ Plan / Visit 状態へ統合する。再レビューと Ready / merge は別の判断とする。PR #44 の基本契約を起点に、2026-10-27 の **派生 Domain 表現による Find 契約**と、PR #66 の安定 Visit ID / 更新入力を反映した現行契約を示す。

`TravelPlanContent` は title / destinationRegionIds / startDate / endDate / description / highlights の**6基本項目**。成立済み `TravelPlan` が ID と訪問予定を持つ。行き先は選択順の `destinationRegionIds: readonly RegionId[]` で、1〜9件の既知 Region を重複なく保持する。

```ts
export interface TravelPlanVisit {
  readonly id: TravelPlanVisitId
  readonly travelPlanId: TravelPlanId
  readonly placeId: PlaceId
}

export type TravelPlan = TravelPlanContent & {
  readonly id: TravelPlanId
  readonly visits: readonly TravelPlanVisit[]
}
```

`TravelPlan.visits` が Place を訪問する予定を所有することは TravelPlan Kernel の基本 Domain Meaning。Place の canonical object は Place Kernel が所有し、Plan の訪問状態を逆保持しない。子 Visit が親 `travelPlanId` を持つことは許容するが、**`visit.travelPlanId === plan.id`** を `TravelPlan.create(values: TravelPlan)` 等の Domain 構築境界で保証する。PR #66 で identity を Server 発行 UUID v7 の `TravelPlanVisitId` とし、同じ Place の再追加と以前の Visit を区別する。**同一 Plan に同一 Place を複数登録することは現段階では引き続き禁止**。Visit ID の重複も拒否する。独立 Visit Kernel 化・日時・複数回訪問は別の要件として判断する。

`TravelPlan.create` は型付きの既検証 Domain values を組み立て、highlights / visits を defensive copy し、上記の親一致と現行重複制約を確認する。生の title を受け取らないので、`TravelPlanTitle.parse(input.title)` は従来どおり raw input を扱う UseCase が Domain operation として呼んでよい。`TravelPlan.create` は HTTP DTO / 全 field の raw validator ではない。

Create の `TravelPlanInput` は基本情報に加えて **`placeIdsToVisit: readonly PlaceId[]`** を持つ。Create 前に Plan / Visit ID は存在しないため Server が発行する。Update は `TravelPlanUpdateInput` に分け、**置換後の全 Visit** を `visits: { id?: TravelPlanVisitId; placeId: PlaceId }[]` として送る。既存 ID は同じ Plan / Place の有効 Visit に限り引き継げ、ID なしは新規発行となる。同じ Place による暗黙の ID 引継ぎ、削除 ID の復活、別 Plan / Place への転用は禁止する。`TravelPlanContent` は6基本情報のままで、Application Input と成立済み Domain の形を同一にする必要はない。

`TravelPlanChanges = Partial<Omit<TravelPlan, 'id'>>` は変更候補値の型であり、許可操作・変換・runtime validation・HTTP PATCH を表さない。description と帰着日の値なしは Domain / Application と HTTP DTO で別契約とする。Form は Presentation の未保存入力であり、Query data の一般的 mirror ではない。

### TravelPlan の帰着日と状態軸

出発日 `startDate: string` は必須。帰着日 `endDate: string | undefined` は Domain Content と Create / Update Input の必須キーで、`undefined` が予定未定を表す。日付は実在する `YYYY-MM-DD`（西暦 0001–9999 年）とし、帰着日を指定した場合は出発日以降とする。同日の旅行も、別 Plan と日程が重複する旅行も登録できる。全置換による消去と境界変換は [Transport](05-transport-and-api-boundary.md#travelplan-の-operation-ごとの-http-契約) を参照する。

`TravelPlanStatus.Temporal.from(plan, today)` は予定日と明示された基準日から `TravelPlanTemporalStatus` を導出する。

| 値 | 成立条件 |
| --- | --- |
| `Upcoming` | 出発日が基準日より後 |
| `Ongoing` | 出発日が基準日以前で、帰着日が基準日以降または未定 |
| `Past` | 確定した帰着日が基準日より前 |

出発日・帰着日当日を期間中に含める。暦日の取得は呼出側が所有し、Domain の判定は純粋に行う。分類は予定期間との関係を表し、実際に出発・旅行・帰着したかは判定しない。旧 Draft / Ready を廃止し、Temporal の値は Entity・保存レコード・HTTP DTO の field に含めない。

`domain/statuses/` では、独立した `TravelPlanTemporalStatus` と `TravelPlanArchiveStatus` の実体を `TravelPlanStatus.Temporal` / `.Archive` が参照する。各軸に同名の Literal Union Type を持たせ、`from` は判定を持つ個別 Concept に属する。Archive の `Unarchived` / `Archived` は定義と集約登録までを試す。Plan ごとの保管状態を取得できる段階で Archive の判定と全軸の snapshot を検討する。

### Application Operation / Persistence は Domain の包含関係と別軸

- **Create:** Create Form から基本情報と訪問予定を一度に指定できる。Create UseCase / 一つの HTTP Request / Server の一確定単位で ID を発行して保存する。
- **Edit:** 基本情報 + Visit の全置換を、一つの Update Command と一つの HTTP Request で保存する。Form を保存せず破棄すれば両方未適用。Content PUT と複数 Visit API を順次実行して「一括保存」とは呼ばない。
- **Detail:** 個別 `TravelPlanVisitAddUseCase` / `TravelPlanVisitRemoveUseCase` と POST / DELETE によって即時反映できる。同じ Aggregate の部分状態を独立 Application Operation から更新する自然な業務都合であり、別 Aggregate / Capability を要求しない。
- **Read（PR #44 実装済み）:** Find / List / Create / Update の `TravelPlan` は `visits` を含む。**現在は** Find だけ `TravelPlanWithPlaces` へ拡張し、List / Create / Update / Rename の既存戻り値まで変更しない。必要なら独立 Visit Query を残せるが、表示に使用する Source of Truth と refresh を定義し、古い snapshot と矛盾させない。

全体 Create / PUT は HTTP boundary に新規 Place ID / 既存 ID 付き Visit を区別する Zod DTO を持ち、Domain Entity / Visit を生 DTO として流用しない。title-only PATCH は維持する。各 Place の形式・存在・重複・基本情報の検証を Server が実施し、**一 Request でも二 Store の書込なら自動的に atomic とはならない**ため、commit / rollback 等の具体的な一括保証を実装・テストする。DB 上の保存形式は分離してよい。古い Edit Input と個別 Visit Command の競合は Server-side version 等で検討し、CommandExecution に completion suppression を追加しない。

## Budgeting / CostEstimate（PR #66）

`kernel/CostEstimate/` は旅行の見積費用を所有し、`capabilities/Budgeting/` は任意の予算上限と見積合計を比較する。見積は実支出ではなく、上限がなくても登録・更新・削除できる。上限超過は表示する状態であり保存禁止条件ではない。

```mermaid
flowchart LR
  CE["CostEstimate Kernel"] -.->|"公開 Plan / Visit ID"| TP["TravelPlan Kernel"]
  TP -.->|"公開 Place Concept"| PL["Place Kernel"]
  CE -.->|"関連時点の PlaceId"| PL
  B["Budgeting Capability"] -.->|"公開 Concept"| CE
  B -.->|"公開 Concept"| TP
  B -.->|"公開 Concept"| PL
  B -->|"Application Read Port"| Q["BudgetQuery.findOverview"]
  Q -->|"返却値"| O["BudgetOverview"]
```

破線は Client の公開 Domain Concept への依存、実線は Capability 内の契約と返却値の関係。HTTP 呼出順・Server の transaction を表す図ではない。Kernel は Capability を参照せず、CostEstimate は他 Kernel の Provider / Infrastructure を利用しない。

| Concept / contract | Owner / invariant |
| --- | --- |
| `Money` / `CurrencyCode` | Context `shared/domain/`。JPY の非負・安全な整数。安全な加算を行い、通貨不一致・overflow を拒否する |
| `CostEstimate` | UUID v7 ID、必須 PlanId、名称、Money、任意の Visit 関連。関連は VisitId + 関連時点の PlaceId の snapshot |
| `CostEstimateRepository` | `list(planId)` / `create(input)` / `update(id, changes)` / `remove(id)`。Domain の取得・変更単位を表す |
| `BudgetSetting` | PlanId を identity とする任意上限。Plan が存在し設定がなければ上限未設定を返す |
| `BudgetSettingRepository` | `find(planId)` / `setLimit(planId, limit)`。上限の設定・変更・解除 |
| `BudgetQuery` | Capability の Application Read Port。`findOverview(planId)` は Plan / Place / 設定 / 見積と集計を一つの取得操作で返す |
| `BudgetOverview` | Application 用の plain snapshot。Domain Entity / HTTP DTO / UI ViewModel と区別する |

`BudgetSettingRepository` と `BudgetQuery` は、それぞれ Domain の保存契約と Application の複合 Read Port として分離したまま維持する。一方、HTTP Adapter は `BudgetHttpApi implements BudgetSettingRepository, BudgetQuery` で共通化する。Nuxt Plugin は request / app instance ごとに同一 Adapter を両 Port へ登録する。UseCase の参照契約は混合せず、`find` / `setLimit` と `findOverview` の Error 変換も Port ごとに区別する。

`estimatedTotal` は保存済み見積から導出し、別の保存値にしない。`remaining = limit - estimatedTotal` と `isOverBudget` は上限設定時のみ存在する。残額は負になり得る独立した符号付き表現であり、非負 Money の invariant を緩めない。0円の上限は設定ありとして扱う。

Visit 関連を作成・変更するときは Server が同じ Plan の有効 Visit を検証する。Visit を削除しても見積と historical association は残り、合計にも含める。同じ Place を再追加した Visit は別 ID となり、古い見積を自動で関連付け直さない。変更しない historical association は部分更新で省略できる。関連先 Place を取得できれば名称を表示し、取得不能は「Place 削除済み」と断定しない。現行 Visit の必須 Place が欠落する場合は Find 同様に整合性エラーとする。

`CostEstimateChanges` は変更可能な field に限り、未指定を維持、関連先の present + undefined を明示解除として扱う。HTTP の null との対応は Mapper が所有する。Server は変更後全体を検証してから確定し、失敗時には部分保存しない。試作 in-memory Store の同期処理による保証であり、永続 DB・複数 process の transaction / version 検査は提供しない。

## Place / Visit

Place Kernel は日本国内の `Region`（広域エリア）と `Place`（訪問可能な Spot）を所有する。`RegionId` は北海道から沖縄までの9エリアを識別する固定コード。`PlaceId` は従来どおり小文字 canonical UUID v7 の branded string とし、`parse` / `isValid` は形式を検査する。Spot の登録有無は Server が検証する。`Place` は `id / name / locality / regionId` を持ち、`PlaceListUseCase` と `/places` は Spot を返す。

TravelPlan の Destination は Region を、Visit は Spot を参照する。Spot の所属 Region は固定 Spot Seed が所有する。Destination 外の Spot も登録でき、Destination 選択と Visit の追加・削除は独立する。固定5 Demo Plan は ID、Visit、見積との関係を維持し、直島を四国、京都を関西、札幌を北海道、金沢を中部、那覇を沖縄に対応させる。

`TravelPlanVisit` は TravelPlan Kernel が所有する「一つの訪問予定」。Domain 側の `PlaceId` は type-only import、Transport Schema / Mapper で `PlaceId.parse / isValid` を runtime import できる。**Kernel は Bounded Context ではなく、他 Kernel の Domain Concept を基本モデルへ含めることは自然**。可能なら ID 参照を優先するが、将来の参照を ID 型に固定した一般禁止ではない。Place の Provider / HTTP Adapter へ直接依存せず、不要な逆方向 import と循環を回避し、新たな Kernel 間依存はレビューする。PR #43 の依存表全体・Capability 条件の緩和は Planned のまま。

現在の prototype は Content と Visit を `TravelPlanStore` の一つのレコードに保存する。`TravelPlanVisitStore` は同じレコードを射影取得・個別操作する facade で、独立した mutable Relation Map は持たない。基本 HTTP response は `visits: { id, place_id }[]` とし、Find だけ関連 Place を必須で含める。Mapper が外側の Plan ID を各 Domain Visit へ補う。

Detail は個別 Command 成功後に Plan Query を再取得し、表示を `TravelPlan.visits` に統一する。`VisitListUseCase` / GET visits は関係のみの射影として維持するが、現在の Page では第二の表示元として併用しない。Create / Edit は未保存 Form の全選択を一括保存し、Edit は既存 Visit の ID も保持する。古い Edit Form の全体 PUT は他画面で追加された Visit を上書きし得る一方、既に削除された既存 ID を復活させる入力は拒否する。version / precondition による一般的な競合検出は未導入。

`app/contexts/TravelPlanner/shared/errors/DomainInvariantError.ts` を Context 内の Domain invariant 違反 Error として**今回実験的に導入**する。`AppError` を継承するが、Domain Rule の判定は TravelPlan が所有し、Concrete `UseCaseError.from()` が必要に応じ Application Meaning に変換し元の `cause` を保持する。Framework の `AppError / UseCaseError / UiError` は CQ Execution と一貫した Error Handling を提供する Library 側の契約として維持し、Context 固有の Domain invariant を Framework に持ち込まない。

訪問予定は Detail では即時反映、Edit / Create では Form の未保存入力として扱う。Capability は独立した VisitPlanning 目的が必要になったときだけ検討する。

### TravelPlan Find：Query Interface と Domain 拡張

TravelPlan の詳細取得には、登録済み Visit と対応する Place 情報が必要になる。このとき **関連情報をどの表現に含めるか**と、**UseCase がどの取得 Interface に依存するか**は別の設計判断となる。

現在は、**Domain の派生表現 `TravelPlanWithPlaces` を既存の `TravelPlanRepository` から取得する構成**を採用している。Query Interface を分ける構成にも利点があり、両者は併用できる。

#### Domain の派生表現

`TravelPlan` は Visit の関係として `visits: readonly TravelPlanVisit[]` を保持する。基本の `TravelPlan` は各 Place の取得を成立条件にしない。Place が解決された表現を別の Domain 型で表す。

~~~ts
export type TravelPlanVisitWithPlace = TravelPlanVisit & {
  readonly place: Place
}

export type TravelPlanWithPlaces = Omit<TravelPlan, 'visits'> & {
  readonly visits: readonly TravelPlanVisitWithPlace[]
}
~~~

この表現は Visit の `travelPlanId` / `placeId` と参照先 `place` を同じ要素に保持するため、Detail で Place を表示でき、Edit で Visit ID を使って Form を生成できる。Visit に日時・順序等の属性が加わっても、`TravelPlanVisitWithPlace` はそれらを引き継ぐ。

TypeScript の構造的型付けでは `TravelPlanWithPlaces` は `TravelPlan` と互換であり、`Omit` は `visits` を失わせるためではなく要素型を具体化するために用いる。Place Kernel が所有する公開 `Place` だけを型として参照し、Domain が Place の Provider / Infrastructure に依存することはない。

`TravelPlan.createWithPlaces` は既存 `TravelPlan.create` の親 Plan ID 一致・現在の Visit 重複制約に加え、`visit.placeId === visit.place.id` を検証し、highlights / Visit / Place を defensive copy する。通信・取得・HTTP DTO の解釈は行わない。

現在の取得契約は次のようになる。

~~~ts
interface TravelPlanRepository {
  find(id: TravelPlanId): Promise<TravelPlanWithPlaces>
  // list / create / update / rename 等の契約
}

class TravelPlanFindUseCase {
  constructor(private readonly repository: TravelPlanRepository) {}

  async execute(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
    try {
      return await this.repository.find(id)
    }
    catch (error) {
      throw TravelPlanFindUseCaseError.from(error)
    }
  }
}
~~~

UseCase の公開契約に Domain 型を直接使うほか、IDE discoverability などを重視して次のように別名を付けることもできる。

~~~ts
export type TravelPlanFindOutput = TravelPlanWithPlaces
~~~

これは同じ型への alias であり、別の Runtime representation や Mapper を増やすものではない。権限・集計など Find 固有の情報が必要なら、Domain と異なる Application Output を構築する選択肢もある。**Output の名前を付けることと、独立した Output 構造を作ることは別の判断**となる。

#### Query Interface に読み取りを分ける構成

Read / Write の依存契約を明確に分けたい場合、Application 側に `TravelPlanQuery` を設け、読み取りをまとめられる。

~~~ts
export interface TravelPlanQuery {
  find(id: TravelPlanId): Promise<TravelPlanWithPlaces>
  list(): Promise<readonly TravelPlan[]>
}

export class TravelPlanHttpApi
  implements TravelPlanRepository, TravelPlanQuery {
  // 同じ Infrastructure Adapter が両 Interface を満たせる
}
~~~

`TravelPlanFindUseCase` は `TravelPlanQuery` に依存する。これは UI の `QueryExecution` や Framework の `QueryUseCase` と異なり、Application Operation が必要とする **読み取り Port** である。1 UseCase あたり1メソッドへ限定する必要はなく、`TravelPlanQuery` は複数の読み取り操作を公開できる。

Concrete Adapter を分割せずに、UseCase から参照できる Read / Write の契約だけを分離することもできる。Application 固有の Output を Repository の Domain-owned Interface から返すと逆依存になるため、その場合は Application 側の Query Interface や UseCase 内での合成など適切な Ownership を選ぶ。

#### 比較と併用

| 観点 | Domain 拡張 | Query Interface の分離 |
| --- | --- | --- |
| 主な関心 | Plan / Visit / Place の関係情報の表現 | UseCase の読み取り依存契約 |
| Visit ID と Place 詳細 | `visits[]` へ一体的に保持できる | 実際に返す Output の構造による |
| Read / Write の分離 | Repository の契約に依存 | 別 Interface として明示できる |
| 向いている変化 | Domain に意味を持つ関連情報の追加 | 検索・集計・Permission など Query 固有の取得要求 |
| 代償 | 派生型と他 Kernel 公開型への依存 | 取得 Port・DI・Provider 契約の増加 |

| UseCase の依存先 ＼ 戻り値 | Domain `TravelPlanWithPlaces` | Application 固有の Output |
| --- | --- | --- |
| `TravelPlanRepository` | **現在の構成** | UseCase 側の合成等で Domain → Application の逆依存を避ける |
| `TravelPlanQuery` | **併用例**：`query.find(): Promise<TravelPlanWithPlaces>` | Query 固有の Output を Port が返す |

つまり、後から `TravelPlanQuery.find(): Promise<TravelPlanWithPlaces>` として Query Port を分けても、Domain 型や HTTP の Response shape を変更する必要はない。両者は相互排他的なアーキテクチャ選択ではない。

また、Place の情報鮮度は Domain に含めても Application Output に含めても取得時点の Snapshot であり、Interface や型の選択だけで通信回数・Server-side consistency は決まらない。

#### Find と PlaceList の取得目的

- `GET /api/travel-plans/:id` は登録済み Visit とそれぞれの Place 情報を返す。Find 専用 Server / Client Zod Schema と Mapper を使用する。
- `GET /api/places` / `PlaceListUseCase` は追加候補の Place 一覧を独立取得する。候補取得に失敗しても登録済み Visit は表示・削除でき、Select / Add だけを制限する。
- Find 成功時の `visits: []` は真の0件を意味する。未取得・失敗と区別する。
- 参照先 Place 欠落時には必須 `place` が満たせないため、Find は HTTP 500 / `TRAVEL_PLAN_VISIT_PLACE_MISSING` で失敗する。Plan 不在の404と区別し、cause / traceId を保持する。Visit の silent filter は行わない。
- Visit Add / Remove 成功後は Plan Query を refresh し、Visit 関係と Place 情報を同期する。Detail / Edit の用途別の Query lifecycle と、Execution State に基づく宣言的な表示を維持する。

