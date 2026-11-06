# Budgeting Capability — Coordinator 実装指示書

> **Status: Implementation handoff / 2026-10-31**。対象は [PR #66](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/66) の既存 Draft Branch。これは現時点の合意を実装へ渡す作業指示であり、実装検証で見つかった問題は Architect に返し、[設計理由・代替案](../architecture/planned/capability-query-projections.md) と現行 Formal Specification を同期して更新する。
>
> **目的は実際に動く小さな Vertical Slice を通した Capability + Kernel + Application Query Port の検証。** 新しい汎用 Framework や高機能な家計簿を作ることではない。
>
> **運用**: 実装着手前に最新 `AGENTS.md` と `docs/agent/codex-orchestration.md` を直接確認する。2026-10-31 にマージされた [#78](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/78) の Rich Root / Selective Routing / Analyst 運用を反映する。**Coordinator はユーザーの明示指示なく Analyst を spawn しない**。PR 単位の commit / push 許可を勝手に推定しない。Architect がこの指示書を記録した行為は、Developer へ今後の code publication を許可したものではない。

## 1. 最初にやること（Coordinator）

1. PR #66 の base / head / diff と最新 `main` を取得し、#78 を含む最新の Formal Owner と実コードを確認する。既存 PR の Draft、差分と履歴を保存して実装へ進める。新しい PR を重複して作らない。
2. 必要な範囲の `docs/architecture/01-structure-and-ownership.md`、`02-contexts-and-domain.md`、`03-cq-usecases-and-execution.md`、`04-presentation-and-ui.md`、`05-transport-and-api-boundary.md`、`06-errors-and-traceability.md`、`docs/agent/architecture-rules.md`、`presentation-rules.md`、`coding-rules.md`、`documentation-rules.md` を関連箇所から読み、Contract と現行コードを照合する。Planned / Report 全量探索は不要。この handoff と設計判断記録はユーザーが明示的に今回の対象に指定した Planned 情報である。
3. **Developer** に Domain / API / UseCase / Execution / UI の実装を委譲する。必要な UI の設計・表示検証だけ **Designer** と調整する。**Reviewer** は独立の設計・実装検証を担当し、開発者の説明をそのまま承認しない。
4. 初期実装・テスト後に未公開差分と検証結果をユーザーに提示する。コードの GitHub 反映は PR #66 に対するユーザーの明示許可と現行運用契約に従う。許可後の Commit / Push、Ready / Reviewer の最終報告・検証・マージ判断も正式運用規則に従う。重要な設計変更を独断で確定しない。

## 2. 今回の合意済み機能

- `TravelPlanner` Context の `Budgeting` Capability。旅行の見積管理と任意の予算上限を提供する。
- `CostEstimate` は実支出ではなく **見積費用**。飛行機代など Plan 全体の見積と、特定 Visit に関係する見積の両方を許可する。CostEstimate は**必ず一つの TravelPlan に所属**し、Visit 関連は任意。
- `BudgetSetting` は Plan に対する任意の上限（未設定可）。上限がなくても CostEstimate を登録・一覧・合計できる。
- JPY 固定。今は円の整数で計算し、Currency を概念として保持して将来の拡張可能性を損なわない。多通貨換算、為替レート、実支出 `Expense` は範囲外。
- 見積合計は CostEstimate から導出。**合計値を別の永続化値に二重保存しない**。上限設定時だけ `remaining = limit - estimatedTotal`、`isOverBudget` を求める。上限未設定ならこれらは未定義とし、0円と混同しない。上限超過は登録拒否ではなく通知・表示。
- CostEstimate の作成・編集・削除、Budget 上限の設定・解除、Plan/Visit/Place/見積/上限の BudgetOverview 取得、画面からの実使用まで完結する。
- Visit が削除されても関連 CostEstimate は**残り**、合計にも含める。既に削除された Visit と、後から同じ Place に登録された別 Visit を同一視して関連付け直さない。
- 既存の `TravelPlan` や `Place` の名称は変更しない。新規概念は `Budgeting` / `BudgetSetting` / `BudgetQuery` / `BudgetOverview` / `CostEstimate` / `Expense` とし、`Travel` 接頭辞を機械的に重複させない。

## 3. 所有境界（Target）

```mermaid
flowchart TB
  subgraph Context["TravelPlanner Context"]
    subgraph Kernels["kernel"]
      Plan["TravelPlan / TravelPlanVisit (VisitId)"]
      Place["Place"]
      Estimate["CostEstimate"]
    end
    subgraph Capability["capabilities / Budgeting"]
      Setting["BudgetSetting"]
      Overview["BudgetOverview (Application Output)"]
      Query["BudgetQuery (Application Read Port)"]
    end
  end
  Estimate -.->|"公開 ID / 必要な Domain Concept"| Plan
  Plan -.->|"PlaceId の公開契約"| Place
  Capability -.->|"依存は Capability → Kernel"| Kernels
  Query -->|"複合取得結果"| Overview
```

この図は意味的な所有と参照の概念図であり、Interface 間のコード呼出順を表さない。Kernel → Capability は禁止。新たな Kernel → Kernel の公開 ID 参照は、現行規則に従って方向・循環・必要性をレビューする。

### Domain の最小概念（構造例、確定した TypeScript 定義ではない）

```ts
// kernel/TravelPlan — 今回安定した VisitId を追加
interface TravelPlanVisit {
  readonly id: TravelPlanVisitId
  readonly travelPlanId: TravelPlanId
  readonly placeId: PlaceId
}

// kernel/CostEstimate — 必須 Plan、任意の特定 Visit
interface CostEstimate {
  readonly id: CostEstimateId
  readonly planId: TravelPlanId
  readonly name: string
  readonly amount: Money
  readonly visit?: {
    readonly id: TravelPlanVisitId
    readonly placeId: PlaceId // 関連時点の場所参照
  }
}

// capabilities/Budgeting/domain
interface BudgetSetting {
  readonly planId: TravelPlanId
  readonly limit?: Money
}

// capabilities/Budgeting/usecases/outputs — Presentation ViewModel ではない
interface BudgetOverview {
  readonly plan: TravelPlanWithPlaces
  readonly setting: BudgetSetting
  readonly estimates: readonly CostEstimate[]
  readonly estimatedTotal: Money
  readonly remaining?: Money
  readonly isOverBudget?: boolean
}
```

- `Money` / `CurrencyCode` は CostEstimate と BudgetSetting の**両側で使う中立的な Context shared concept** とする候補（例: `shared/domain/Money.ts`）。JPY only の named constant、整数・非負・安全な加算・異通貨演算禁止などの Domain invariant を最小限に定義する。巨大な通貨ライブラリや FX API を入れない。
- `BudgetSetting` は別の Budget ID を作らず PlanId を identity とする候補。Plan が存在し上限未設定ならデフォルト setting を返せる。`limit: undefined` は値なしであり、JSON DTO での明示解除は Mapper / Zod により `null` に変換する。
- `CostEstimate.visit` は **historical association snapshot**。元 Visit が削除されたら参照 ID + 元の PlaceId を残す。読み取りで現行 Visit を解決して有効／削除済みの関連と表示を判断。Place そのものが取得不能なら「削除済み」と断定しない。
- 今回 `VisitId` は導入するが、`Visit` 独立 Kernel 化、同一 Place の複数 Visit 登録、行動名・時間管理は実装しない。既存の重複 Place 禁止は当面維持する。

## 4. VisitId 導入の変更範囲と移行条件（重要）

現行 `TravelPlanVisit` は `(travelPlanId, placeId)` identity で `VisitId` を持たない。今回の変更は単純な property 追加ではない。

- Visit ID は Server が作成時に UUID v7 として発行。Client では branded `TravelPlanVisitId` を扱い、parse / isValid / mapper と transport を区別する。
- Plan Create の Visit と Detail の Add では新 ID を発行。既存 Visit を変えずに保つ Create/Edit の操作では **同じ Visit ID を保持**。
- Plan 全体 Update/PUT が `placeIdsToVisit` だけを受け取る現行仕様を、既存 ID を保存できる入力へ再設計する。候補は「既存 Visit = id + placeId、新規 Visit = placeId のみ」を discriminated / validated input で表す方式。**同じ PlaceId を根拠にサーバーで既存 ID を勝手に再割当しない**。同じ ID を別の Place / Plan に転用しない。削除した VisitId の復活・再利用を禁止する。
- Form の一時 Visit 選択（未保存）と persisted VisitId は別物として扱う。Create / Edit で従来どおり一括保存、Detail Add/Remove は即時反映、Find の nested Place 必須取得を維持。訪問場所が同じであっても、新規 Visit は別 ID。
- Visit Remove と Plan 全体 Update からの Visit 削除は **CostEstimate に cascade delete しない**。CostEstimate の歴史的関連スナップショットを維持し、再追加された Visit とは自動関連付けしない。関連 Visit への新規・変更時には同一 Plan に属する有効 Visit を Server で検証。
- Seed、StoredTravelPlan、VisitStore、API Schemas、Mapper、Repository、UseCases、Create / Edit Form、Detail、既存 Test に必要な変更を加える。**既存 Plan lifecycle の回帰を避ける。**
- 移行の実装上の難点（上書き・既存 UI Form・Server 検証など）を発見したら、問題・代替案・継続可能な実装案を Coordinator → Architect へ報告する。なりゆきの ID 再発行で隠さない。

## 5. Application Operation と Ports

| Owner | Abstraction | Contract / purpose |
| --- | --- | --- |
| CostEstimate Kernel | `CostEstimateRepository` | `list(planId)`、`create(input)`、`update(id, changes)`、`remove(id)`。永続化と変更単位の意味を持つ |
| CostEstimate Kernel | `CostEstimateCreateUseCase` | Plan に見積を登録。Visit 関連は任意 |
| CostEstimate Kernel | `CostEstimateUpdateUseCase` | 名前・金額・Visit 関連など型付き `CostEstimateChanges` で変更 |
| CostEstimate Kernel | `CostEstimateRemoveUseCase` | 見積を削除 |
| Budgeting Capability | `BudgetSettingRepository` | `find(planId)`、`setLimit(planId, limit)`。任意設定の保存契約 |
| Budgeting Capability | `BudgetLimitSetUseCase` | 初回設定、変更、解除を同一 Application Meaning で扱う |
| Budgeting Capability | `BudgetQuery` | `findOverview(planId): Promise<BudgetOverview>`。**Repository と独立した Application Read Port** |
| Budgeting Capability | `BudgetOverviewFindUseCase` | BudgetQuery に依存する QueryUseCase、Error 解釈 |

`CostEstimateUpdateUseCase` と `CostEstimateRepository.update` の粒度は同一でなくてよい。Repository を property ごとの大量メソッドに分解しない。`changes` は更新可能な field だけを型付けし、Server は変更後 Domain invariant を検証して確定する。未指定は維持、present + undefined は明示解除など、操作固有の意味を定義し Transport の `null` と混同しない。Create / Remove は ID の発行・存在の意味を持つので個別操作とする。

- Application Output は `BudgetOverview`（予算管理用途の複合 Snapshot）。`TravelPlanWithPlaces` など既存 Domain 派生型はそのまま利用できる。HTML 表示や文言は Presentation が所有。
- **CostEstimateRepository と BudgetQuery の併存を実装で検証**する。実体 Adapter を無理に二重化しない。Query Interface と Domain Output の選択を同一視しない。
- Server API は `GET /api/travel-plans/:id/budget` 等の Budgeting Overview、Budget Limit の変更、CostEstimate の CRUD を意味的に分離する候補。URL・HTTP method は既存 API の例と照合して具体化する。Client / Server は独立した Zod Request/Response Schema。Domain object を HTTP DTO として直接使わない。
- Server の Prototype Store は既存と同様 in-memory でよい。失敗時の partial commit を防止し、clone と検証後に確定。BudgetOverview は同じ取得操作内で一貫した snapshot を構築する。将来の DB atomic transaction を既に保証したと主張しない。
- Error は具体 RepositoryError → 具体 UseCaseError.from() → Execution → UiError の cause / trace を可能な範囲で維持。Plan 不在 404、関連 Visit 不正、Domain 検証違反、Server 内参照整合性不良を黙って空配列にしない。

## 6. UI / CQ Execution

- 新規 Budget Page（候補 `/travel-plans/[id]/budget`）から、現在の Plan 名、見積合計、任意の上限、残額・超過、CostEstimate の一覧と作成/編集/削除を実際に操作できる。TravelPlan Detail から導線を設け、既存 Visual Identity と `DESIGN.md` の Interaction 規約を維持。
- 見積の関連先は **旅行全体（無指定）を default** にし、必要に応じて Plan に存在する Visit を選択。Visitor と Place の情報を区別する。
- Visit を削除したあとも見積と金額を表示し、Place が読める場合は名称と「関連する訪問予定は削除済み」等の情報を表示。場所が取得不能なら取得不能として表現し、誤った Delete 判定をしない。
- `BudgetOverviewFindUseCase → createQueryExecution → Nuxt AsyncData → Reactive State`。`CostEstimateCreate/Update/Remove`、`BudgetLimitSet` は `createCommandExecution` に接続。Command 用に AsyncData を使わない。
- `BudgetOverview` を Query data から computed / template で導出する。Execution Result を別 Ref に二重保存しない。Form の未保存入力は Presentation Form として別扱いできる。
- Command の success completion を watcher で観測して BudgetOverview Query を refresh。Toast / close / focus / navigation は imperative UI reaction。各 invocation の completion を無効化しない。
- **Query identity / State Sharing (#66 に統合した検討)**：新しい Budget Query は Plan ID と Page / purpose を含む key を用い、Detail / Edit と意図せず data・error・status を共有しない。既存の Query Key 定数化などの横断 Refactor は必要性があれば局所的に行う。RouteName との統合はしない。SSR/hydration payload-safe な plain data を返す。
- Designer が UI を担当する場合、Vue SFC を Developer と同時編集しない。Application Semantics と validation は Developer / Architect と協議する。

## 7. 実装を区切る順番

1. **契約・回帰の確保**: latest main 取得、Formal Owner / existing tests、Visit ID 追加に影響する Create / Update / Detail の現行契約を調査。変更計画を Coordinator に報告。
2. **Visit ID Slice**: Domain ID、Store / Seed、Schema / Mapper、Repo / UseCase、Create / Edit / Detail と既存 API Test を同期。既存 Visit の保存後・再取得後の安定 ID を確認。
3. **CostEstimate Kernel**: Domain / Money、保存 / HTTP / Zod、UseCases と個別 Tests。Visit 関連の有効性・削除後保持を検証。
4. **Budgeting Capability**: Setting + Limit Command、BudgetQuery と Overview Query UseCase、Server-side Projection、金額集計・Error / Trace Tests。
5. **UI Integration**: Budget Page、Entry link、Forms、Query/Command Execution、success refresh、Error / Pending / Empty / visit-deleted 表示。Desktop / Mobile / keyboard を必要範囲で実確認。
6. **Review / Doc Sync**: Early Review と Final Candidate（特定 HEAD）を区別。最新仕様・Test・README/関連 Mermaid の整合を確認。重要な差分は [設計判断記録](../architecture/planned/capability-query-projections.md) に記録し、確定・実装済みの内容を正式 Spec に反映。

## 8. 受け入れテスト（最低限）

| Scenario | Expected result |
| --- | --- |
| 新しい Plan / Visit を作成・再取得 | VisitId は一意の UUID v7。更新しても既存 VisitId が保たれる |
| Detail で Visit 追加・削除 | Add は新 ID、Remove はその ID の Visit のみ削除。Find と Form が整合 |
| 同じ Place を後日再登録 | 別 VisitId。古い CostEstimate は **自動再関連付けされない** |
| 旅行全体の見積を作成 | Plan に所属し、Visit 未指定でも一覧・集計に含まれる |
| Visit 関連見積を作成 | 同じ Plan の有効 Visit のみ選べる。誤 ID / 別 Plan は Server で拒否 |
| 関連 Visit を削除 | 見積そのものは残る。元 Place 参照を可能なら表示。合計から消えない |
| 見積を更新・削除 | 許可された fields の変更、無効金額・無効入力・不存在 ID の処理が正確 |
| 上限未設定で見積あり | 合計あり、残額/超過判定なし。見積操作は可能 |
| 上限を設定・変更・解除 | 結果は正確、合計は別の保存値にならない、超過は表示であり登録禁止でない |
| 同時 Command / Query refresh | completion を欠落させず、表示は最新取得結果に同期 |
| Error / SSR / hydration | trace/cause・DTO validation・Page key・UI feedback・payload safety に回帰なし |
| Create/Edit の既存 Plan 操作 | 一括保存と title-only PATCH、nested Place、関係削除・例外挙動に回帰なし |

検証した範囲を Test / Typecheck / Build / Browser の別に記録。未実施は未実施とする。**今回の最大の技術的リスクは VisitId の全体 Update への導入**であり、これを曖昧な自動照合・再発行で隠蔽しない。

## 9. 除外事項 / 重要なエスカレーション

- 除外：Expense（実支出）、多通貨・為替、数量×単価、高度な費目分析、Visit の独立 Kernel 化、同一 Place の複数 Visit、TravelPlan 全面再設計、汎用 CQ / Repository Framework、横断的 UI リデザイン。
- **Architect に戻す判断**：VisitId の移行で既存 Operation の意味が衝突した場合、見積削除後の履歴保持や Place 不在の契約を変える必要が出た場合、Budgeting の意味的 Ownership や Kernel 間依存方向を変更する場合、Concurrent Update に新しい Server Contract が必要になった場合。
- Reviewer が独立した根拠を持って代替案を提案することは歓迎する。結論の変更は問題点、なぜ問題か、代替案、現構造を維持する実装案を提示して合意を取る。
- この指示書の PR #66 への登録を **Application Code 実装済み / Test 実施済み / Review 済み**とは扱わない。
