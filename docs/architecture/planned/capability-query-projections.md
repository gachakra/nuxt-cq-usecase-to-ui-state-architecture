# Budgeting Capability / CostEstimate Kernel — 設計判断と検証記録

> **Status: Implementation decision record / PR #66 / 2026-10-31**。実装前の合意と、Vertical Slice で具体化した判断を記録する。**この記録は正式な Architecture Rule を置き換えない**。現行契約は [Contexts and Domain](../02-contexts-and-domain.md#budgeting--costestimatepr-66)、[CQ Execution](../03-cq-usecases-and-execution.md#budgeting-の具体例pr-66)、[Transport](../05-transport-and-api-boundary.md#budgeting--costestimate-の-http-契約pr-66) を参照。特定 SHA の検証・独立レビュー・採用判断は [PR #66 Conversation](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/66) に残す。
>
> このファイルは当初の `TravelBudgeting` / `TravelBudget` / `TravelExpense` という**未実装の説明例**を、ユーザーとの議論で具体化した現在の意思決定案に改訂したもの。過去の例を実装済み契約として扱わない。

## 1. 主目的 — Capability の実装検証

アプリを高機能な家計簿へ拡張することよりも、**既存の `TravelPlan`・`Place` Kernels と、新しい `CostEstimate` Kernel を利用した `Budgeting` Capability の Vertical Slice** を作り、下記の実装境界を確かめることが優先。

- Capability は複数 Kernel の公開 Concept を使って、独立した予算管理目的を実現する。
- Query Interface（Application Read Port）と Domain Repository を別の契約として同時に実装する。
- Domain-owned な値、Application 固有の `BudgetOverview`、UI 向け Presentation ViewModel を混同しない。
- `BudgetOverviewFindUseCase → createQueryExecution → Reactive State → Declarative UI` と、各 Command UseCase / CommandExecution の一貫性を検証する。
- Framework / generic 抽象を事前に拡張しない。独立 Kernel としての Visit 移設も今はしない。

## 2. 名前の決定

`TravelPlanner` は Domain の最上位 Context である。**すべての Concept に `Travel` を機械的に重ねない。** ただし Concept 本来の意味、IDE Discoverability、既存 Contract を優先する。

| Concept / operation | 今回の名前 | 当初例との違い |
| --- | --- | --- |
| Capability | `Budgeting` | `TravelBudgeting` ではない |
| 見積 Entity / Kernel | `CostEstimate` | 実費を示唆する `TravelExpense` を使わない |
| 予算上限設定 | `BudgetSetting` | 「見積合計 = 予算」のため `TravelBudget` Aggregate を自動で作らない |
| 複合 Read Port | `BudgetQuery` / `findOverview` | `TravelBudgetQuery` ではない |
| Application Output | `BudgetOverview` | `TravelBudgetOverview` ではない |
| UseCase | `BudgetOverviewFindUseCase` / `BudgetLimitSetUseCase` | Domain-first naming |
| 将来の実支出 | `Expense` | `CostEstimate` と区別 |
| 既存 Kernel / Entity | `TravelPlan` / `Place` | 既存の定着した名前を無理に変更しない |

## 3. Domain Ownership と依存

```mermaid
flowchart TB
  subgraph T["TravelPlanner Context"]
    subgraph K["kernel — basic concepts"]
      TP["TravelPlan (Visit を当面所有)"]
      PL["Place"]
      CE["CostEstimate"]
    end
    subgraph B["capabilities / Budgeting — purpose"]
      BS["BudgetSetting (任意の上限)"]
      BQ["BudgetQuery"]
      BO["BudgetOverview"]
      BQ -->|"projection を返す"| BO
    end
  end
  CE -.->|"TravelPlanId / TravelPlanVisitId"| TP
  TP -.->|"PlaceId"| PL
  BQ -.->|"必要な公開契約から取得"| TP
  BQ -.->|"必要な公開契約から取得"| PL
  BQ -.->|"必要な公開契約から取得"| CE
  BQ -.->|"設定を参照"| BS
```

**図の意味:** 矢印は概念上の利用・読み取り依存。具体的な call path、HTTP endpoint と Server transaction 境界を規定しない。Domain Kernel から Budgeting Capability を参照しない。

- **CostEstimate を Kernel にする理由:** 見積費用は上限との比較がなくても成立する。飛行機代の見積、特定の訪問予定にかかる費用、将来の実支出比較など、Budgeting 以外にも意味がある。Identity があるからだけで Kernel にするわけではない。
- **Budgeting を Capability にする理由:** 任意の予算上限と見積合計を比較し、Plan / Visit / Place / CostEstimate を一つの予算管理目的に沿って取得・提示する。単に画面で複数 Query を並べることではない。Budgeting 固有の `BudgetSetting` と上限設定 Command がある。
- **Visit は当面 TravelPlan Kernel:** 現在は Plan が Visit の所属と一括保存を所有。VisitId ができても Kernel 分割を必須とはしない。行動名・日時・独立した生命周期が生じたら将来 `kernel/Visit` を再評価する。
- **Kernel → Kernel:** CostEstimate の Plan / Visit ID 参照は必要な公開 Domain Contract のみ。既存 TravelPlan → Place と同様、意味・必要性・循環をレビュー。Provider / Infrastructure に跨る Kernel 依存を作らない。一般的な Capability → Capability 緩和は未採用のまま。

## 4. 「予算」と「見積」の意味の分離

「旅行に必要な予算」は見積費用の合計から**導出**できる。一方、ユーザーが「この旅行にいくらまで使いたいか」と指定する値は**独立した上限設定**である。

```mermaid
flowchart LR
  CE["CostEstimate[]"] -->|"合計"| EST["Estimated total = 必要予算"]
  LIM["BudgetSetting.limit（任意）"] -->|"設定がある場合のみ"| REM["Remaining / Over budget"]
  EST --> REM
```

- `CostEstimate`: ID、必須 PlanId、名称、非負の見積金額、任意の特定 Visit 関連。
- `BudgetSetting`: PlanId、任意の上限。Plan に対し設定レコードがまだ存在しなくても「未設定」を表せる。
- `BudgetOverview`: Plan（関連 Place を含む現行 Find 契約の利用候補）、BudgetSetting、CostEstimates、estimatedTotal、remaining?、isOverBudget?。Application 用複合 Snapshot であり HTTP DTO / Presentation ViewModel とは異なる。
- 上限未設定でも見積登録・合計表示可能。超過は保存拒否ではない。合計を別の DB field へ常時二重保存しない。
- 当面 JPY。将来の Currency 切替を妨げない Money / CurrencyCode concept を持てるが、為替・換算を前倒しで実装しない。

## 5. Plan / Visit 関係を選んだ理由

当初は CostEstimate の PlaceId への直接関連を想定した。しかし **同じ Place でも異なる行動・訪問予定になり得る**ため、Expense / Estimate が結び付く意味的対象は Place ではなく **特定の Visit**。

ただし飛行機代のように Visit に結び付かない見積も存在するため、**CostEstimate は必ず Plan に所属し、Visit への関連だけを optional にする**。

### VisitId が必要な理由

現行 `TravelPlanVisit` の identity は `(travelPlanId, placeId)`。このままでは Visit を削除後に同じ場所へ再登録すると、以前の Estimate が新 Visit に誤って再結合する。これを避けるため **安定した `TravelPlanVisitId` を今回導入**する。

- 今回は VisitId 導入と、同じ Place への複数 Visit 登録の解禁を混同しない。後者は後続検討。
- CostEstimate の historical association として VisitId + 関連時点の PlaceId を保持する。Visit 削除後も Estimate は存在し、合計に含める。
- 過去の Place を取得できれば名称を表示し、「関連する訪問予定は削除済み」と分かるようにする。Place 不在の場合、単に「Place は削除済み」と決めつけない。
- Visit は Server が新規 ID を発行、Update / Create / Add / Remove / Find / Form まで一貫した identity を保持。全体更新で ID を不用意に再発行しない。

## 6. Repository / Query Interface の二軸

従来の `TravelPlanWithPlaces` は Domain 意味を持つ関連値を `TravelPlanRepository.find` で取得した。一方 Budget の用途別複合 Result は Application に置く方がよい。これは **Output の owner の判断**であり、Repository / Query Interface の選択とは**独立**している。

| Concern | 契約 | 理由 |
| --- | --- | --- |
| 見積の保存・取得 | `CostEstimateRepository` | 見積という Domain の identity と CRUD、変更の単位 |
| 予算上限の保存・取得 | `BudgetSettingRepository` | Budgeting 固有の状態の依存契約 |
| 用途別の複合読み取り | `BudgetQuery.findOverview(planId)` | 別 Domain にまたがる Application Projection を独立 Port として表現 |
| Query UseCase | `BudgetOverviewFindUseCase` | Imperative Application Operation、Lower Error の意味変換 |
| Reactive UI | `createQueryExecution` | Nuxt AsyncData-backed な execution state を保持 |

**Repository 更新契約の決定経緯:** `save(budget)` は Aggregate 全体を扱いやすい一方、一覧で一項目だけ変更する時に古い全体 snapshot の上書き risk がある。逆に `setTitle / setAmount / changeVisit / ...` のような field 別 Operation を Repository に大量に追加することも避けたい。今回は `CostEstimateRepository.update(id, changes)` のような**許可された field の型付き Changes**を第一候補とし、Create / Remove は identity / lifecycle が異なるので分ける。UseCase は業務上の Operation、Repository は取得・保存 contract であり、メソッド粒度を強制的に同一化しない。

Server は変更対象の current value を確認し、変更後の Domain invariant を検証して一保存単位で確定する。**部分更新だから Domain validation が部分的でよいとはしない**。Client 検証のみを権威としない。Concurrency / conditional update は必要な Server Contract を別途検討し、Execution の client-side completion suppression で代用しない。

## 7. Query Key / State Sharing を #66 に同居させる理由

QueryExecution の `key` は `data` だけでなく `error` / `status` / `pending` の identity でもある。Budget Overview は Plan ID と用途 / Page Role を区別し、Detail / Edit の Query と意図せず共有しない。一方で `RouteName` や URL と同じ Namespace とする必要はない。既存のページ固有 Key と SSR / Hydration semantics を保ったまま具体的 slice で確認する。広域 Query Cache System は導入しない。

## 8. 過去の選択肢・今後の再検討

| 議論経緯 | 現在の方向 | 将来見直す条件 |
| --- | --- | --- |
| `TravelBudget` と `TravelExpense` を Capability に所有 | 見積 `CostEstimate` は Kernel、上限 `BudgetSetting` は Capability | 見積自体の責務が別能力に従属することが判明した場合 |
| Budget を独立 Aggregate とする | 見積合計は導出、上限は独立設定 | 強い横断 Invariant・予算独立の lifecycle が必要になった場合 |
| Expense の意味を「実支出」とする | 今回は **見積のみ**、将来の実支出は `Expense` | 実支出登録・決済を実装するとき |
| CostEstimate の Place 直接紐づけ | Plan 必須・Visit 任意、過去の Place 情報は参照用 | Visit が独立 Kernel / 行動計画へ進化した場合 |
| Visit identity を PlanId + PlaceId とする | 安定 `VisitId` 導入。重複 Place 禁止は維持 | 同一 Place 複数回訪問・日時管理を実装するとき |
| `save(budget)` / field 別 Repository method | Estimate に typed changes、Limit の set operation | 更新競合や Aggregate invariant の実例が変わった場合 |
| `Travel` prefix を全 Domain に付ける | Context で明らかな名前は短縮。既存 `TravelPlan` は維持 | 他 Context との名前衝突や意味不明確化が起きた場合 |

## 9. 実装後の記録と正式仕様への反映

- 実装の結果、Domain / Application / Repository / Execution の ownership と永続的な契約が確定したら、`docs/architecture/02-contexts-and-domain.md`、`03-cq-usecases-and-execution.md`、`05-transport-and-api-boundary.md` 等の該当 Formal Owner を更新する。`AGENTS.md` / `docs/agent/` は本当に共通の運用規則が変わる場合だけ更新する。
- 本文には **何を選んだか、なぜ選んだか、棄却した選択肢、実装で何が変わったか** を追記する。Planned / implementation handoff を実装済み Source of Truth と誤認させず、正式規約と矛盾する古い案は status を明示する。
- Mermaid / 文書表現の改善は [Documentation Rules](../../agent/documentation-rules.md) の方針で、関連変更の都度、意味・矢印・条件を確認しながら適用する。一括置換は不要。
- PR #66 の Discussion に重要な再検討、差分、代替案、確定事項のリンクを残し、今後の Reviewer / Architect が結論へ到達できるようにする。

## 10. Vertical Slice で具体化した判断（2026-10-31）

既存 Architecture の依存方向・Execution semantics は維持する。下記は合意済み責務を具体化したもので、Capability 条件の一般緩和や新たな汎用 Framework の採用ではない。

| 論点 | 採用した具体化 | 理由 / 残る制約 |
| --- | --- | --- |
| Visit の全体更新 | Create は `TravelPlanInput.placeIdsToVisit`、Update は `TravelPlanUpdateInput.visits` に分離 | 新規作成に既存 ID を要求せず、更新は既存 ID を明示する。同 Place による ID の暗黙復元を排除 |
| Visit の個別削除 | URL / UseCase / Repository の対象を VisitId に変更 | 同 Place 再追加後の古い削除再試行が新 Visit を消さない。削除済み ID の再試行は204 |
| ID の安定性 | 既存 ID は同 Plan / Place の有効 Visit だけ保持。削除 ID の復活・転用は禁止 | CostEstimate の historical association を守る。一般的な version / precondition は未導入 |
| 符号付き残額 | `BudgetBalance` を Application Output に置き、Money と区別 | Money の非負 invariant を変更せず超過を表す。JPY only を維持 |
| 金額の集計 | safe integer の合計を検証し、overflow は見積保存確定前に拒否 | 正常保存状態から Overview が計算不能になることを避ける。上限超過による登録拒否とは別 |
| 削除済み Visit の Place 表示 | `BudgetOverview.historicalPlaces` に取得可能な公開 Place を含める | UI の別 HTTP 取得を増やさず取得 snapshot 内で名前を表示。取得不能を削除済みと断定しない |
| historical 関連の編集 | 関連変更なしの PATCH は visitId を省略し、解除は own undefined → null | 削除済み Visit の見積でも名称・金額を変更可能。新規指定・関連変更は有効 Visit を検証 |
| CQ / Form | Budget 専用 Plan key、4 Commands、成功 completion ごとの refresh、初期化と保存成功以外は編集中入力を保持 | Query 結果の mirror や Command cache を追加せず、Form lifecycle は Page が所有 |

Prototype の Store / Projection は同一 process の同期操作と defensive copy を使う。永続 DB transaction、認証、複数 process、同時編集の version 検査は実装していない。CostEstimate が Kernel、Budgeting が Capability であるという意味的 Owner と、Domain Repository / Application Read Port の分離は当初合意を維持する。

### 上限 Form の再取得同期の追補（2026-11-01）

別画面で上限が変わった後も未編集欄だけが古い値に残る不一致を防ぐため、最後に Form へ採用した raw 文字列と現入力が同じなら、取得成功時に最新設定へ追従する。dirty 中に受信した値で基準を進めず、無効値・別表記も保持する。自身の保存成功で Form と基準を更新し、編集中入力の保護と成功 completion ごとの refresh は維持する。現行契約は [Presentation / UI](../04-presentation-and-ui.md) に反映する。

### HTTP Adapter の統合と DI 構成の追補（2026-11-02）

Architect が採用した `15153ca` に合わせ、`BudgetHttpApi` が別々の Domain Repository / Application Read Port を実装し、Plugin が request / app instance ごとに同じ Adapter を両 Provider へ渡す。Port の分離は具象 class の一対一対応を要求しないため、重複する HTTP Adapter を統合しつつ、別 InjectionKey・UseCase の依存契約・Port 別 Error を維持する。既存の Provider 内具象生成を Default としたまま、Budgeting のこの構成だけを [Architecture Rules §4.1](../../agent/architecture-rules.md#41-usecase-composition--repository-di) の限定例外として同期する。
