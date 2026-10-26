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

> **2026-10-25 の設計合意を実装:** Domain、HTTP、Server 保存、UI を同じ Plan / Visit 状態へ統合する。再レビューと Ready / merge は別の判断とする。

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
- **Read:** `TravelPlan` を返す Find / List / Create / Update は `visits` を含む一貫した Domain Output へ更新する。必要なら独立 Visit Query を残せるが、表示に使用する Source of Truth と refresh を定義し、古い snapshot と矛盾させない。

全体 Create / PUT は HTTP boundary に `place_ids_to_visit` 等の Zod DTO を持ち、Domain Entity / Visit を生 DTO として流用しない。title-only PATCH は維持する。各 Place の形式・存在・重複・基本情報の検証を Server が実施し、**一 Request でも二 Store の書込なら自動的に atomic とはならない**ため、commit / rollback 等の具体的な一括保証を実装・テストする。DB 上の保存形式は分離してよい。古い Edit Input と個別 Visit Command の競合は Server-side version 等で検討し、CommandExecution に completion suppression を追加しない。

## Place / Visit

Place は TravelPlanner の独立 Kernel。`PlaceId` は小文字 canonical UUID v7 の branded string とし、`parse` / `isValid` は形式のみ検査、登録有無は Server の責務。`Place` は `id / name / locality` を持ち、`PlaceListUseCase` と `/places` を提供する。

`TravelPlanVisit` は TravelPlan Kernel が所有する「一つの訪問予定」。Domain 側の `PlaceId` は type-only import、Transport Schema / Mapper で `PlaceId.parse / isValid` を runtime import できる。**Kernel は Bounded Context ではなく、他 Kernel の Domain Concept を基本モデルへ含めることは自然**。可能なら ID 参照を優先するが、将来の参照を ID 型に固定した一般禁止ではない。Place の Provider / HTTP Adapter へ直接依存せず、不要な逆方向 import と循環を回避し、新たな Kernel 間依存はレビューする。PR #43 の依存表全体・Capability 条件の緩和は Planned のまま。

現在の prototype は Content と Visit を `TravelPlanStore` の一つのレコードに保存する。`TravelPlanVisitStore` は同じレコードを射影取得・個別操作する facade で、独立した mutable Relation Map は持たない。HTTP response は `visits: { place_id }[]` とし、Mapper が外側の Plan ID を各 Domain Visit へ補う。

Detail は個別 Command 成功後に Plan Query を再取得し、表示を `TravelPlan.visits` に統一する。`VisitListUseCase` / GET visits は関係のみの射影として維持するが、現在の Page では第二の表示元として併用しない。Create / Edit は未保存 Form の全 Place ID を一括保存する。古い Edit Form の全体 PUT は他画面の Visit 変更も上書きし得る。version / precondition は未導入で、現在は後勝ちの全体置換となる。

`app/contexts/TravelPlanner/shared/errors/DomainInvariantError.ts` を Context 内の Domain invariant 違反 Error として**今回実験的に導入**する。`AppError` を継承するが、Domain Rule の判定は TravelPlan が所有し、Concrete `UseCaseError.from()` が必要に応じ Application Meaning に変換し元の `cause` を保持する。Framework の `AppError / UseCaseError / UiError` は CQ Execution と一貫した Error Handling を提供する Library 側の契約として維持し、Context 固有の Domain invariant を Framework に持ち込まない。

訪問予定は Detail では即時反映、Edit / Create では Form の未保存入力として扱う。Capability は独立した VisitPlanning 目的が必要になったときだけ検討する。

### TravelPlan Find：Domain と Query Output の分離（2026-10-27 採用・未実装）

**採用方針**：`TravelPlan` Domain は成立済み Plan の Content / Status / Visit 関係を持ち、`TravelPlanVisit` は `travelPlanId` / `placeId` を維持する。一方、詳細表示で必要な登録済み Place の名称・所在地は、完全な `Place` Entity を `TravelPlan` の必須プロパティに追加せず、**既存 `TravelPlanFindUseCase` の Application Output `TravelPlanFindOutput` に含める**。HTTP 詳細 Response も関連情報を同梱してよいが、HTTP DTO、Application Output、Domain は別契約とする。

```ts
// 説明用の候補。実装前にプロパティと欠落時の契約を確定する。
export interface TravelPlanFindOutput {
  readonly plan: TravelPlan
  readonly visitPlaces: readonly Place[]
}
```

`TravelPlanFindUseCase` の Domain-first 命名を維持し、`TravelPlanFindOutput` の **Output** suffix は既存の Application Input と対応させる。専用の Detail UseCase を命名のためだけに増やさない。

```text
TravelPlan Kernel                     Place Kernel
  TravelPlan                             Place
    └─ visits[]                            ├─ id
       ├─ travelPlanId                     ├─ name
       └─ placeId ─────────────────────────┘ locality

TravelPlanFindOutput
  ├─ plan: TravelPlan
  └─ visitPlaces: Place[]  （登録済み Visit の場所情報）
```

**判断理由**：Place は Plan を保持せず逆参照はないため、循環参照回避が主目的ではない。Place は複数 Plan から参照され、独立して名前・所在地を更新できる。Visit の Domain 上の関係は PlaceId で表せるので、参照先の表示情報を取得できることを `TravelPlan` 自体の成立条件にしない。Domain は Place Kernel の Entity の内部フィールドまで必須とせず、Query がその用途に必要な関連情報を合成できるようにする。これは Kernel が他 Kernel の公開 Concept を参照することを一律禁止する規則ではない。

#### 選択肢の比較（今回の要件に対する相対評価）

| 観点 | Domain に完全な Place を含める | Domain と Query Output を分ける（採用） |
| --- | --- | --- |
| 実装の単純さ | ◎：`plan.visits[].place.name` を直接参照できる | ○：Output / Mapper などの追加があり得る |
| Domain の独立性 | △：Plan の構造が Place の詳細に依存 | ◎：Visit の関係は `placeId` で成立 |
| Place の独立更新 | △：各 Plan 内の Place 情報が古い snapshot になり得る | ◎：Find 用の関連情報として取得できる |
| Kernel 間の結合 | △：Plan Domain に Place Entity の構造を必須化 | ◎：Plan Domain は ID 参照を維持 |
| Detail UI の使いやすさ | ◎：表示に直接使える | ◎：Find Output から同じ情報を使える |

Output を分ける案にも Application 契約、取得の組み合わせ、Mapper の調整が増える代償がある。**Query の意味が Domain と一致するだけなら Domain を直接返してよく、すべての Query で別 Output を作る一般規則にはしない**。

#### 具体例と変更理由

| ケース | 採用する分離案 | Domain に完全 Place を必須で含める場合の懸念 |
| --- | --- | --- |
| Plan を取得でき、Visit は0件 | `plan.visits: []` だけで「訪問予定なし」が確定 | 0件判定には Place の表示情報が不要 |
| Plan / Visit 関係は存在するが参照先 Place の補完が失敗 | Visit の関係と場所情報の欠落を別の問題として扱える。ただし Find 全体を失敗とするか部分 Output を許すかは未決 | 完全な `TravelPlan` 自体を構築できない可能性 |
| Detail Find 成功、PlaceList 失敗 | 登録済み Visit の場所情報を表示し、追加用 Select だけを無効化・再試行できる | 選択肢の成否まで Detail の表示条件にしない |
| Plan Find 失敗、PlaceList 成功 | 候補一覧が取れても登録済み Visit の件数は不明。0件と表示しない | PlaceList から Plan の Visit 関係は復元できない |
| Plan の Rename | Domain `TravelPlan` は Place 名・所在地の取得なしでも成立 | 単純な Rename の戻り値にも完全な Place が要求される |
| Place の名称・所在地の変更 | Domain の ID 関係を維持し、Find の関連情報を必要に応じて更新 | 複数 Plan に埋め込まれた Place snapshot の鮮度がずれる |
| 参照先 Place の削除・欠落 | 関係と表示情報の欠落を区別できる。具体 Error / Partial contract は後続で決める | 不完全な Domain Object を拒否するか optional Place が必要 |

#### 追加用 Select は A：Detail + PlaceList（採用）

1. `TravelPlanFindUseCase` / Detail Query は **Plan と登録済み Visit に対応する Place 情報**を取得する。HTTP 詳細 Response にその情報を同梱する。
2. `PlaceListUseCase` / PlaceList Query は **未登録を含む全追加候補**を Server の `GET /api/places` から独立して取得する。選択肢は今後も Server 側で管理する前提。候補を Detail に含まれる登録済み Place だけから作らない。
3. 登録済み Visit の表示は PlaceList の成否に依存させない。追加可能性は両 Query と Operation の状態から判断する。Plan Query に失敗して PlaceList だけ成功しても Visit が0件とは判断しない。
4. UI の Loading は既存の単一 Detail Container Overlay へ複数 Execution の Pending を合成できるが、Query を独立して構築・実行することは維持する。

汎用 `expand` / `include` パラメータや、すべての Query の Output を包む抽象を先行導入しない。登録済み Place の欠落・情報鮮度・Response Shape の詳細は後続の Vertical Slice で確定する。

**現行実装と移行条件**：現在の `TravelPlanFindUseCase` は `TravelPlan` を返し、Detail / Edit の双方が利用する。現行 HTTP Response は `visits: { place_id }[]`、Detail UI は Plan / PlaceList を PageModel 側で結合している。Output への移行時には両画面、Repository / Mapper / Server schema、Kernel / Capability の依存境界を確認する。複数 Kernel の連携が必要でも **Kernel → Capability** の逆依存は作らない。この節は実装済み API Contract を変更したと宣言するものではない。


