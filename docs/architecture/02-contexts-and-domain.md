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
export const TravelPlanStatus = {
  Draft: 'draft',
  Confirmed: 'confirmed',
} as const

export type TravelPlanStatus =
  typeof TravelPlanStatus[keyof typeof TravelPlanStatus]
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

> **2026-10-25 の設計合意を実装:** Domain、HTTP、Server 保存、UI を同じ Plan / Visit 状態へ統合する。再レビューと Ready / merge は別の判断とする。以下は当時の実装済み Contract の記録であり、後述の 2026-10-27 **派生 Domain 表現による Find 契約**とは区別する。

`TravelPlanContent` は title / destination / startDate / endDate / description / highlights の**6基本項目**のまま。成立済み `TravelPlan` が ID / status と訪問予定を持つ。

```ts
export interface TravelPlanVisit {
  readonly travelPlanId: TravelPlanId
  readonly placeId: PlaceId
}

export type TravelPlan = TravelPlanContent & {
  readonly id: TravelPlanId
  readonly status: TravelPlanStatus
  readonly visits: readonly TravelPlanVisit[]
}
```

`TravelPlan.visits` が Place を訪問する予定を所有することは TravelPlan Kernel の基本 Domain Meaning。Place の canonical object は Place Kernel が所有し、Plan の訪問状態を逆保持しない。子 Visit が親 `travelPlanId` を持つことは許容するが、**`visit.travelPlanId === plan.id`** を `TravelPlan.create(values: TravelPlan)` 等の Domain 構築境界で保証する。現在の identity は `(travelPlanId, placeId)` なので、**同一 Plan に同一 Place を複数登録することは現段階では禁止**。ただし複数回訪問自体を永久に禁止する業務不変条件ではなく、VisitId / 訪問日時等が必要になった際に再検討する。

`TravelPlan.create` は型付きの既検証 Domain values を組み立て、highlights / visits を defensive copy し、上記の親一致と現行重複制約を確認する。生の title を受け取らないので、`TravelPlanTitle.parse(input.title)` は従来どおり raw input を扱う UseCase が Domain operation として呼んでよい。`TravelPlan.create` は HTTP DTO / 全 field の raw validator ではない。

`TravelPlanInput` は基本情報に加えて **`placeIdsToVisit: readonly PlaceId[]`** を持つ。Create 前に Plan ID は存在しないため、Visit の親 ID を各 Input へ `undefined` として複製しない。Server が Plan ID を発行して Visit を構築する。Edit Input でも Plan ID は操作の引数から受け取り、`placeIdsToVisit` は**置換後の全 PlaceId** を意味する。`TravelPlanContent` は6基本情報のまま、`TravelPlanInput` と成立済み Domain `TravelPlan` の形は同一でなくてよい。Visit が日時等を持つようになれば Input の形を必要に応じて進化させる。

`TravelPlanChanges = Partial<Omit<TravelPlan, 'id'>>` は変更候補値の型であり、許可操作・変換・runtime validation・HTTP PATCH を表さない。description の optional / undefined は Domain / Application と HTTP DTO で別契約とする。Form は Presentation の未保存入力であり、Query data の一般的 mirror ではない。

### Application Operation / Persistence は Domain の包含関係と別軸

- **Create:** Create Form から基本情報と訪問予定を一度に指定できる。Create UseCase / 一つの HTTP Request / Server の一確定単位で ID を発行して保存する。
- **Edit:** 基本情報 + Visit の全置換を、一つの Update Command と一つの HTTP Request で保存する。Form を保存せず破棄すれば両方未適用。Content PUT と複数 Visit API を順次実行して「一括保存」とは呼ばない。
- **Detail:** 個別 `TravelPlanVisitAddUseCase` / `TravelPlanVisitRemoveUseCase` と POST / DELETE によって即時反映できる。同じ Aggregate の部分状態を独立 Application Operation から更新する自然な業務都合であり、別 Aggregate / Capability を要求しない。
- **Read（PR #44 実装済み）:** Find / List / Create / Update の `TravelPlan` は `visits` を含む。**現在は** Find だけ `TravelPlanWithPlaces` へ拡張し、List / Create / Update / Rename の既存戻り値まで変更しない。必要なら独立 Visit Query を残せるが、表示に使用する Source of Truth と refresh を定義し、古い snapshot と矛盾させない。

全体 Create / PUT は HTTP boundary に `place_ids_to_visit` 等の Zod DTO を持ち、Domain Entity / Visit を生 DTO として流用しない。title-only PATCH は維持する。各 Place の形式・存在・重複・基本情報の検証を Server が実施し、**一 Request でも二 Store の書込なら自動的に atomic とはならない**ため、commit / rollback 等の具体的な一括保証を実装・テストする。DB 上の保存形式は分離してよい。古い Edit Input と個別 Visit Command の競合は Server-side version 等で検討し、CommandExecution に completion suppression を追加しない。

## Place / Visit

Place は TravelPlanner の独立 Kernel。`PlaceId` は小文字 canonical UUID v7 の branded string とし、`parse` / `isValid` は形式のみ検査、登録有無は Server の責務。`Place` は `id / name / locality` を持ち、`PlaceListUseCase` と `/places` を提供する。

`TravelPlanVisit` は TravelPlan Kernel が所有する「一つの訪問予定」。Domain 側の `PlaceId` は type-only import、Transport Schema / Mapper で `PlaceId.parse / isValid` を runtime import できる。**Kernel は Bounded Context ではなく、他 Kernel の Domain Concept を基本モデルへ含めることは自然**。可能なら ID 参照を優先するが、将来の参照を ID 型に固定した一般禁止ではない。Place の Provider / HTTP Adapter へ直接依存せず、不要な逆方向 import と循環を回避し、新たな Kernel 間依存はレビューする。PR #43 の依存表全体・Capability 条件の緩和は Planned のまま。

現在の prototype は Content と Visit を `TravelPlanStore` の一つのレコードに保存する。`TravelPlanVisitStore` は同じレコードを射影取得・個別操作する facade で、独立した mutable Relation Map は持たない。基本 HTTP response は `visits: { place_id }[]` とし、Find だけ関連 Place を必須で含める。Mapper が外側の Plan ID を各 Domain Visit へ補う。

Detail は個別 Command 成功後に Plan Query を再取得し、表示を `TravelPlan.visits` に統一する。`VisitListUseCase` / GET visits は関係のみの射影として維持するが、現在の Page では第二の表示元として併用しない。Create / Edit は未保存 Form の全 Place ID を一括保存する。古い Edit Form の全体 PUT は他画面の Visit 変更も上書きし得る。version / precondition は未導入で、現在は後勝ちの全体置換となる。

`app/contexts/TravelPlanner/shared/errors/DomainInvariantError.ts` を Context 内の Domain invariant 違反 Error として**今回実験的に導入**する。`AppError` を継承するが、Domain Rule の判定は TravelPlan が所有し、Concrete `UseCaseError.from()` が必要に応じ Application Meaning に変換し元の `cause` を保持する。Framework の `AppError / UseCaseError / UiError` は CQ Execution と一貫した Error Handling を提供する Library 側の契約として維持し、Context 固有の Domain invariant を Framework に持ち込まない。

訪問予定は Detail では即時反映、Edit / Create では Form の未保存入力として扱う。Capability は独立した VisitPlanning 目的が必要になったときだけ検討する。

### TravelPlan Find：Query Interface vs Domain 拡張（2026-10-27 実装契約）

> **結論:** 今回の Vertical Slice では **派生 Domain Model（`TravelPlanVisitWithPlace` / `TravelPlanWithPlaces`）+ 既存の `TravelPlanRepository`** を採用する。Find UseCase も `TravelPlanWithPlaces` を直接返す。**`TravelPlanFindOutput = TravelPlanWithPlaces` はドキュメント内の任意の命名例であり、今回の実装対象ではない。** 独立した Output shape や `TravelPlanQuery` Interface も導入しない。ただし両案とも有効であり、後者を一般的に否定しない。**Query Interface と Domain 拡張は本来別の設計軸で、将来は併用できる。** この節は採用した実装契約と、比較の経緯・未採用の代替案を区別して残す。

#### 今回の具体的課題と変えない前提

- `TravelPlan` は TravelPlan Kernel が所有し、`visits: readonly TravelPlanVisit[]` に Visit 関係を保持する。`TravelPlanVisit` は `travelPlanId` と `placeId` を持つ。Place の canonical object は Place Kernel が所有し、逆向きの Plan 関係は持たない。
- Detail では Visit の `place.name` / `place.locality` が必要だが、以前は Find が基本 `TravelPlan` を返し、PageModel が別 `PlaceListUseCase` の**全候補**と ID で照合していた。現在は Find の nested Place だけを登録済み Visit の表示元とし、候補一覧の失敗を表示・削除へ波及させない。
- **A：Detail + PlaceList は維持する。** Detail の `GET /api/travel-plans/:id` が「その Plan に登録済み Visit と対応する Place 情報」を返す。一方、`GET /api/places` / `PlaceListUseCase` は未登録も含む**追加候補一覧**を独立して返す。後者が失敗しても前者の表示を失わせない。
- `TravelPlanFindUseCase` の名前と QueryUseCase / QueryExecution の分離、Detail / Edit で利用する既存の Find Operation を維持する。未保存 Edit Form、個別 Visit Add / Remove、Command 成功後の Plan refresh の契約は変えない。

#### A. 派生 Domain Model：今回採用する形

`TravelPlan` 自体の `visits` をなくしたり、すべての `TravelPlan` に `Place` を必須化したりしない。**Visit が Place を解決した表現だけを追加する**。

```ts
export type TravelPlanVisitWithPlace = TravelPlanVisit & {
  readonly place: Place
}

export type TravelPlanWithPlaces = Omit<TravelPlan, 'visits'> & {
  readonly visits: readonly TravelPlanVisitWithPlace[]
}
```

- `TravelPlanWithPlaces` は `visits` に `travelPlanId` / `placeId` / `place` を一緒に保持するため、Edit で必要な ID 関係を失わず、Detail で `plan.visits[index].place.name` を直接表示できる。将来 Visit に日時・順序などの属性が加わっても `TravelPlanVisitWithPlace` が引き継ぐ。
- TypeScript の構造的型付けでは `TravelPlanWithPlaces` を `TravelPlan` として扱える。`Omit` して `visits` の型を置換するのは、元の Visit の情報を消すためではなく、Place を含む型へ**精緻化**するためである。
- `TravelPlan` の成立条件は Place の取得を要求しない。`TravelPlanWithPlaces` は「登録済み Visit の関連 Place が解決済み」という**別の Domain 表現**。Query 固有の UI ViewModel でも HTTP DTO でもなく、TravelPlan に属する意味のある表現として扱う。ただし Place Kernel の公開 `Place` への新たな依存なので、循環・Ownership を具体実装でレビューする。
- 今回 `TravelPlan` → `TravelPlanWithVisits` → `TravelPlanWithPlaces` の三段階へ再編しない。`TravelPlan` が Visit を保持する既存の Domain Contract は維持する。基本情報だけの TravelPlan 表現が必要になった場合に別途検討する。
- `WithPlaces<T>` / `With<T, U>` 等の汎用型は導入せず、まず `TravelPlanWithPlaces` という Domain-first の具体型を使う。

`TravelPlan.create(...)` は既存の TravelPlan（Visit を含む）の構築 Operation として保つ。`TravelPlan.createWithPlaces(...)` を追加する場合は、親 Plan ID と全 Visit の一致、現行の Visit 重複禁止、`visit.placeId === visit.place.id`、nested Place / Visit / highlights の defensive copy を保証範囲として明記する。単なる Mapper で十分なケースにまで Factory を必須化しないが、検証・コピーが Domain Invariant なら Concept-owned Operation を優先する。Factory は Place の読み取り I/O を行わない。

```ts
// 現在の Find 契約（抜粋）
interface TravelPlanRepository {
  find(id: TravelPlanId): Promise<TravelPlanWithPlaces>
  // create / update / rename / list 等の既存契約は必要な範囲で維持
}
```

`TravelPlanHttpApi` が Find 用の Server Response を Zod で検証し、`TravelPlanWithPlaces` に変換する。

**Output の命名は選択肢であり、Domain 拡張に必須ではない。** 例えば `TravelPlanFindUseCase` は、`QueryUseCase<TravelPlanId, TravelPlanWithPlaces>` として Domain 型を直接公開してもよいし、同じ型に `TravelPlanFindOutput` という Application Operation 側の名前を付けてもよい。どちらも同じ Domain 表現を返し、型エイリアス自体は意味変換・新たなデータ構造・責務分離を追加しない。**実装上の好みや API discoverability に応じて選べるもので、Query UseCase に専用 Output 名を要求する一般規則にはしない。**

たとえば、Find Operation の公開契約を IDE で辿りやすくしたい場合には、**次のような型エイリアスを選ぶ余地がある（説明用であり、PR #61 の実装指示ではない）**。今回の Repository / Find UseCase はともに Domain `TravelPlanWithPlaces` を直接返す。

```ts
// ドキュメント内の比較例のみ。今回実装しない。
export type TravelPlanFindOutput = TravelPlanWithPlaces

// 仮に採用するなら UseCase の公開型名に利用できる。
// QueryUseCase<TravelPlanId, TravelPlanFindOutput>

// 今回採用する実装は Domain 型を直接返す。
// QueryUseCase<TravelPlanId, TravelPlanWithPlaces>
```

この例の `Output` は **UseCase を検索・利用するときの明示的な名前**であり、既存 Domain 表現と同じ型を指す。**必須の Application Output 型でも、実装しておくべき将来用インターフェースでもない。**新しい実行時 Object・Wrapper・Mapper・検証層は作らない。TypeScript の型エイリアスなので別の nominal type にもならない。将来 Permission や検索結果など Find 固有の情報が必要になれば、`TravelPlanFindOutput` の**中身を再設計**するが、その際に Domain Repository が Application Output へ逆依存しないよう、UseCase による合成や Query Interface 等の契約を改めて選ぶ。今の Concrete `TravelPlanFindUseCaseError` による Error 意味変換は維持する。HTTP Find Response と他 Operation の Response は別スキーマにしてよく、Create / Update / Rename へ Place 情報の取得・返却を波及させない。

#### B. Query Interface に分ける案：有効な代替・今回は保留

読み取り Port を Repository から分ける意図も合理的。議論では最初、`TravelPlanFindQuery` を1メソッド（`invoke`）の Port とする案を検討し、その後、**`TravelPlanQuery` に `find` / `list` など複数の Query Operation を持たせる**案まで進んだ。具体実装は Repository と共有できる。

```ts
// 比較用の代替案。今回の実装指示ではない。
export interface TravelPlanQuery {
  find(id: TravelPlanId): Promise<TravelPlanFindOutput>
  list(): Promise<readonly TravelPlan[]>
}

// この段階では TravelPlanFindOutput = TravelPlanWithPlaces の alias を再利用できる。
export class TravelPlanHttpApi
  implements TravelPlanRepository, TravelPlanQuery {
  // Query 側の find/list と Repository 側の commands を実装
}
```

Query 固有の別構造が必要になった場合は、たとえば `TravelPlanFindOutput` を `{ plan: TravelPlan; permissions: ... }` のような専用 Application Output に**変更する**選択がある。これは現時点の同名型エイリアスと同時に宣言するものではなく、**将来の代替**である。

- `TravelPlanFindUseCase` は `TravelPlanQuery` に依存し、`this.query.find(id)` を呼ぶ。`TravelPlanQuery` は **UseCase が要求する読み取り Interface** であって、`QueryUseCase` や UI の `QueryExecution` と同一ではない。命名の `Query` の重複は、実際に QueryUseCase を介して Query を実行する関係を表すと解釈できる。
- `TravelPlanHttpApi implements TravelPlanRepository, TravelPlanQuery` なら、Infrastructure を無理に二重化せず Read / Write **契約**だけを分離できる。`TravelPlanQuery` の複数メソッドを Find UseCase から呼べることは許容する設計。最小 Interface で呼出し可能メソッドを限定する案とは異なる。
- Query Interface の配置候補は Context 内の `usecases/queries/`。`usecases/commands/` と `inputs/` / `outputs/` / `errors/` を兄弟階層にする整理案もあるが、**今回一斉にディレクトリ移動しない**。Context / Kernel / Capability の所有境界は維持し、Query を Context の外へ出さない。
- Infrastructure が Application Output を参照するのは自然な依存方向。一方、`domain/repositories/TravelPlanRepository` が `usecases/outputs/TravelPlanFindOutput` を参照する逆依存は避ける。Query Interface に分けるなら Read の結果をその Interface に閉じ、Domain Repository へ混入させない。
- `TravelPlanQuery` の実装は HTTP を直接呼んでも Repository を組み合わせてもよい。ただし後者で今回の Plan / PlaceList 全候補取得を UI 側に再導入する必要はない。Server の Detail Response を一度に取得するという UX / API 方針は別に維持できる。
- 将来 Read Model が Domain Model と異なる検索・集計・権限・ランキング等を持つ、Query/Command の契約や実装の独立進化が明確になったときに再検討する。`TravelPlanFindOutput` が必須になるという一般規則ではない。

#### 比較表（今回の Vertical Slice に対する相対評価）

| 観点 | A. 派生 Domain + 既存 Repository（**採用**） | B. Query Interface + 専用 Application Projection（保留例） |
| --- | --- | --- |
| 現行コードとの差分 | **◎**：Find 戻り値・Domain 派生型・HTTP を中心に変更 | **○**：読み取り Interface / DI 等の契約が増える |
| Read / Write Interface の独立性 | **○**：UseCase は既存 Repository に依存 | **◎**：別 Interface として公開できる |
| Domain の明確さ | **◎**：`Visit + Place` の関連意味を名前付き派生型で表す | **○**：Domain を簡潔に保ちつつ Query 固有 Output に意味を置く |
| Operation 固有の結果表現 | **○**：Domain に意味がある範囲なら適合 | **◎**：集計・Permission・検索結果などに向く |
| HTTP / Zod / Mapper | **○**：Find 専用 Response と Mapping が必要 | **○**：同じく必要。Query Interface は通信回数を自動削減しない |
| Detail / Edit の Visit ID と Place 情報 | **◎**：同じ `visits[]` に保持 | **○**：`plan + visitPlaces` 型なら対応付けが必要（Output Shape に依存） |
| Place の独立更新・情報鮮度 | **○**：読み取り結果は Snapshot | **○**：Query Output も Snapshot。いずれも refresh が必要 |
| Kernel 間の依存 | **○**：派生型が Place Kernel の公開 `Place` を参照 | **◎**：Domain に Place を含めない構成を選べる |
| 今回の実装目的（Loading・表示フラグ整理） | **◎**：取得した Visit を UI が直接使える | **◎**：同じ UX は実現可能 |

**重要：この表は二者択一の一般則ではない。** 「Query への読み取り依存を専用 Interface にするか」と「返す値を Domain Model にするか Application Output にするか」は**独立の軸**。将来 `TravelPlanQuery.find(): Promise<TravelPlanWithPlaces>` のように **両方採用**してよい。今回は専用 Read Interface を追加するだけの必要性がまだ薄く、Domain に自然な `TravelPlanVisitWithPlace` の意味があるため A を選ぶ。


#### 2つの設計軸と「併用」の具体例

上の A / B は**代表的な組合せ**を比べたもので、厳密には次の **別々の問い**がある。

1. **依存契約の選択**：`TravelPlanFindUseCase` が `TravelPlanRepository`（Read / Write 混在）に依存するか、`TravelPlanQuery`（読み取り契約を分離）に依存するか。
2. **戻り値の構造の選択**：再利用できる Domain `TravelPlanWithPlaces` を使うか、Find 固有の集計・権限等を持つ**別構造の** Application Output を作るか。`TravelPlanFindOutput = TravelPlanWithPlaces` のような**命名用エイリアス**はどちらの依存契約でも利用でき、この二者択一とは別の小さな命名判断。

| 読み取り依存契約 ＼ Find の戻り値 | Domain `TravelPlanWithPlaces`（`TravelPlanFindOutput` alias 可） | 別構造の Application Output（将来 `TravelPlanFindOutput` を変更する場合） |
| --- | --- | --- |
| **既存 `TravelPlanRepository`** | **今回採用**：Repository / UseCase とも Domain 派生型を直接返す。UseCase 側 alias は任意の例 | Domain Repository が専用 Application Output を直接返すと逆依存になるため、そのまま採用しない。UseCase での合成や契約の Ownership を再検討する |
| **独立 `TravelPlanQuery`** | **両者を併用する例**：`query.find(id)` が同じ Domain 派生型（alias と互換）を返す | Query 固有情報が必要な場合の例：`query.find(id)` が別構造の Application Output を返す |

特に**中央の「両者を併用する例」**では、Domain 型や HTTP Response を変更せずに、**UseCase の依存 Interface だけ後から分離できる**。

```ts
// 将来の組合せ例。今回の実装では作らない。
export interface TravelPlanQuery {
  find(id: TravelPlanId): Promise<TravelPlanWithPlaces>
  list(): Promise<readonly TravelPlan[]>
}

// 「Query Interface を作る」ことと「Application Output を作る」ことは別。
// HTTP Adapter は1つのまま、複数 Interface を実装できる。
export class TravelPlanHttpApi
  implements TravelPlanRepository, TravelPlanQuery {
  async find(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
    // GET /api/travel-plans/:id -> Zod -> Domain
    throw new Error('Illustrative only')
  }
  // list / create / rename / update も、それぞれの契約に従い実装
}

class TravelPlanFindUseCase {
  constructor(private readonly query: TravelPlanQuery) {}

  async execute(id: TravelPlanId): Promise<TravelPlanWithPlaces> {
    try {
      return await this.query.find(id)
    }
    catch (error) {
      throw TravelPlanFindUseCaseError.from(error)
    }
  }
}
```

上の例は**依存関係だけを示す擬似コード**であり、実際の Adapter 全メソッド、Provider binding、エラー変換などは省略している。`TravelPlanQuery` は複数の読み取りメソッドを持てるので、当初の「`TravelPlanFindQuery.invoke` は必ず1メソッド」とする案とは別の具体案である。`TravelPlanHttpApi` は両契約を実装しても、`TravelPlanFindUseCase` の型として見えるのは `TravelPlanQuery` だけ。UI にある `planQuery` は **QueryExecution** であり、ここでいう依存 Interface と役割が異なる。

逆に、Find がログイン中 User に固有の `permissions`、集計値、Ranking 等を含むようになれば、`TravelPlanQuery.find(): Promise<TravelPlanFindOutput>` とできる。ただし **Application Output を返すためだけに必ず Query Interface を作る、Domain 派生型を返すために Query Interface が不要になる、という相関はない。** 今回は追加 Read Interface で解決する課題がまだ弱く、取得される関連 Visit / Place に Domain として自然な意味があるため、左上の構成を選択した。

#### ケース別の振る舞い・残る実装判断

| ケース | 今回の A 案での扱い |
| --- | --- |
| Plan の Visit が0件 | 成功した `TravelPlanWithPlaces.visits: []` なら本当の0件。未取得 / Find failure と混同しない |
| Detail Find 成功・PlaceList 失敗 | `visits[].place` は表示できる。候補 Select / 追加操作だけを停止・再試行する |
| Detail Find 失敗・PlaceList 成功 | 取得前・失敗の Plan を空一覧と扱わない。Plan refresh を提供する |
| 登録済み Visit の Place が見つからない | 必須の `place: Place` を生成できない。黙って Visit を filter しない。Find 全体を HTTP 500 / `TRAVEL_PLAN_VISIT_PLACE_MISSING` で失敗にする。Plan 自体の404と区別し、Repository / Find は Unavailable に意味変換する。Partial 型や silent filter は導入しない |
| Place 名・所在地が別操作で更新された | Find 結果も Query Output も Snapshot。再取得で反映する |
| Visit Add / Remove が成功した | 既存 Plan Query refresh により、関係 ID と Place 情報を一緒に再取得する |
| Edit が取得した Plan を Form に変換する | `TravelPlanWithPlaces` は `TravelPlan` と互換。Form は `placeId` を参照し、PlaceList による候補検証・入力 UX は独立して維持する |
| Create / Update / Rename / List | 既存の Visit を含む `TravelPlan` の戻り値を維持できる。Find 専用の Place 情報を強制しない |

**実装範囲**：Repository は `find(id): Promise<TravelPlanWithPlaces>`、UseCase も `TravelPlanWithPlaces` を直接公開する。Server の `GET /api/travel-plans/:id`、Server / Client Response Zod Schema、Infrastructure Mapper、`TravelPlanFindUseCase`、Detail / Edit の全呼出し元・Tests を同じ Vertical Slice で整合させている。Server 内部の `TravelPlanStore.findById` は別責務なので改名を強制しない。PageModel は全 PlaceList との Join を持たず、登録済み Visit 表示・削除は Find、Select / Add は Find と PlaceList の成功に依存する。初回・再取得・2 Command の Pending は既存の単一 Overlay と Action Guard で制御する。`TravelPlanQuery` / `TravelPlanFindOutput` の型エイリアス・別構造 / 汎用 `With<>` / 三段階 Domain / 汎用 include パラメータは**今回導入しない**。Output alias の例示は、今回の実装指示には含めない。

**文書の状態**：前回記録した「`TravelPlanFindOutput = { plan, visitPlaces }` を採用」は、この再決定で**上書き**した。`TravelPlanFindOutput = TravelPlanWithPlaces` は取り得る別の命名方法を示す**ドキュメント上の例**であり、今回は実装対象に含めない。上記 B は捨てた案ではなく、将来の Vertical Slice で採用し得る代替案として保持する。

