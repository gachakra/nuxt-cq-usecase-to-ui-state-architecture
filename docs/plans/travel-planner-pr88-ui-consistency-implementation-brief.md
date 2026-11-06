# PR #88 — TravelPlanner UI Consistency 一時実装指示書

> **Status: Planned（実装前）**。これは[PR #88](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/88)だけの実装作業・受け入れ条件のための一時文書であり、Architecture Specification / Agent Rulesの正式なOwnerではない。
>
> 基準は[PR #77](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/77)をマージした後の`main`（本書作成時 `11f88de2c19d2493b997bfbc3b54292a5d8be890`）。着手時には最新main / PR HEADと関連Formal Ownerを改めて照合する。
>
> 実装順：**① Place List Empty State + Page Header / Action Area → ② Create / Edit Form Consistency → ③ Removal Focus → ④ Error / Retry / Loading Consistency**。4つとも既存PR #88で取り扱い、適切な粒度で実装・検証・レビューする。

## 1. 目的・運用・責務境界

既存のMichi / TravelPlannerのVisual Identityを維持し、同じ意味の操作・状態表示に一貫したDesign Vocabularyを使用する。見た目をそろえるために異なるApplication Meaningや保存・CQの契約を統合しない。

- **Design判断先行**：Design判断が未確定な本Taskでは、Designerが[DESIGN.md §11](../../DESIGN.md#11-design-evaluation-workflow)のObserve → Identify → Proposeを先に行う。実画面（可能ならDesktop/Mobile）、関連Rule、UI Inventory、Action Matrixを比較し、問題と根拠、変更案、代替案、未確認事項を整理する。Code上の事実・User-reportedな課題・実Browser観測・UX仮説を混同しない。
- **担当分担**：CoordinatorはDesignerの成果をDeveloperに引き継ぎ、ファイルOwner・順序・並列化を調整する。Designerは承認されたScopeのTemplate/CSS等を扱えるが、Form Behavior・Execution・Application Semanticsを独断変更しない。小さなStyle修正で必ず別Agentを増やす必要はない。独立Reviewerは先行Agentの結論を前提にせず対象HEADで検証する。
- **既存PRを継続**：本書も実装もPR #88で進める。既存Headブランチ名とTaskの名称が一致しなくても、名前のためにPRをClose / Recreateしない。新規PR/Branchを作るときは先にユーザーへ確認する。Mergeもユーザー判断を待つ。
- **Checkout**：実CheckoutのPreflight、未コミット差分・未追跡ファイル保護、Remote HEADと最新mainの安全な同期、統合後の変更済みRules再読は[Codex Orchestration](../agent/codex-orchestration.md)と[GitHub Operations](../agent/github-operations.md)に従う。共通調査はCoordinatorが再利用できるよう共有し、個々のCheckoutの安全を推測で済ませない。
- **Formal Owner**：[DESIGN.md](../../DESIGN.md)、[UI Audit](travel-planner-design-system-ui-audit.md)、[UI Composition Units](../architecture/10-ui-composition-units.md)、[Presentation Rules](../agent/presentation-rules.md)、[Architecture 04](../architecture/04-presentation-and-ui.md)、[AGENTS.md](../../AGENTS.md)と関連Agent Rules。本書と不一致があれば正本を優先し、未確定のArchitecture変更を先回りしない。

### Code-observed baseline（PR #77マージ後）

| 画面 / 単位 | 現状と論点 |
| --- | --- |
| Place List | `app/ui/pages/places/index.vue`の`isEmpty`はQuery成功かつ0件時。Empty文言は「登録された場所はまだありません。」のみ。既存のPlan ListへのLinkとRefreshがある |
| Plan List | 作成Link、Refresh、Home/Place ListとのNavigationと成功0件時のEmpty表示がある |
| Detail | Home / Plan List / Place ListへのNavigation、Edit / BudgetへのLink、Refresh、Visitの即時Command。Edit/BudgetのVisual Priorityは再評価候補 |
| Budget | DetailへのBack、Refreshと予算・見積のForm。失敗/Overlay関連の既存Focus制御がある |
| Create / Edit | 同じ意味の基本項目・Highlights・VisitがあるがForm DOM、Label/Spacing、Submitの位置が違う。Editの保存ButtonはFormの外で`form`属性によって送信する |
| UI Part / Overlay | `RemoveItemButton`は見た目・操作イベントのみ。未保存Form削除とDetail即時削除は親が所有。`LoadingOverlay`はModal / Inert / Focus復帰を担う |

これはコード観察であり、表示不具合やUX改善の効果が実測済みという意味ではない。適切な実Browser比較を経てデザインの採否を決める。

## 2. Slice 1 — Place List Empty State + Page Header / Action Area

### 2.1 Place ListのEmpty State

対象：`app/ui/pages/places/index.vue` と関連テスト。

- Query **成功かつ0件** のときだけEmptyを表示する。初回Pending、Error、成功データありをEmptyとして扱わない。Execution Stateから宣言的に導出し、表示用Flagを独立Refに二重管理しない。
- 何も表示されていない理由と、次に取れる**実在する操作**を簡潔に説明する。Place作成機能はまだ存在しないため、架空のCreate Place導線や登録機能を追加しない。
- 既存の「旅行プラン一覧へ」RouterLinkとRefreshの扱いを確認する。Empty内に追加Linkを置くか既存導線を案内するかは、重複、行動の優先度、Keyboard操作の観点からDesignerが選ぶ。
- QueryのKey、SSR / Hydration、Refreshの可否、失敗時のToastとRetryのSemanticsを変えない。文言はDomain/Place永続化の仕様を勝手に示唆しない。

**受け入れ条件**：成功0件・成功複数件・初回Pending・取得失敗とRetryで適切に表示が切り替わる。存在するRouteに操作でき、モバイル狭幅・Keyboardで案内が分かる。

### 2.2 Page Header / Action Area

対象：`app/ui/pages/travel-plans/index.vue`、`[id]/index.vue`、`[id]/budget.vue`、`app/ui/pages/places/index.vue`。Create / EditのHeaderは次Sliceで接続する。

1. **Action Matrixを作る**：Pageごとの目的、現在地・戻る／一覧へのNavigation、Primary / Secondary Action、Refresh、Disabled / Pendingを、実際の操作意味で整理する。リンクはNavigation、Buttonは実行操作とする。
2. **表示を比較**：Desktop/MobileでHeader、Navigation、Content、余白、Alignment、折返しを比較し、小さな共通CSSや局所修正で整える。意味の異なるActionを同じ位置や同じComponentに無理に収めない。
3. **Detailの判断点**：EditとBudgetが同じ強調度でよいか、User Taskに照らして判断し、必要な場合だけHierarchyを調整する。どちらが必ずPrimaryという結論を実画面評価前に固定しない。
4. **PR #77の合意を守る**：RouterLink semantics、淡い枠付き`ui-nav-link`、通常Navigationの装飾矢印なし、新規作成Linkの`＋`、Card内の「プランを開く ›」を維持する。RefreshをNavigationとして扱わない。
5. **Operationは維持**：LoadingOverlay、Refresh ButtonのPending/Busy、`aria-disabled`、フォーカス可能性、表示条件をUI都合で変えない。共通PageHeaderや新Variantを先行導入せず、複数画面で繰り返される安定責務が確認できた場合だけ検討する。

**受け入れ条件**：4画面で主/補助/戻る/Refreshの意味とPriorityが読み取れ、Desktop/Mobile、Keyboard、Focus-visible、Disabled/Pending、長いLabelと狭幅で見切れ・横Overflow・操作不能がない。画面遷移とCommand/Queryの実行契約は不変。

## 3. Slice 2 — Create / Edit Form Consistency

対象：`app/ui/pages/travel-plans/new.vue`、`app/ui/pages/travel-plans/[id]/edit.vue`と既存のVisit Input、Button / RemoveItemButton、および関連テスト。

- Plan名、行き先、出発日/帰着日、補足説明、Highlights、Visit、Submit/Backを比較し、**同じ意味のLabel・説明・Spacing・幅・Field Group・Action Area**をそろえる。Create特有とEdit特有の正当な違いは維持する。
- LabelとControl、Required、Help Text、Validation、Focus-visible、狭いViewportでの入力幅を確認する。HighlightとVisitの追加は既存Secondary Button、削除は44pxのRemoveItemButtonを維持する。
- CreateはForm内Submit、EditはForm外から`form="travel-plan-content-form"`でSubmitする点を確認する。DOMを強引に一致させず、Enter・Clickによる単一SubmitとDisabled/Busyを守る。
- Create/EditのVisitは未保存Form編集、DetailのVisitは即時Commandという違いを保持する。Create/Editの各UseCase、既存Date ordering・Validation・保存後Navigation・失敗時の入力保持・Place Retry・Trackingを変えない。
- `EditableItemList`、共通巨大Form Component、汎用Form State、Dirty/Cancel確認、永続Draftを今回の見た目統一のために追加しない。抽出する場合は実際の重複とOwnershipを根拠に最小限で提案する。

**受け入れ条件**：Create/Editで同じ意味のFieldとActionが一貫し、作成・更新がそれぞれ単一Commandで行われる。Validation、日付順序、Highlight/Visit追加削除、未保存入力保持、保存成功後の遷移、失敗とRetryがRegressionしない。

## 4. Slice 3 — Removal Focus（行削除後の継続操作）

[UI Audit §8.4](travel-planner-design-system-ui-audit.md#84-行削除後の-focus-継続後続-ux-候補)が先行検討。**まずBrowserで現行Focusを観測し、その結果に基づいて移動先Policyを決める**。対象はCreate/EditのHighlight、両Pageの未保存Visit、Detailの即時Visit削除。

- Keyboardで削除した後も操作を続けられるようにする。移動先は「次の行→前の行→追加操作」を候補とするが、先頭・中間・末尾・最後の1行と実DOMを見て採否を決める。Pointer操作での不要な強制Focusも避ける。
- Focus先・時機は**行を所有する親Page / Component**が決める。汎用`RemoveItemButton`にPlaceId / VisitId / Command / Form / Focus Policyを持たせない。
- Create/Editでは残存行と未保存Form値を保持する。Highlightのindex KeyによるDOM再利用・入力値移動のリスクを検証する。必要なDOM同期はVue/UIで扱うが、Execution Stateを別RefへMirrorしない。
- Detailでは削除失敗時に対象行を保持してRetry可能とする。成功時はCommand完了だけでFocusを移動せず、**必須Plan Query RefreshとLoadingOverlay解除後**に有効な移動先を確定する。Overlay自身のFocus復帰と競合させない。CommandExecutionのCompletion / Aggregate Pendingを変更しない。

**受け入れ条件**：Keyboardで先頭/中間/末尾/1件のみを削除し継続操作できる。値の保持と、Detailの削除成功/失敗・Query同期・Overlay解除の各時機を実Browserと適切なテストで確認する。未実施のScreen Reader音声等を検証済みとしない。

## 5. Slice 4 — Error / Retry / Loading Consistency

対象：Plan List / Detail / Budget / Place List / Create / Edit、必要ならHomeの回帰。

- 初回Pending、既存データありのRefresh、Query Error、Command Error、Retry中、成功復帰、Overlay終了の状態別UI Inventoryを作る。Inline Errorの役割、Error Toast、Retry/Refreshの発見性、成功時の表示解除とFocus復帰を横断比較する。
- Query / Commandの`data`・`error`・`status`・`isPending`から表示を導出し、重複Refで再管理しない。Query Key / Cache / SSR・HydrationやCommandのInvocation-specific Completion / Aggregate Pending / Error Instanceを変更しない。
- 既存の「Error Toast + 必要なInline Failure / Retry」を維持し、無用な二重Feedbackやデータの破棄を導入しない。Create/Editは失敗しても未保存Formを保持する。
- `LoadingOverlay`のNative Modal / Inert / Focus復帰、Reduced Motionの既存契約を維持する。Budgetに存在するFocus制御は参照可能だが、一律にコピーせず各PageのOperationとタイミングを検証する。
- Refresh、Retry、Save、RemoveのExecutionとPresentationのOwnershipを維持し、Generic FrameworkやStoreを増やさない。

**受け入れ条件**：初回/再取得/失敗/Retry/成功復帰/Command失敗で、誤ったEmpty表示、二重送信、残存する操作不能、失われるForm値、不適切なFocusがない。Recoveryを操作でき、状態ごとの観測とテスト結果を示せる。

## 6. 検証・成果物・進行管理

各Sliceごとに **Problem / User Impact / Design Decision / Alternatives / Architecture Implications / Implementation / Validation / Remaining Concerns** を簡潔に示す。実装に必要なファイルだけ変更し、意味のある単位でPR #88へCommitする。独立Reviewerは最終候補の最新HEADでレビューし、途中HEADのテスト結果を無条件に流用しない。

- **自動検証**：関連UI/SSR/Vitestを追加・修正。EmptyとErrorの分離、RouterLinkとAction、Create/Editの単一Submit、Highlight/Visit、行削除後Focus、Detail削除時のQuery Refresh、Loading/RetryのRegressionを対象にする。
- **Repository scripts**：`npm run format:indent:check`、`npm run typecheck`、`npm test`、`npm run build -- --dotenv .env.example`、`git diff --check`を変更Scopeと環境に応じて実行する。実行不能・未検証事項は理由を記録し、成功したことにしない。
- **実Browser**：可能ならDesktop（例1280px）/Mobile（例320px）、Keyboard Tab/Enter/Space、Focus-visible、Disabled、Pending、Error/Retry、長文、Overflow、Modal終了を確認する。観測しないUX効果や支援技術の検証完了を主張しない。
- **文書整合**：[UI Audit](travel-planner-design-system-ui-audit.md)のPlanned/Implemented、後続候補、実測と仮説を更新する。Designの一般規則やArchitectureのFormal Ownerを、必要なく新設・再配置しない。
- **最終報告**：4 Sliceごとに変更・テスト・Browser確認・未検証事項・Commit SHA・独立Reviewの結果を分けて記録する。Mergeはユーザー判断に委ねる。

## 7. 対象外と一時文書の扱い

PR #77で保存した新SVGの表示適用、地域・場所と画像の紐付け、Plan CoverやPlaceのDomain / HTTP契約、Place作成機能、Quick Create / Draft、App-wide Store、`EditableItemList`汎用化、Query/CommandExecution再設計、全面リデザインは今回の対象外とする。

本書はPR #88の実装のための**一時的な指示書**であり、実装前の仮説を確定済みContractとみなさない。完了後の記録整理は実装状況に合わせて判断し、未実装事項を実装済みと誤記しない。
