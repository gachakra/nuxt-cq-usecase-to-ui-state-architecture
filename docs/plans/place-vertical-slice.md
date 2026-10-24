# Place Kernel → TravelPlan Visit — Vertical Slice Implementation Brief

> **Status:** Draft PR の設計レビューと、その後に**同じ PR**で進める実装のための Brief。
>
> **Source of Truth:** `AGENTS.md`、`docs/agent/`、`docs/architecture/` の確定仕様を優先する。[`kernel-capability-boundaries-and-evolution.md`](../architecture/planned/kernel-capability-boundaries-and-evolution.md) および [`usecase-contracts-and-frontend-domain-rules.md`](../architecture/planned/usecase-contracts-and-frontend-domain-rules.md) は検証対象の Proposal であり、現在の正式規則を自動的に置き換えない。
>
> **Workflow:** (1) 初回の独立設計レビュー → (2) 指摘・限定スコープの判断を本 Brief に反映 → (3) **同じブランチ・同じ Draft PR** で Vertical Slice を段階的に実装 → (4) テスト・実装レビュー → (5) Ready / merge。別の「設計専用 PR」で閉じない。
>
> **設計レビュー結果（2026-10-24）:** [Reviewer](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44#pullrequestreview-5634593703) / [Developer](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44#issuecomment-6375036535) はともに、Place 独立 Kernel、Visit の TravelPlan Kernel 所有、Capability の初回未導入を支持。以下に実装前の契約を確定し、動作・依存の検証は同じ PR のコードとテストで行う。**レビューの賛成は実装完了や新依存規則の全面採用を意味しない。**


## 追補（2026-10-25）：実装再レビュー後の合意と実装指示

> **Status: 方針合意・実装 / ローカル検証済み・再レビュー待ち。** 本文後半の Slice A/B は実装前 Brief とその時点の API 契約の履歴を含む。旧記述「Visit は Plan 外の別 Relation のみ」「Edit の Visit は即時保存」「6 Content PUT は Relation を保持」「Kernel 間参照は PlaceId のみ」を、**以下の改修方針より優先しない**。現在の PR head には実装があり、未実装の Brief のみではない。本追補の実装と検証内容は [実装記録](../implementation-notes.md#travelplan--visit-の一括保存pr-44) を参照する。Ready / merge は再レビュー後に判断する。

### Domain と Kernel の Ownership

- Context が最上位 Domain Boundary。Kernel 自体は Bounded Context ではない。**TravelPlan が複数の訪問予定を持つことは Plan の基本的 Domain Meaning** であり、Place Kernel の Domain ID を参照しても TravelPlan は Kernel のままでよい。複数 Kernel 参照を理由に Capability を新設しない。
- `TravelPlanContent` は従来の6基本項目。成立済み `TravelPlan` は `id`、`status`、`visits` を加える。`TravelPlanVisit` は当面 `travelPlanId` と `placeId` を持ち、Plan に属する一つの訪問予定。親 ID が親子双方に登場しても許容する。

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

// 既存6基本情報の raw 入力に追加
export interface TravelPlanInput {
  // title / destination / startDate / endDate / description? / highlights ...
  readonly placeIdsToVisit: readonly PlaceId[]
}
```

- `TravelPlan.create(values: TravelPlan)` は `visit.travelPlanId === plan.id` と、**現在の Visit identity に限り**同じ PlaceId が重複しないことを確認し、highlights / visits を defensive copy。今は VisitId がないため同一 Place を二度選べないが、将来訪問日時や VisitId が生まれれば複数回訪問を許す余地を残す。Universal Domain Rule と誤解しない。
- `TravelPlanTitle.parse(input.title)` は引き続き UseCase が呼ぶ Concept-owned Domain Operation。`TravelPlan.create` は型付き値の組立てであり、raw title を受け取って HTTP 入力を全部検証する Factory に変更しない。
- `app/contexts/TravelPlanner/shared/errors/DomainInvariantError.ts` を**実験的に**作り、`AppError` を継承。判定は TravelPlan、意味変換は Concrete `UseCaseError.from()`、cause / trace は保持する。親 ID 不一致という内部不整合をユーザー重複入力と機械的に同じ error category にしない。Framework の `AppError / UseCaseError / UiError` は CQ Execution が提供する一貫した Error Handling 基盤として Framework に残す。
- 同一 Context の他 Kernel の必要な Domain Concept へは依存してよい。**可能なら ID だけの参照が望ましい**が、それを全 Kernel における唯一の許可対象としない。意味上の主従と所有元、不要な逆依存、Runtime Import Cycle を検証し、他 Kernel の Infrastructure / Provider へ直接依存しない。今回の実装で実証した PlaceId type-only / parse / isValid は維持。PR #43 Proposal の一般的依存表・Capability 条件の全面採用は別。

### Create / Edit / Detail — 同一 Domain State への異なる Application Operation

- **Create:** 新規作成 UI で Place を複数選択できるようにする。まだ Plan ID がなくても `TravelPlanInput.placeIdsToVisit` を入力として持てる。各 Visit に undefined の plan ID を繰り返し持たせない。Server が ID を発行し、全 Visit に設定。基本情報と Visit は**一 Command / 一 HTTP Request / Server の一保存単位**で確定する。
- **Edit:** Visit 変更を Content Form とともに**未保存入力**に保持し、一回の「保存する」で基本情報と Visit を確定する。`placeIdsToVisit` は変更していない既存 ID も含む**置換後の全値**であり、`[]` は全 Visit を削除。旧 Edit の即時 Visit POST / DELETE を Page 内で継続しない。保存せずに離れれば双方変更しない。
- **Detail:** Visit の個別 Add / Remove Command と POST / DELETE の即時反映を維持する。独立した Application Operation が存在しても `TravelPlanVisit` が別 Aggregate / Capability になる必要はない。
- **Query / Transport:** `TravelPlan` を返す Find / List / Create / Update Output に visits を含め、Client / Server 各 Zod DTO / Mapper を改修する。`TravelPlanVisitListUseCase` を残すなら用途と Query refresh / stale snapshot を説明し、二つの Reactive State が不一致のまま表示されないようにする。Form だけが未保存入力を持ち、Execution data の二重管理はしない。
- **HTTP:** 新規作成 POST と既存 Plan 全体置換 PUT に必須 `place_ids_to_visit: string[]` を追加し、一つの body で送信する。Domain Entity を HTTP DTO として直接利用しない。既存 title-only PATCH と Detail 用の個別 Visit HTTP 契約は維持。全体 Create / PUT で重複 PlaceId は現モデルでは422、個別 Visit POST で既存関係なら409。
- **Server 保存:** DB / in-memory Store は Plan / Visit で分割していてよい。しかし**一 HTTP Request でも複数書込が自動的に原子的にはならない**。基本情報 / 日付 / 全 PlaceId の形式・存在・重複を保存前にすべて検証し、途中失敗時に両者が同時に未適用となる commit / rollback 境界を具体化する。Client の Content PUT + Visit POST / DELETE の逐次複数 Request は採用しない。prototype に不要な DB / generic Transaction Framework は導入しない。
- **競合:** Detail の即時変更と古い Edit Form の全体置換が競合し得る。必要なら Server-side version / optimistic concurrency を検討し、CommandExecution が古い completion を隠す実装にはしない。

### 実装後の受け入れ・レビュー

親 ID 一致と重複禁止の Domain テスト、Create / Edit の Place 選択と保存取消・全体置換、失敗時の Content / Visit 両方の不変、個別 Visit Add / Remove と Create / Edit の交互操作、Create / Find / List / Update の DTO / Mapper、SSR / hydration、Query refresh / navigation をテストする。Reviewer が再現した [Visit 実行中に Edit 保存で画面遷移する競合 (P2)](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44#pullrequestreview-5638712457) は新しい Edit の保存方式で解消したことを回帰検証する。[古い PR 本文 (P3)](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44#pullrequestreview-5638712457) も最終 head の実装範囲と試験結果へ更新する。

`npm test` / `npm run typecheck` / `npm run build` / `git diff --check` と可能な範囲の browser 操作を再実行し、実行した事実のみ PR に記載する。Reviewer の再レビュー後に Ready / merge を判断する。

---

### Error 抽象の具体化（2026-10-25、Architect 引き継ぎ）

- `TravelPlanInvariantError` を `kernel/TravelPlan/domain/errors/` に追加し、`TravelPlanInvariantErrorCode` と内部診断 Message の対応を一か所で固定。Entity はこの Error を発生させ、Create / Update の Concrete UseCaseError は Error module を直接参照する。汎用 `DomainInvariantError` 自体は Context shared に残す。
- `RepositoryError` を `TravelPlanner/shared/errors/` に置き、Repository に共通する original cause / traceId 保持のみ担当する。HTTP / Schema / status の解釈、個別 Error Code、`from()` は各 Concrete RepositoryError から動かさない。両基底型を Framework に移さず、CQ Execution / Error Handling の `AppError / UseCaseError / UiError` は Framework に維持する。
- この変更は Architect が Developer から引き継いで同じ PR 上で実施する。Domain Error の Code / Message 整合、具体型の `instanceof`、Repository Error の `cause` / `traceId` 保持を回帰検証する。

## 目的とユーザー体験

既存の TravelPlan と独立した **Place（訪問可能な場所）** を TravelPlanner Context の第2 Kernel として導入する。まずアプリ内に登録された Place を一覧表示し、続いて旅行プラン詳細画面で場所を「訪問予定」に追加・表示できるようにする。

想定例（表示内容は UI モックであり実装済みではない）:

```text
旅行プラン詳細: 秋の京都を歩く

訪問予定の場所
  ・清水寺（京都市東山区）
  ・伏見稲荷大社（京都市伏見区）

[場所を追加] → 登録済み Place の候補から選択 → 追加 → 一覧更新
```

- `TravelPlan.destination: string` は旅全体の行先として**維持**する。Place と同一フィールドに統合しない。
- Place は独立した ID を持ち、**複数の TravelPlan から同じ Place を参照可能**とする。
- 外部 Map / Places API、Google の保存情報、課金のあるサービス、DB、Auth は前提にしない。最初は固定 Seed と Server-side in-memory Store を使う。
- 最初の Place は read-only（作成・編集 UI は作らない）。訪問先追加は Application Command によって行う。
- Place の緯度・経度・住所・Category 等は、具体 UI の必要性が明らかなものから導入する。外部 Provider ID と内部 PlaceId を同一視しない。

## この Slice で検証する Architecture Decision

中心の不変条件:

```text
Imperative Query / Command UseCase
             ↓
Reactive Query / Command Execution
             ↓
Declarative UI
```

新しい依存候補のうち、**Kernel → Kernel（TravelPlan → Place の Public Contract への依存）を小さく実証する**。現行 Architecture Rules §3 では Kernel 間依存が原則禁止であるため、**この PR の Place/Visit 実証に限定した依存許可**として判断・記録し、実装が妥当と確認できた段階で採用範囲を確定規約・Agent Rules と同期する。**全 Kernel の相互依存や実行時循環を包括的に許可しない。** 実装中はレビュー済みの限定スコープを超える依存を増やさない。

```text
TravelPlanner Context
├─ kernel/
│  ├─ Place/
│  │  ├─ domain/          # Place, PlaceId 等。外部公開 Contract の Owner
│  │  ├─ usecases/        # PlaceListUseCase 等
│  │  ├─ providers/       # 必要な依存構成
│  │  └─ infrastructure/  # HTTP DTO / Zod / Mapper / API adapter
│  └─ TravelPlan/
│     └─ ...              # 既存の責務を保ち、基本 Visit 関係を所有
├─ capabilities/
│  └─ TravelPlanVisitPlanning/  # **必要な固有業務能力が確認された場合のみ**
└─ shared/                       # import 便宜だけで PlaceId を移さない
```

これは責務が発生した部分の候補構成であり、**Layer / Folder 一式の事前生成指示ではない**。Place の read-only 一覧に必要な構造だけで始め、後続操作に応じて拡張する。Query/Command 分離は UseCase / Execution の semantics であり、`usecases/queries/`・`commands/` を必須にしない。

### 検証したい依存と Ownership

1. **Place Kernel → Place 自身**: `Place` / `PlaceId` / Place を読む Query を独立させ、TravelPlan 不在でも意味が成立することを確認する。
2. **TravelPlan Kernel → Place Kernel（今回の限定実証）**: まず `TravelPlanVisit` は TravelPlan の基本関係として所有する。Place の公開 ID module `app/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId.ts` に限り、`TravelPlan/domain` は **`import type { PlaceId }`**、`TravelPlan/infrastructure` の Visit transport schema / mapper は必要に応じ **runtime `PlaceId.isValid()` / `PlaceId.parse()`** を import してよい。後者は型依存ではなく値依存であり、独立した leaf module を参照することと ESM 実行時循環を区別して検査する。Place の Provider / Repository 実装 / HTTP Adapter へ他 Kernel から直接依存しない。Place 側に TravelPlan への逆依存を作らない。依存隠しの `shared/ids` や型の複製、未検証の `as PlaceId` は採らない。
3. **Capability → 複数 Kernel（今回の初期実装では未導入）**: 現時点の Visit は Plan が Place を含む関係にすぎず、独立した配置業務や日時・順序の Policy を持たない。`TravelPlanVisitPlanning` を名前や依存数だけで作らない。将来その能力に固有の規則・Input / Output・変更理由が実際に生じたときに再検討する。
4. **Kernel → Capability** は維持して禁止する。相互 Domain 参照と UI 上の双方向の導線を混同せず、Runtime Import Cycle は避ける。
5. **Public Contract** は Place 所有の Domain Concept / Operation を指す。巨大 Barrel や `contracts/` を形式的に作らない。Provider / HTTP Adapter 等の内部実装へ他 Kernel を直結させない。

### Domain 形の参考例（確定型ではない）

```ts
// kernel/Place/domain/ids/PlaceId.ts
declare const placeIdBrand: unique symbol
export type PlaceId = string & { readonly [placeIdBrand]: 'PlaceId' }
// 実装では PlaceId.isValid / parse を加える。固定 Seed の登録有無は検査しない。

// kernel/Place/domain/entities/Place.ts
export interface Place {
  readonly id: PlaceId
  readonly name: string
  readonly locality: string
}
```

TravelPlan の基本関係として所有する場合の例:

```ts
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'

export interface TravelPlanVisit {
  readonly travelPlanId: TravelPlanId
  readonly placeId: PlaceId
}
```

今回の `TravelPlanVisit` は **TravelPlan Kernel が所有**する。(travelPlanId, placeId) に固有の VisitId は設けない。日付・順序・配置制約など、独立した VisitPlanning 目的が生じた場合に所属を再評価する。canonical な Place 自身に Visit 状態を内包させない。上記 ID の例は概念上の形なので、既存 Domain の branding・runtime parse・型検証に合わせて実装する。

## 実装順（全ステップを同じ PR で進める）

### Slice A — Place を単独で読める

- `PlaceId` と最低限の `Place`。**PlaceId は既存 TravelPlanId と同じ、小文字 canonical UUID v7 の形式**を採る。`isValid` / `parse` は文字列の形式だけを検査し、trim / 大文字化などの暗黙補正はしない。**形式が正しいが未登録の ID は parse 成功**とし、存在確認は Server Store / API の責務に分ける。外部 Map Provider 固有型は入れない。
- Prototype Server に固定 Seed と Store を追加。`GET /api/places` が正しい一覧を返す。必要になれば `GET /api/places/:id` を追加するが、先行必須ではない。
- HTTP Transport の Zod Request / Response、Mapper、Repository / I/O adapter を **Context Infrastructure** に配置する。Server 側 ingress / egress も独立検証。Client Domain を HTTP DTO として使わない。
- `PlaceListUseCase`、必要な Concrete UseCaseError、および `createQueryExecution` を用意する。UseCase 内で `useFetch` / `useAsyncData` / `ref` 等を使用しない。Provider が必要なら Nuxt app / request scope で構成し、`execute()` 内では DI を呼ばない。
- `app/ui/pages/places/index.vue` に Place の一覧・loading / error / retry / empty を表示する。既存 UI Components を利用し、サンプルだけの Framework を新設しない。

CQ の接続形の参考例（実装済み API を使用）:

```ts
const placeListUseCase = usePlaceListUseCase()
const placeListQuery = createQueryExecution(
  'place:list',
  placeListUseCase,
  () => undefined,
  { initial: 'server' },
)

const { data: places, isPending, isError } = placeListQuery
```

`isPending` は取り出した Ref を template で自動アンラップする。通常オブジェクトの `placeListQuery.isPending` は template でも `.value` が必要。状態の別 `ref` への mirror はしない。UiError 表示が必要な場合は既存 `watchQueryExecution` / `UiError` 変換の意味を保つ。

### Slice B — TravelPlan への訪問先紐付け

- 最初の訪問予定は「どの Plan がどの Place を含むか」という小さな関係から開始。Plan の既存6 Content fields、`PUT` 全置換、Title-only `PATCH` の Contract を壊さない。**訪問先関係を独立した Server 保存契約**として設計する。
- `TravelPlanVisit` は **TravelPlan Kernel の基本関係**として所有し、Domain 側では Place の `PlaceId` を type-only import する。Visit の Schema / Mapper は Place 公開 ID module を runtime import して parse する。これが**今回限定の Kernel → Kernel 依存の実証点**。正式採用時には確定 Rules の記述も同期する。
- `TravelPlanVisitAddUseCase`（Command）と `TravelPlanVisitListUseCase`（Query）は当面 TravelPlan Kernel が所有する。専用 VisitId は作らず、**関係の identity は `(travelPlanId, placeId)` の組**とする。
- 初回 API は `GET /api/travel-plans/:id/visits` と `POST /api/travel-plans/:id/visits`。POST は `{ place_id: string }` を受け、**新規 201、同一組の再追加 409**。GET は存在する Plan で Visit がなければ **200 `[]`**。正形式だが未知の Plan / Place は **404**、URL ID の形式・raw path 不正は **400**、body schema 不正は **422**。同一 Place を別 Plan に追加するのは成功とする。初回 Response は `place_id` を表す小さな transport DTO とし、Client は検証済みの Plan ID と PlaceId.parse 済み値から Domain relation へ戻す。Status はテストで確認し、成功・失敗の Command semantics に反映する。
- Server で Plan / Place の存在を確認したあと、**Visit 専用の Relation Store 一箇所**を更新する。Place や TravelPlan へ Visit 配列・back-reference を二重保存しない。現行の in-memory 実装では存在・重複判定・保存を `await` を挟まない同期単位で完結させ、同一組の同時追加で関係が増殖しないことを検証する。DB transaction framework や Client CommandExecution に整合性を負わせない。
- `/visits` 用に **raw pathname 全体を検証する endpoint 固有処理**を設ける。既存 `getTravelPlanRouteId()` は `/api/travel-plans/:id` の完全一致を前提としているので、そのまま流用しない。`%3F` / `%253F` / `%2F` 等で別 Plan や別 endpoint に alias されない実 HTTP テストを追加する。既存 GET / PUT / PATCH guard は維持する。
- 同一 Plan の同一 Place を二重登録しない。初回は訪問日・順序・VisitId・複数回訪問を持たせない。それらの要件が生じたら Relation identity と VisitPlanning Capability の必要性を改めて検討する。
- TravelPlan 詳細画面へ候補選択 → 追加 Command → 訪問先一覧表示を接続する。**Plan / Place 一覧 / Visit 一覧**の独立した QueryExecution を Page で composition し、computed で PlaceId から名前・locality を解決する。Visit Query key は `travel-plan:visits:${planId}` 等の **Plan 単位**とし、別 Page と Place List Query の lifecycle を意図せず共有しない。Command 成功の imperative reaction で Visit Query を `refresh()` する。Query のいずれかが失敗した状態を空一覧として偽装しない。Output を別 Ref へコピーしない。
- UI 確認後の補足: 訪問予定は推薦候補の別カードではなく、詳細・編集の両方でプラン内容として表示・追加する。共通 Widget を組み込み、Page ごとに Query key / selection / Command を独立させる。Visit 追加時に Edit の未保存 Content を再初期化しない。追加がその場で反映されることを画面に示す。
- 追加実装の依頼（2026-10-24）: 各行の × で Visit 関係だけを削除する。`DELETE /api/travel-plans/:id/visits/:placeId` は204（削除済みも成功）、未知 Plan / Place は404、不正な両 URL ID / raw path は400。専用 Command 成功後はその Widget の Visit Query だけを refresh し、Edit の未保存 Content を保持する。Place 本体・他 Plan の関係・既存 Content は変更しない。

### Slice C — Capability の成立条件を実例で判断

- 日付・訪問順・重複方針・旅行日程との整合など、**VisitPlanning 固有の業務ルールが実際に必要になった場合**に `capabilities/TravelPlanVisitPlanning/` を導入する。
- 関係追加だけなら、単に二つの Kernel を参照した事実を理由に Capability を作らない。**Capability 未導入も正当な検証結果**。
- 独立した横断的業務能力が必要だと認めた場合のみ、具体的な UseCase / Domain Contract / Error の Ownership をそこで確立し、`Capability → Kernel` の依存をテストする。
- `Capability → Capability`、単一 Kernel 依存の Capability、Kernel 全面再編まで今回強制しない。

## 品質・受け入れ条件

- **PlaceId の形式検証**（canonical UUID v7、v4 / 不正文字列・大小文字・余白・余分な正規化なし）を Domain test で確認。**形式が正しい未知 ID の存在確認は Server API / Store の別テスト**で 404 を確認する。外部 Provider ID を PlaceId と混同しない。Seed は固定値、再起動後も参照 ID が安定し、返却値を変更しても Store が壊れない。
- API の Schema 成功/失敗、Client Mapper の DTO ↔ Domain 境界、Error `cause` / `traceId`、404 / 422 / 409 等の採用 status を検証。Transport は Promise-based I/O、Nuxt AsyncData は QueryExecution のみ。
- Place List を SSR / hydration / 再取得で確認。複数 Page と Query key を共有する場合は lifecycle 共有の意図を説明する。
- Visit POST 201 / 重複 409 / 未知 Plan または Place 404 / 不正 URL ID と raw path 400 / 不正 body 422 / 空一覧 GET 200 `[]` を確認。同一組の同時 POST で保存は一件、異なる Plan へ同じ Place を登録可能、各 failure で保存状態不変を確認。訪問先追加後の Plan PUT / title-only PATCH は Relation を消去せず、Visit 操作は既存6 Content fields を変更しない。TravelPlan の Create / List / Detail / Edit / Rename 回帰を確認する。
- CommandExecution は invocation ごとの完了を通知し、Query との refresh を imperatively 行う。loading / data / error は Execution State から宣言的に表示する。
- `npm test`、`npm run typecheck`、`npm run build`、`git diff --check` と関連テストを実行し、**実行した結果だけ** PR に記録する。可能ならブラウザで UI / SSR / navigation の確認を行う。
- 最終レビューで Dependency Graph・Public Contract・Ownership・Runtime Cycle・未採用 Proposal との整合を列挙する。妥当性が示された部分だけ確定 Architecture Specification / Agent Rules に反映し、未確認部分は Planned に残す。

## 明示的な非対象

- 新しい地図 SDK / 有料 Map API / 外部検索、Place 写真・レビュー、Google 保存情報の読み込み。
- TravelPlan の既存 Content / PUT / PATCH 契約の一括置換、DB / 認証 / ユーザー別所有。
- Kernel / Capability の新しい依存表の**無条件の全面採用**、共通 Framework / Generic Repository の先回り実装。
- 複数 Context、Capability → Capability、Application Event / EventBus の先行実装。イベントは実際に連携元と反応先が必要になった時点で設計する。

## 設計レビューでの判断と、実装で検証すること

初回の独立レビューは Slice A → B の順序と Meaning-based Ownership を支持したため、**実装開始前の契約**を上記に反映した。

- **Place**: 独立 Kernel。ID の形式と存在確認を分離し、read-only Query から始める。
- **Visit**: 現時点では TravelPlan Kernel が基本関係を所有し、identity は `(travelPlanId, placeId)`。重複 409 と Server での単一保存を採用する。
- **Kernel → Kernel**: Place 所有の `PlaceId` 型と `parse/isValid` のみを公開参照対象として**今回の実証に限定して許可**する。type-only と runtime value import を区別し、依存方向・file-level ESM 初期化循環・Error traceability をコードレビューで検査する。**一般規則はまだ採用しない**。この実装を最終的に採用する段階で、限定的な適用範囲と理由を確定仕様・Agent Rules に明記し、本文との矛盾を解消する。
- **Capability**: 当面作らない。VisitPlanning に独立した業務目的・変更理由が発生した場合のみ再判断する。
- **実装中の検証**: Place / Visit の Source of Truth、Server raw pathname の全体検証、同期 Relation Store の重複防止、SSR / hydration、Query / Command Execution、既存 TravelPlan の保存規則の維持。テストで発見した問題に応じてこの Brief を更新する。

**別の設計 PR は作らない。次のコミットから同じ Draft PR に Slice A の実装とテストを追加し、続いて Slice B を実装する。**
