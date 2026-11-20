# Kernel / Capability 間の Public Contract と複数チーム開発 — 再利用境界の検討

> **Status: Proposal / Not normative (2026-11-10).**
>
> 同一 Context 内の異なる Kernel / Capability 間で、Domain 以外の Responsibility をどこまで再利用するかを整理するための議論記録。現行の依存規則は [Structure and Ownership](../01-structure-and-ownership.md)、[Contexts and Domain](../02-contexts-and-domain.md)、[Presentation](../04-presentation-and-ui.md) を優先する。[Kernel / Capability の進化提案](kernel-capability-boundaries-and-evolution.md) は未採用の案を含み、この文書も正式な許可表ではない。

## 1. 問題意識

複数チームが一つの Context を開発するとき、Kernel が所有する公開 Domain Concept を Capability が利用するだけなら、同じ意味を重複実装せずに済む。一方、UseCase、ViewModel、Form、Presenter、Provider 等まで広く共有すると、変更時の依存が増えやすい。**「再利用可能なこと」と「他 Module に安定した Public Contract として約束すること」は異なる。**

Kernel / Capability は Clean Architecture の Layer ではない。双方が必要な `domain/`、`usecases/`、`presentation/`、`infrastructure/`、`providers/` を所有できるため、**Module 間の依存方向**と**Responsibility 間の依存方向**を別軸で評価する。

## 2. 現行で確定している規則

- Context が最上位 Domain Boundary。現行の `Capability → Kernel` は許可、`Kernel → Capability` は禁止。
- `Kernel → Kernel` は必要な公開 Domain Concept への限定的な参照を、意味・所有者・循環の観点で個別判断する。公開 ID を優先できるが ID-only の一般規則ではない。
- Kernel / Capability から他 Kernel の Provider / Infrastructure 実装へ無制限に侵入しない。
- Concrete UseCase は Vue / Nuxt Reactive API や Execution を使わない命令的な Application Operation。公開取得関数 `useXxxUseCase()` と UseCase 本体は責務が異なる。
- Presentation は UseCase より UI 側。ViewModel は Entity ではなく UI Purpose で命名する。Presenter は UI Adaptation と必要な reactive lifecycle を所有する。
- Page / PageModel は必要に応じて複数 Execution / Context Presentation API を組み合わせ、Imperative UI reaction を所有する。

## 3. 依存候補の整理（議論用、未採用）

| 消費元 → 対象 | 方向性の候補 | 追加の判断 |
| --- | --- | --- |
| Kernel → Kernel 公開 Domain / ID | 必要な Domain Meaning がある場合に限定して許可 | 既存規則に沿って semantic ownership / cycle を個別確認 |
| Kernel → Kernel 公開 UseCase | 原則慎重。禁止一律化もまだ未決 | 他 Kernel の Application Operation を呼ぶ必然性、責務・runtime dependency・Error 変換 |
| Capability → Kernel 公開 Domain | 自然な選択肢 | Kernel に Capability 固有の意味を追加しない |
| Capability → Kernel 公開 UseCase | 許可を検討 | 公開された imperative contract、DI composition、failure semantics |
| Capability Presentation → Kernel Presentation の ViewModel / Form | 同じ UI Purpose の場合に許可を検討 | Form の編集・dirty・初期化と適応責務、公開契約の安定性 |
| Capability Presentation → Kernel Presenter | Adapter lifecycle が合致するときだけ慎重に検討 | watcher scope、Query 更新時の置換、共有 state identity |
| Capability UseCase / Domain → Kernel Presentation | 避ける | Application / Domain が UI 表現に逆依存する |
| Module → 他 Module の Query / Command Execution instance | 既定にはしない | State identity・SSR request / app scope・cache key・completion の共有意図 |
| Module → 他 Module の PageModel / WidgetModel | 既定にはしない | Page / Widget 特有の orchestration と lifetime |
| Module → 他 Module の private Provider / Infrastructure 実装 | 禁止の方向 | DI / Transport の所有境界を越える |
| Capability → Capability | 現行規則では許可していない | 既存の広い提案は未決。今回の議論では変更しない |

`interface` や `import type` を利用していても Semantic Coupling は残る。公開 API の利用側は意味・互換性変更の影響を受ける。Barrel File や `contracts/` を全 Module に必須化しない。

## 4. Budgeting から考える Domain の拡張

現行 `BudgetOverview` は Budgeting Capability の Application Output。Plan（TravelPlanWithPlaces）、CostEstimate、Place、BudgetSetting と金額集計を、予算管理用途の Snapshot として提供する。

```text
Kernel: TravelPlan / Place / CostEstimate
         ↓ 公開 Domain / ID
Capability: Budgeting
  BudgetQuery → BudgetOverview
  (予算目的の追加表現・意味)
```

Capability が Kernel の公開 Domain を参照し、固有の評価・出力・操作を所有することで、Kernel Domain に `budgetUsageRate` などの予算専用 field を増やさずに済む。

- 業務的な不変条件を持つ予算評価概念なら Capability Domain、複合 Read Snapshot なら Application Output、画面文言・表示形なら Capability Presentation として所有する。
- 単純な TS `extends` で Kernel Domain を無差別に広げることと、Capability の目的に沿って組み合わせることは区別する。
- Kernel の公開契約が変わる場合の追従は不要にはならない。変更を局所化するが完全な独立を保証するわけではない。

## 5. Kernel UseCase の合成と Port の使い分け

```text
Option A: Capability UseCase
          ├─ Kernel A の公開 QueryUseCase
          └─ Kernel B の公開 QueryUseCase
           → Capability 固有 Output

Option B: Capability UseCase
          └─ Capability が所有する Read Port
                └─ Adapter / Server が複合結果を取得
           → Capability 固有 Output
```

Option A は各 Operation の意味や Error 変換の再利用に向く。ただし Query の取得時点がずれる場合や、Client I/O が複数になる場合がある。Option B は用途別 Snapshot の整合や Server API 契約に向く。**現行 Budgeting は B の `BudgetQuery.findOverview()` を採用済み**。UseCase を合成できることを理由に変更しない。

UseCase 合成を行うなら、命令的 UseCase contract を Constructor / composition boundary で注入し、UseCase 本体で Vue DI-aware `useXxxUseCase()` や QueryExecution を呼び出さない。合成した Command の複数 HTTP 処理は frontend だけで atomic にならないため、必要なら Server transaction / idempotency 等を設計する。Kernel → Kernel UseCase を原則避ける案は妥当だが、今は一般禁止として確定しない。

## 6. ViewModel / Presenter / Form の再利用

具体例として、Place Kernel の Presentation が `PlaceSelectOption` という UI Purpose の公開表現を所有した場合、Capability の地域選択 UI が**同じ選択肢の意味**で利用するなら再利用が自然。反対に、`TravelPlanDetailOverview` のような Detail 固有表現を Budgeting に Entity 名が一致するだけで使い回すのは慎重に判断する。

- ViewModel: 同じ UI Purpose と shape / validation / display policy が成立するか。単に同じ Domain Entity を参照するだけなら専用 ViewModel も妥当。
- Form: 未保存値、reset、dirty、再取得時の置換、Submit Input への変換などが同じか。
- Presenter: Pure conversion だけなら ViewModel companion / Converter を第一候補とする。Reactive Presenter なら実行スコープ、Query 追従、Form synchronization を契約として見る。
- Execution State: `data / error / status` を別 ref へ mirror しない。他 Module の Execution instance を共有しなくても、Page / PageModel が複数の Execution を宣言的に合成できる。
- `Capability Presentation → Kernel Presentation` の許可は**検討中の新ルール**であり、既存の Domain 依存許可から自動的に導かれるものではない。

## 7. 複数 Team の Ownership

Team と Kernel / Capability を機械的に一対一対応させない。例えば TravelPlan + Place を一つの Team、CostEstimate + Budgeting を別 Team が担当する構成も自然。各 Team は必要なら Domain / UseCase / Infrastructure / Presentation / UI の Vertical Slice を完成させる。

- Feature / Page の統合責任者を明確にする。複数 Module の Page / PageModel / Widget 編集が衝突したときに調整する。
- 公開 Contract の変更は影響先の Team / Reviewer と合意する。Public Export を増やすことと安定契約として支えることを分ける。
- 規模に応じて CODEOWNERS、Import / dependency boundary 検査、Contract Test を導入する。最初から巨大な汎用 API Registry を作らない。
- Cross-Context の統合は同一 Context の Kernel / Capability より厳格に扱う。現行の [Cross-Context Integration](../08-cross-context-integration.md) の UI composition、Consumer-owned Port、Event-based Reaction を維持する。

## 8. 次に検証する問い

1. 各 Module の Public Domain / UseCase / Presentation 契約を、巨大 Barrel を作らずにどう宣言・保護するか。
2. Capability が Kernel UseCase を合成する実際の Vertical Slice はあるか。Read Port とどちらが自然か。
3. Capability が Kernel の Form / ViewModel / Presenter を参照する際、どこまでを stable API とするか。
4. Kernel → Kernel UseCase を原則回避に留めるか、限定条件または禁止ルールを設定するか。
5. モジュール境界の変更を複数 Team がレビューする場合、Ownership と契約テストをどう結びつけるか。

**本書は具体的な依存の新規許可・禁止や Rule / ESLint 変更を行わない。正式規則への反映はレビューと別の採用判断を必要とする。**
