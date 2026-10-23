# Place Kernel → TravelPlan Visit — Vertical Slice Implementation Brief

> **Status:** Draft PR の設計レビューと、その後に**同じ PR**で進める実装のための Brief。
>
> **Source of Truth:** `AGENTS.md`、`docs/agent/`、`docs/architecture/` の確定仕様を優先する。[`kernel-capability-boundaries-and-evolution.md`](../architecture/planned/kernel-capability-boundaries-and-evolution.md) および [`usecase-contracts-and-frontend-domain-rules.md`](../architecture/planned/usecase-contracts-and-frontend-domain-rules.md) は検証対象の Proposal であり、現在の正式規則を自動的に置き換えない。
>
> **Workflow:** (1) この文書と PR 本文をレビュー → (2) 意味的 Ownership / 依存条件について合意 → (3) **同じブランチ・同じ Draft PR** で Vertical Slice を段階的に実装 → (4) テスト・実装レビュー → (5) Ready / merge。別の「設計専用 PR」で閉じない。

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

新しい依存候補のうち、**Kernel → Kernel（TravelPlan → Place の Public Contract への依存）を小さく実証する**。これは Proposed Rule の技術・意味上の適否を検証する実装であり、現行の全 Kernel に無制限の相互依存を認めるルール改定ではない。最終判断をレビューに残し、正式採用が必要な変更は実装と整合した確定仕様・Agent Rules への明示的変更として扱う。

```text
TravelPlanner Context
├─ kernel/
│  ├─ Place/
│  │  ├─ domain/          # Place, PlaceId 等。外部公開 Contract の Owner
│  │  ├─ usecases/        # PlaceListUseCase 等
│  │  ├─ providers/       # 必要な依存構成
│  │  └─ infrastructure/  # HTTP DTO / Zod / Mapper / API adapter
│  └─ TravelPlan/
│     └─ ...              # 既存の責務を保ち、関係の Owner を検証
├─ capabilities/
│  └─ TravelPlanVisitPlanning/  # **必要な固有業務能力が確認された場合のみ**
└─ shared/                       # import 便宜だけで PlaceId を移さない
```

これは責務が発生した部分の候補構成であり、**Layer / Folder 一式の事前生成指示ではない**。Place の read-only 一覧に必要な構造だけで始め、後続操作に応じて拡張する。Query/Command 分離は UseCase / Execution の semantics であり、`usecases/queries/`・`commands/` を必須にしない。

### 検証したい依存と Ownership

1. **Place Kernel → Place 自身**: `Place` / `PlaceId` / Place を読む Query を独立させ、TravelPlan 不在でも意味が成立することを確認する。
2. **TravelPlan Kernel → Place Kernel（候補）**: 訪問予定の意味が TravelPlan に属すると判断できる場合は、TravelPlan 側の契約で `PlaceId` を **Place が所有する定義から `import type`** する。コピーした `DestinationPlaceId` や、単なる依存隠し用の `shared/ids` を作らない。
3. **Capability → 複数 Kernel（必要なら）**: 「訪問先を旅程に配置する」という、VisitPlanning 独自の規則・Input / Output・変更理由が生じるなら Capability を設ける。二つの Repository を参照するだけ、Page が二つの Query を表示するだけでは設けない。
4. **Kernel → Capability** は維持して禁止する。相互 Domain 参照と UI 上の双方向の導線を混同せず、Runtime Import Cycle は避ける。
5. **Public Contract** は Place 所有の Domain Concept / Operation を指す。巨大 Barrel や `contracts/` を形式的に作らない。Provider / HTTP Adapter 等の内部実装へ他 Kernel を直結させない。

### Domain 形の参考例（確定型ではない）

```ts
// kernel/Place/domain/ids/PlaceId.ts
export type PlaceId = string & { readonly __placeId: unique symbol }
// 実装では TravelPlanId と同様、形式検証と canonical representation を定義する。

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

上記 `TravelPlanVisit` の配置は**検証対象**である。日付・順序・配置制約を持つ独立の VisitPlanning Concept と判断されるなら Capability 側で所有する。複数 Plan で共有する canonical Place に Visit の状態を混入させない。識別子の例は概念上の形であり、既存 Domain の `unique symbol` branding 実装・型検証に合わせて具体化する。

## 実装順（全ステップを同じ PR で進める）

### Slice A — Place を単独で読める

- `PlaceId` と最低限の `Place`。Domain の invariant / 読み取り契約を定義し、外部 Map Provider 固有型は入れない。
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
- `TravelPlanVisit` の Owner を先にレビュー判断し、意味が自然なら TravelPlan Kernel から Place の `PlaceId` を `import type` する。これが**新しい Kernel → Kernel 依存の実証点**となる。
- `TravelPlanVisitAddUseCase`（Command）と `TravelPlanVisitListUseCase`（Query）を、意味に即した Module が所有する。名称は例であり確定ではない。
- `POST /api/travel-plans/:id/visits` / `GET /api/travel-plans/:id/visits` 等の endpoint は候補。既存 raw-path / canonical UUID v7 / HTTP error tracing を踏襲し、API path と永続化 contract はテストで確定する。
- Server で Plan と Place の存在をチェックする。未知 ID、重複追加、request schema 不正の意味と status を決定し、**検証・複数 Store 更新の整合性**は Server 側が責任を持つ。Client の CommandExecution に concurrency 保証を負わせない。
- 同じ Place は別 Plan でも登録可能にする。初回は訪問先の日付・順序を持たせず、重複を許す必要性も実要件で確認する。
- TravelPlan 詳細画面へ候補選択 → 追加 Command → 訪問先一覧表示を接続する。Command の成功 reaction は関連 Query の `refresh()` を行う。Output を UI 表示用別 Ref にコピーしない。

### Slice C — Capability の成立条件を実例で判断

- 日付・訪問順・重複方針・旅行日程との整合など、**VisitPlanning 固有の業務ルールが実際に必要になった場合**に `capabilities/TravelPlanVisitPlanning/` を導入する。
- 関係追加だけなら、単に二つの Kernel を参照した事実を理由に Capability を作らない。**Capability 未導入も正当な検証結果**。
- 独立した横断的業務能力が必要だと認めた場合のみ、具体的な UseCase / Domain Contract / Error の Ownership をそこで確立し、`Capability → Kernel` の依存をテストする。
- `Capability → Capability`、単一 Kernel 依存の Capability、Kernel 全面再編まで今回強制しない。

## 品質・受け入れ条件

- Place の Domain ID validation（有効/無効、大小文字、未知 ID、Provider ID との混同）をテスト。Seed は固定値、リロード後も参照 ID が安定し、返却値を変更しても Store が壊れない。
- API の Schema 成功/失敗、Client Mapper の DTO ↔ Domain 境界、Error `cause` / `traceId`、404 / 422 / 409 等の採用 status を検証。Transport は Promise-based I/O、Nuxt AsyncData は QueryExecution のみ。
- Place List を SSR / hydration / 再取得で確認。複数 Page と Query key を共有する場合は lifecycle 共有の意図を説明する。
- Visit の成功・重複・未知 Plan / Place・不正 ID・部分更新の不成立・既存 TravelPlan の Create / List / Detail / Edit / Rename の回帰を確認する。
- CommandExecution は invocation ごとの完了を通知し、Query との refresh を imperatively 行う。loading / data / error は Execution State から宣言的に表示する。
- `npm test`、`npm run typecheck`、`npm run build`、`git diff --check` と関連テストを実行し、**実行した結果だけ** PR に記録する。可能ならブラウザで UI / SSR / navigation の確認を行う。
- 最終レビューで Dependency Graph・Public Contract・Ownership・Runtime Cycle・未採用 Proposal との整合を列挙する。妥当性が示された部分だけ確定 Architecture Specification / Agent Rules に反映し、未確認部分は Planned に残す。

## 明示的な非対象

- 新しい地図 SDK / 有料 Map API / 外部検索、Place 写真・レビュー、Google 保存情報の読み込み。
- TravelPlan の既存 Content / PUT / PATCH 契約の一括置換、DB / 認証 / ユーザー別所有。
- Kernel / Capability の新しい依存表の**無条件の全面採用**、共通 Framework / Generic Repository の先回り実装。
- 複数 Context、Capability → Capability、Application Event / EventBus の先行実装。イベントは実際に連携元と反応先が必要になった時点で設計する。

## 設計レビューで合意したいこと（実装開始前）

1. `Place` は独立した Concept として自然か。最小属性、ID、固定 Seed / read-only Slice の範囲は適切か。
2. `TravelPlanVisit` の意味は TravelPlan Kernel の基本関係か、VisitPlanning Capability 独自の Concept か。実装上の責務・公開型・Error はどこに属するか。
3. `TravelPlan → PlaceId` 型参照を小さな Kernel → Kernel 実証として扱えるか。型依存と Runtime Cycle をどう確認するか。正式規則への昇格は別決定としてよいか。
4. Command / HTTP 契約と Server-side 整合性（存在確認、重複、atomicity、変更途中の失敗）に無理がないか。
5. 最初に Kernel + Query + Page を実装し、関係追加後に Capability の必要性を判断する順序でよいか。過剰 Scaffold を作っていないか。

**レビュー完了を待って別 PR を作るのではなく、この Draft PR にコミットを継続する。** 実装で新しい事実が見つかった場合は本 Brief と判断記録を更新し、合意を反映する。
