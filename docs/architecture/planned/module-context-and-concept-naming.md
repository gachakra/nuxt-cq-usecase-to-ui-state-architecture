# Module の文脈と Concept の命名 — 親 Concept 名の省略

> **Status: Proposal / Under Review — 2026-11-27（PR #115 の議論から派生）**
>
> ADR に相当する設計論点の検討記録。採用済み Decision や正式 Architecture Rule ではない。今回は命名変更を実施しない。現行の [Coding and Module Conventions](../09-coding-and-module-conventions.md) と [Coding Rules](../../agent/coding-rules.md) の Filename / Naming を維持し、採択時に正式 Owner へ反映する。

## Context / 問題提起

Context → Kernel / Capability → Domain / Application / Presentation 等の構造では、Directory が Concept の所属・意味文脈を提供する。明示 Import を Architecture Documentation として扱うため、親 Concept 名をすべての exported Identifier / Filename に繰り返す必要があるのか、再評価したい。

#115 の Nested Status 設計において `TravelPlanStatus.Temporal.Upcoming` に対し `PlanStatus.Temporal.Upcoming` または `Status.Temporal.Upcoming` と短縮する案が出た。Status だけの例外ではなく、Repository 全体の命名方針として検討する。

現行規則は Named Concept の Primary Export と Filename の一致、Domain-first の UseCase / 関連変数名、明示 Import、IDE Discoverability を重視する。これらの意図を保てるかが論点であり、単純な文字数削減を目的としない。

## 比較する選択肢

以下は Import Path の概念的な例（実際の value-objects / statuses / ids 等の分類を廃止する提案ではない）。

| 方式 | Path の例 | 利用側の Identifier |
| --- | --- | --- |
| 完全な親 Concept 名 | TravelPlan/domain/TravelPlanStatus | TravelPlanStatus |
| 意味の明確な部分省略 | TravelPlan/domain/PlanStatus | PlanStatus |
| Module の文脈に依存 | TravelPlan/domain/Status | Status |
| 所有 Concept を示す名前から切り離した短い名 | TravelPlan/domain/Title | Title |

- 完全名: Import Section から離れても意味が分かりやすく、複数 Kernel を扱う scope、IDE の symbol / filename 検索、外部公開契約に有利。一方で Path と Identifier に文脈が重複し、Nested Concept の表現が長くなる。
- 部分省略: 意味が通る短さと明確さの両立。Plan / TravelPlan、他の Plan 系 Concept の競合や、一貫した省略基準を確認する。
- 文脈依存: 小さく閉じた Module 内では短く読みやすい。Capability / Page / Infrastructure / Tests 等で複数 Domain の Title / Status / Id を扱う場合の衝突、誤 Import、検索性の低下に注意する。
- 物理 Path の短さ、Filename の短さ、Primary Export 名、利用側の local variable / import alias の短さは別の選択。Alias を常用して名前衝突を解決する場合、Import Graph の明瞭さと IDE 検索性への影響を検証する。

## Title / Value Object と Ownership

`TravelPlan/domain/Title` のような短い名は TravelPlan 内部の Concept として成立し得る。一方で `Title` を Context shared の VO とする案もあり得る。

ただし短い名前を採用することと Shared 化は独立した判断。TravelPlanTitle が固有の正規化・検証・意味・変更理由を持つ場合は TravelPlan が所有する。複数 Domain に同じ業務上の意味、Invariant、変更理由、共有契約がある場合のみ Shared VO を検討する。文字列の trim や長さ判定が共通するだけなら、検証 Mechanism の再利用と Domain Concept の独立性を両立する。名前の短縮、重複回避、Import Cycle 回避だけを理由に Owner を移さない。Type alias による異なる意味の同一化も慎重に判断する。

## 評価範囲と検証計画

- Kernel 内部の Domain Concept（Title / Id / Status / Content / Value Object / Error 等）と、Module 外へ公開する契約を区別する。短縮可能な範囲を Filesystem と Visibility の両面で検討する。
- Kernel / Capability / Context / shared、UI / Presentation、UseCase / Provider / Repository / DTO / Error などの異なる責務を横断する。Domain-first の Subject + Operation + UseCase や UI-purpose naming を安易に廃止しない。
- 1 Kernel の実際の Vertical Slice と複数 Kernel を組み合わせる Budgeting 等で、import の明示性、呼び出し側の読みやすさ、同名衝突、IDE の Search Everywhere / Go to Symbol / Find Usages、Rename、auto-import 候補、TypeScript 型診断と Test を比較する。
- Nested Status のような Concept-owned API において、上位 Object の名前と独立した配下 Concept の名前・型をどう整合させるかも検証する。
- 大規模な一括 rename を先行せず、採用判断に必要な小さな例で比較する。変更時の Migration / Public Contract / 互換性 / 段階的な適用範囲を整理する。

## 現時点の判断

PR #115 では親 Concept 名を省略しない。`TravelPlanStatus` / `TravelPlanTemporalStatus` / `TravelPlanArchiveStatus` を維持し、方法 C の Nested Status の検証に集中する。既存 Domain / Shared VO / Filename / 命名規則を今回変更しない。

将来、横断的な命名方針が決まった時点で Decision（採用理由・代替案・Consequences・Migration）を記録し、正式仕様と Agent Rules に反映する。この Proposal を現時点の実装指示として解釈しない。

関連: [Kernel / Capability の意味境界と進化](kernel-capability-boundaries-and-evolution.md)、[Module Public Contract](module-public-contract-and-cross-team-reuse.md)、[TravelPlan の期間分類・CreationDraft・TravelJourney](travel-plan-lifecycle-and-journey.md)。
