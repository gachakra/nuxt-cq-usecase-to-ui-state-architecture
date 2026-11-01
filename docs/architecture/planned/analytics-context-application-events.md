# Analytics Context × Application Event — 第2 Context の Vertical Slice 検討

> **Status: Proposal / Under Review / 未実装。** この文書は第2 Context と Event 連携の議論・後続実装の出発点であり、現行 Architecture Specification を変更しない。
> Source of Truth: [Cross-Context Integration](../08-cross-context-integration.md)、[Contexts and Domain](../02-contexts-and-domain.md)、[CQ UseCases and Execution](../03-cq-usecases-and-execution.md)、[Logging and Observability](../07-logging-and-observability.md)。Coding Agent の実装時規約は `AGENTS.md` / `docs/agent/`。
> **進行条件:** PR #66 の Budgeting と PR #82 の Formatting 作業・マージ判断を優先し、その後に実装の具体化へ進む。開始時は最新 main / Checkout Preflight / Formal Owner / 現行コードを再確認する。過去の SHA と本書だけを実装仕様にしない。

## 目的

`TravelPlanner` と第2 Context 候補 `Analytics` を、小さく実際に動く Vertical Slice で接続し、**Context 境界 / Application Event / CQ Operation** を検証する。

今回の起点候補は **旅行プランが Server で新規作成された事実**。Analytics がその事実を受け取り、プロダクト利用分析上の「プラン作成回数」等の意味へ変換して記録・参照できるかを検証する。Marketing / Product Usage の要求がまだ薄ければ、`Analytics` という Context 自体の成立条件も議論する。

`useMarketingTracking()` のような Analytics 側機能を TravelPlanner の UseCase から直接呼ぶ方式を一律に禁止する提案ではない。ただし今回は **独立して反応可能な Operation の疎結合**という具体的要件を優先し、Event 方式を第一候補とする。

## 現行コードから見た発行点（実装前に再確認）

| 対象 | 現在の責務 | この PR で検証したい境界 |
| --- | --- | --- |
| `app/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanCreateUseCase.ts` | stateless な Client Application Command。入力検証と Repository 呼出し | HTTP 成功を「全システムの Event 配送完了」と取り違えない |
| `app/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi.ts` | Client HTTP Adapter | Client 側から Analytics を直接呼ばない |
| `server/api/travel-plans/index.post.ts` | 入力検証、Server Store 呼出し、201 Response | Server 側の作成確定後に何をどこから publish するか |
| `server/contexts/TravelPlanner/persistence/TravelPlanStore.ts` | prototype の process-local in-memory 保存（同期 `Map.set`） | 保存の確定点、発行と保存の一貫性、例外時の整合性 |
| `docs/architecture/08-cross-context-integration.md` | 異なる連携方式の選択規則 | Event を同期 request/response の偽装に使わない |

「作成完了」の authoritative な意味は Server 側の保存結果であり、Client UI の `watchCommandExecution.onSuccess` は Toast / Navigation 等の Imperative UI Reaction のためにある。SSR/Hydration、リトライ、複数 Client、二重記録を踏まえると、**Client 成功 Callback のみを Event 発火点として採用するのは今回の目的に合いにくい**。

## 候補の責務分担（まだ実装確定ではない）

```text
TravelPlanner Context
  TravelPlan 作成 Operation の Server-side 確定
       │
       └─ TravelPlanCreated（発行者が所有する事実、Analytics 専用命令ではない）
                      │
                      ▼
            Event delivery / composition
             （接続点・失敗の扱いを検証）
                      │
                      ▼
Analytics Context
  Event Handler / Application Operation
       │
       └─ Product Usage の記録・必要なら Query による参照
```

- `TravelPlanner` は自 Context の業務上の事実を所有し、`Analytics` の具体 UseCase / Provider / Infrastructure を import しない。
- `Analytics` は Product Usage / Marketing Analytics に固有の意味を持つときだけ Context として成立する。単なる汎用 `Logger` / Metrics SDK adapter を Analytics と偽装しない。
- Handler が Analytics の書き込み Application Operation を呼ぶ構成と、その Port / Adapter / Composition Root の場所は具体案を比較して決める。Context 間の循環 import や巨大 shared Event Registry を避ける。
- `TravelPlanCreated` という名称は議論用候補。**Domain Event / Application Event の分類は未決**。Publisher と Event 契約の Owner、Payload（PlanId / eventId / occurredAt 等）、version、公開可能情報を先に決める。
- 最初の実装が in-process delivery でも、配送成功・永続化・再送を保証するとは主張しない。

## 設計上の主要論点

1. **Event の種類 / Owner:** `TravelPlanCreated` は Domain Event か Application Event か。TravelPlanner の Domain / Application / Server のどの境界が公開契約を所有するか。
2. **Publish timing:** `TravelPlanStore.create()` 内、薄い HTTP Route、Server 側 Application Operation / Orchestrator 等の比較。正常保存後のどこが「確定済み」を意味するか。Response Schema validation の失敗と保存済みの状態も検討する。
3. **Delivery semantics:** Sync / async / fire-and-forget を明示する。Dispatcher / Handler の Error が Create Command / HTTP 201 に影響するか、観測・再試行をどう扱うか。失敗時に「未記録」を許容する Prototype なのか、永続性が必要か。
4. **重複・再送:** Server/Client の Retry、タイムアウト、重複配送、process restart、複数 worker で Event がどう扱われるか。idempotency と Event ID を必要な範囲で検証し、厳密な Exactly Once を安易に約束しない。
5. **Data ownership / privacy:** Analytics 側には利用分析に必要な最小値のみ渡す。Plan Title、旅行日程、User の識別可能情報などを無条件に Tracking Payload へ流さず、開示・同意・Retention は実要件に応じて判断する。
6. **UseCase / Execution:** Analytics の Record Operation は Plain TypeScript の Command UseCase 等を必要に応じて利用し、UI-side CommandExecution と Server-side Event Handler を混同しない。画面が必要なら QueryExecution / Declarative UI を採用する。
7. **Monitoring との違い:** Product Analytics を `support/Logging` / `ExecutionLogger` / `Observability` と混ぜない。技術的 failure/trace と業務上の利用イベントの語彙を区別する。
8. **既存コードへの変更面:** TravelPlan Create の成否・Response・Error cause、Store の保存単位、SSR request scope、既存テストの意味を維持する。

## 比較すべき選択肢

| 案 | 得られること | 注意点 |
| --- | --- | --- |
| A. TravelPlanner から Analytics の `useMarketingTracking` を直接呼ぶ | 小さい実装、フローが見える | Context 依存 / failure coupling。特に UseCase 同士の import は避けたい |
| B. UI が両 UseCase を Composition する | 各 Context の UseCase は独立 | UI 発生イベント中心であり Server 保存確定との同一性を保証しない。SSR / Retry と重複に注意 |
| C. Server 側で確定後に Application Event を publish（第一候補） | Authoritative 事実と独立した Analytics Reaction | 確定点と配送点の gap、配送保証 / failure semantics を設計する必要 |
| D. 永続 Outbox / Message Broker | retry/durability に向けて発展可能 | 今の in-memory prototype には過剰な可能性。具体要件がない限り実装しない |

現在の Architecture を維持する場合の最小案は **C を in-process の小さな typed integration として検証**し、失敗・再送・process restart の限界を API / Test / Documentation に明記すること。ただし失敗した Analytics を成功扱いする設計は、許容する loss と観測可能性を明示した場合に限る。

## 初回 Vertical Slice の候補受け入れ条件（協議後に確定）

- Analytics は第2 Context として独立した Meaning / Ownership を持つ。必要でない Kernel / Capability や空ディレクトリを機械的に追加しない。
- Plan 作成という実際の Server-side Event から Analytics に届き、最小限の Tracking / 集計が確認できる。単に Console Log するだけで Context の意味を検証したことにしない。
- TravelPlanner の UseCase / Domain は Analytics の具象に依存せず、正常・失敗・重複・無効入力・未購読のケースを少なくとも確認できる。
- 失敗隔離、Event の二重処理、SSR / retry、Store restart、秘密情報の漏洩に関する実装済みの保証と未実装の限界を明確に区別する。
- Domain / Application Event、Publisher / Subscriber、Composition Root の Owner を正式 Architecture Documentation に反映するのは、実装・独立レビューで合意した後に行う。
- Event Bus Framework、外部 SaaS SDK、DB Outbox、Analytics Dashboard 等を具体的必要性なく同時実装しない。

## 進め方

1. まずこの Proposal を Primary Architect / Reviewer とレビューし、Event owner / 発行境界 / Delivery guarantee を決める。設計上の変更点を **問題 / 理由 / 代替 / 現 Architecture 維持案** で整理する。
2. #66 / #82 完了後、最新 main に安全に同期し、Coordinator が小さな実装・テスト計画を具体化する。実装依頼と Code Publication 権限は現行規約に従い、この計画記録だけから推定しない。
3. Developer が必要な最小 Vertical Slice を実装し、独立 Reviewer が境界・失敗・重複・回帰を検証する。UI が生じれば Designer を必要な範囲で参加させる。
4. 採用した Decision を Formal Owner と同期し、PR / Commit / Test / 未検証事項を記録してから最終 Merge を判断する。

> **今回の PR 初期 Commit は Documentation のみ。** Event Dispatcher、Analytics 実装、HTTP Operation、Tests はまだ追加していない。
