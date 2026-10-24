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

## TravelPlan Content と操作（現在の具体例）

`TravelPlanContent` は title / destination / startDate / endDate / description / highlights を一度だけ定義する。
`TravelPlan` はこの Content に必須の ID / status を加えた成立済みの値とし、Content / Changes を Entity directory へ入れない。
`TravelPlanNewInput` の重複型や、Create のためだけに optional な ID / status は導入しない。

`TravelPlan.create(values: TravelPlan)` は boundary 検証済みの値を構築し、highlights を copy する。
Server の UUID 発行 / I/O とは異なり、全 field の runtime validation を保証する Factory ではない。
具体的な本番用途のない汎用部分更新 operation は常設せず、必要な操作が生じた時点で契約を設計する。
一方、`TravelPlanChanges = Partial<Omit<TravelPlan, 'id'>>` は ID を除く変更候補 field と値型を表す
独立した Domain vocabulary として残す。適用 operation、変更権限、runtime validation、
省略 / undefined の適用方法を保証する型ではない。status を含むため、HTTP Content patch へ直接流用しない。

Repository の `update(id, content: TravelPlanContent)` は全 Content の置換であり、
description の省略 / undefined はいずれも置換後の説明なしを意味する。既存の説明を保持する意味にしない。
Mapper は必ず PUT の description を出力し、値なしを null へ写す。HTTP PUT の required nullable と両立する。
Application の `TravelPlanInput` は raw string title と optional な `description?: string | undefined` を持つ。
UI の `TravelPlanContentForm` は不正 / 部分入力も保持する独立した Presentation representation とする。

Create UseCase は title・行先・日付実在性 / 順序・highlights を検証する。Update UseCase は title を検証し、
他 field の内容は Repository の送信前 Schema と
Server ingress で検証する。同じ Input 型を使うことは、この runtime policy の同一化を意味しない。

## Place / Visit

`Place` は TravelPlanner の独立 Kernel であり、`id / name / locality` を持つ訪問可能な場所を表す。
read-only の `PlaceListUseCase` が登録済みの場所を取得し、`/places` が一覧を表示する。
`PlaceId` は小文字 canonical UUID v7 の branded string。形式検証は登録済みかを調べず、
正形式の未知 ID は parse 成功とする。外部 Provider ID、TravelPlanId、HTTP DTO とは区別する。
固定 Seed は Server の `seeds/PlaceSeeds.ts` が所有する。

`TravelPlanVisit` は TravelPlan Kernel が所有し、`travelPlanId / placeId` の組だけを表す。
`destination` は旅全体の行先として維持し、Content や Place 本体に visits を混ぜない。
VisitId / 日時 / 順序 / 独立した配置規則は持たず、VisitPlanning Capability は導入しない。

今回の公開依存は次に限定する。所有元の ID invariant を再利用して形式の二重定義を避けるためであり、
全 Kernel の相互依存を一般に認めるものではない。

| 依存元 | Place の公開参照先 | 種類 |
| --- | --- | --- |
| TravelPlan/domain/TravelPlanVisit | domain/ids/PlaceId の型 | type-only |
| TravelPlan/infrastructure の Visit Request / Response Schema | PlaceId.isValid | runtime |
| TravelPlan/infrastructure の Visit Mapper | PlaceId.parse | runtime |

PlaceId は `uuid` 以外の runtime dependency を持たない leaf module で、Place → TravelPlan の逆依存はない。
Place の Repository 実装 / Provider / HTTP Adapter は TravelPlan から参照しない。
PR #43 の依存表全体や Capability 条件の一般的な変更は引き続き Planned として扱う。

Server の Relation Store が存在・重複確認から一箇所の保存までを同期的に行う。
同じ Place を別 Plan に追加でき、同一組の重複は失敗とする。
Plan PUT / Rename は Relation を消さず、Visit 操作は既存 Content を変更しない。
process restart で Relation は失われる。DB / 複数 process の transaction は保証しない。

Detail / Edit Page は基本情報と同じプラン内容へ `TravelPlanVisits` Widget を組み込む。
訪問予定は別の推薦枠ではなく Plan の構成要素として表示し、Place 一覧 / Visit 一覧の Query を
Widget instance が所有して computed で名前・locality を解決する。関連データを Content 型へ混ぜる理由にはしない。

Page は Query key を明示的に与える。Detail の Visit は `travel-plan:visits:<planId>`、
候補は `travel-plan:detail:places:<planId>`、Edit は `travel-plan:edit:visits:<planId>` /
`travel-plan:edit:places:<planId>` とし、別 Page の取得・失敗・selection を共有しない。
Widget は追加 / 削除成功を emit して Visit Query を refresh し、Page が Toast に接続する。
各行の × は関係のみを削除し、Place 本体は残す。削除済みの関係への再削除は成功とし、再追加できる。
一部 Query の未取得・失敗を空一覧にせず、Visit 追加 / 削除時に Edit の Plan Query を再取得しない。
そのため未保存 Content は保持される。追加 / 削除がその場で反映されることを UI に明示し、
Content の保存契約と Form / Execution の独立性を維持する。Edit の二つの Form は入れ子にしない。
