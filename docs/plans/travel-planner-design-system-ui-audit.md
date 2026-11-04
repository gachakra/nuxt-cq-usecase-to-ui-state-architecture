# TravelPlanner Design System — UI Audit / Improvement Plan

> **Status: Planned.** UI実装と実画面のBrowser監査は未着手。本書は [DESIGN.md](../../DESIGN.md) の設計判断を将来のUI改善へ引き継ぐ計画であり、Application Architectureの新たな正本ではない。

## 1. 目的と範囲

既存TravelPlannerのVisual Identityを維持し、Button/Linkの役割・優先順位・Placement、Page Header、Navigation、Create / Detail / Edit、FeedbackとRecoveryを一貫させる。

- [#66](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/66) Budgeting、[#72](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72) Loading、[#83](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/83) Analytics Tracking、[#86](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/86) Agent Rulesはmainに反映済み。後続実装はこれらの契約を保持し、[#75](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/75) Compact Rootは保留（Rich Root継続）。
- Form/Edit Lifecycle、Modal/Toast Lifetime、Query Data Mutation、第2 Context/Eventは本PRで着手しない。UI Auditから具体的必要性が出た場合は、別途Architecture上の判断を求める。
- Design Systemは **Foundations / Components / Patterns / Evolution という設計上の視点**であり、実装ディレクトリ階層や大規模Component Libraryの先行整備を指示しない。UI CompositionのOwnerは [UI Composition Units](../architecture/10-ui-composition-units.md) である。

## 2. Code-observed baseline

2026-10-29 時点の main における静的なPage調査で確認できる主要な位置づけ:

| Page | 主な要素と導線 |
| --- | --- |
| Plan List | CreateへのLink、DetailへのLink、手動Refresh、Place ListへのLink |
| Create | 作成Form、追加/削除操作、Place取得Retry、Create成功→Detail、Back→Plan List |
| Detail | EditへのLink、手動Refresh、Visit関連操作、Back/Plan List、Place ListへのLink |
| Edit | 保存Form、Place/Plan取得Retry、Save成功→Detail、Back→Detail |
| Place List | 手動Refresh、Back→Plan List |

[DESIGN.mdのMermaid Navigation Map](../../DESIGN.md#8-実際の-user-journey-と非同期-ux)はこの **Code-observed baseline** を図示する。矢印はNavigationとCommand成功時Navigationであり、Query Retry、失敗時の残留、未保存フォームの扱い、すべてのRoute/Edgeを表す完全なグラフではない。

## 3. Auditの成果物

| 成果物 | 記録内容 |
| --- | --- |
| **UI Inventory** | 画面/Viewport、目的、既存の保護したいVisual Identity、Header/Content/Action Area、状態表示 |
| **Action Matrix** | Control/Label、Command等の実行かNavigationか、対象、視覚的Priority、配置、Disabled/Pending/Feedback、画面間の再利用 |
| **Journey Map** | Entry→操作→成功/失敗→Recovery/Back、Create→Detail→Edit→Detail、Place Listへの行き来 |
| **Findings + Evidence** | 実画面で再現した問題とコード上の仮説を区別し、利用者影響、Severity、代替案、Architecture影響を記録 |
| **最初の改善PR候補** | 1画面または1つの意味的に共通なUI Pattern、受け入れ条件と検証計画 |

Desktop/Mobile、狭いViewport、長文/Empty、Query初期取得・Refresh、Command Pending/Failure、Keyboard/Focus、Semantic HTML、Contrast、Overflowを必要に応じて確認。**Browserで実際に検証するまでは、UX改善効果や描画成功を実測済みと書かない。**

## 4. 初回Auditで比較する場所（不具合認定ではない）

1. **Create / Edit:** Form幅、Header、Section構造、Submit/Backの位置と強調度、追加・削除・RetryのPriority。似た内容だけでForm Componentを無理に統合しない。
2. **Plan List / Detail / Place List:** Page Header、現在地・戻り経路、作成/Edit/Refreshのグルーピング、Icon-only操作の意味。
3. **Button / Link:** Action MeaningとVisual Priorityを分ける。強調されたCreate LinkをCommand Buttonへ変更しない。Primary/Secondary以外のVariantは必要性が確認された場合だけ導入する。
4. **Recovery / Form lifecycle:** BackとCancelの違い、未保存変更、入力保持、RetryとNavigation。Dirty・Confirm・Form Replacement等の新たな契約は別途設計する。
5. **Accessibility:** Focus、Keyboard、Touch Target、Responsiveでの優先Actionの発見性。

## 5. 後続の小さな実装Slice

**候補A — Page Header / Navigation整合:** List / Detail / Place Listの不整合が確認できれば、Route semanticsを保ったまま主Action・補助操作の位置とHierarchyを揃える。

**候補B — Create / Edit Action Area整合:** Form FooterやButtonのPlacementを共通の意味に沿って整理する。CommandExecutionやForm保存契約を一貫性の名目で変更しない。

**候補C — 必要最小限のComponent / Token:** 複数画面の安定した反復から抽出する。新Variantや大規模デザインシステムを先に作らない。

A/Bの優先順位は実BrowserのAudit後に判断する。各PRでProblem、User Impact、Decision、Alternatives、Architecture Implications、Verification、残る問題を報告する。Visual Identityの維持、UI Composition契約、Query/Command Semantics、Accessibilityは必須のReview観点。

## 6. 外部参考とOwnership

[DESIGN.md §7](../../DESIGN.md#7-参考資料とその利用方針) を参考資料の案内先とする。Pencil & Paperを主参考に、必要な場面だけAtlassian、Carbon Button、Primer Product UI、GOV.UK Patternsを選ぶ。外部Design SystemのAppearanceや大規模コンポーネント構造をそのまま移植しない。

**PR #77のScope:** この文書更新後、最初のHome Vertical Sliceを同じPRで実装・Browser検証する方向。現在のHEADは文書のみで、UI実装・Browser Auditは未実施。全面改修、Quick Create、Place画像のSeed/DB実装は含めない。


## 7. 2026-11-04 現行mainとのCode Audit差分

2026-10-29の§2は**歴史的なCode-observed baseline**として保持し、最新状況はここへ追記する。GitHubで現行mainのPage/Componentを確認したが、実Browserの描画・操作は未検証。観測（Code-observed）、ユーザー報告（User-reported）、UX仮説（Proposal / Browser-unverified）を区別する。

| 対象 | Code-observedな変化・状態 | 留意点 |
| --- | --- | --- |
| Home | 固定Demo Planの取得・Rename Form・保存が「次の旅」の中心。山/太陽のCSS IllustrationはTravelPlanCard内 | 「新規作成と混同する」はUser-reported。画像の雰囲気・CSS Illustrationを維持 |
| List | Create/Detail/Place ListへのLink、共通Refresh、Place List LinkのAnalytics Tracking | 主要Create Actionの強調はBrowser未確認 |
| Create | Visit編集とTracking、成功時DetailへNavigation | Quick Createの契約は未実装 |
| Detail | EditとBudgetへの2つの強調Link、共通Refresh、Visit操作 | 同じ強調が妥当かBrowserで確認 |
| Edit | Createと異なるForm配置・Action Area、保存後Detailへ移動 | Back / Cancel / Dirty等を無断で変更しない |
| Place List | 閲覧・Refresh・Plan ListへBack、Analytics Tracking | Place-first Createは未実装 |
| Budget（追加対象） | #66の見積/予算Page、DetailへのBack、CRUD/Refresh | Inventory / Action Matrix / Flow Auditへ追加 |
| Loading | #72のNative Modal Dialog / inert / Focus制御 | Browserで操作停止・Focus復帰を確認。Execution semanticsを変更しない |

§2のMermaidは古いBaselineであり、**現行Detail → Budget → DetailのEdgeが未記載**。Home→Create/Listの案は実装後の提案Flowと区別する。最新mainをPR Branchに統合しBrowser確認した後、図・Code-observed説明を同期する。

## 8. 優先度付き修正候補（Planned）

P1/P2/P3は着手の優先順位であり、実測した不具合Severityではない。**この表全件をPR #77で実装しない。** Design Systemの一般RuleはDESIGN.mdがOwnerであり、ここは個別の改善Inventoryと判定過程を所有する。

| 優先 | 対象 | 修正案・観点 | Evidence | 主な境界 |
| --- | --- | --- | --- | --- |
| P1 | Home / Rename | 固定デモプランのRenameをHomeの中心から除く。UseCase自体は残す | Code-observed + User-reported | Designer / Page |
| P1 | Home / Create | 「新しいプランを作成」を視覚的PrimaryなLinkとして設置 | Proposal + User-reported | Designer / Navigation |
| P1 | Home / Illustration | 現在の山と太陽、色彩、Typography、背景を維持。Renameと表示が結合していれば最小分離 | Code-observed + User preference | Designer |
| P1 | Home / Continue | 「旅のつづき」などの情報配置とListへの導線。固定Demoを「最近のプラン」と偽らない | Proposal | Designer / Query追加は別協議 |
| P1（次） | Detail / Actions | EditとBudgetの同強調LinkをAction Meaning / Priorityで比較 | Code-observed / UX未検証 | Designer |
| P2 | List / Create | Create Linkの視覚的優先度を検証 | Code-observed / UX未検証 | Designer |
| P2 | Page Header / Navigation | List/Detail/Budget/Place Listの戻りLink、主Action、Refreshの配置 | Code-observed / UX未検証 | Designer |
| P2 | Create / Edit | Formの幅・Label・Spacing・Submit/Back・Action Areaの一致 | Code-observed / UX未検証 | Designer。Form Lifecycleは別判断 |
| P2 | Error / Retry / Loading | Inline Error、共通Refresh、#72全画面Loading、Focus復元の一貫性 | Code-observed / Browser未検証 | Designer / Developer |
| P3 | Button / Link | Primary/Secondary、LinkとButtonの意味、Placementを共通化。新Variantは必要に応じて | Proposal | Designer |
| P3 | Place List / Empty | 次の操作への導線、空状態のメッセージとAction | Proposal | Designer |
| P3 | Mobile / Accessibility | 幅・折返し・Overflow・Focus・Keyboard・Contrast・Touch Target | Browser未検証 | Designer / Reviewer |
| 後続別Slice | Place Illustration | 現行スタイルのIllustrationをPlaceごとにSeedで事前準備。**編集不可・決定的に自動選択**。AI生成・外部写真API・ランダム選択不要 | User design direction / 未実装 | DBにKeyを持つかUIマップに持つかは未決 |

### 8.1 最初のSlice: Home Entry Point

**今回#77内で最初に実装する候補はHomeの4項目だけ。** Homeを「新しい旅を始める」「既存の旅へ戻る」入口へ整理する。現行Hero / Illustrationは変えず、新規作成は既存Create PageへのRouterLink、既存プランはListへの明確なNavigationとする。不要なHome固有Rename Command / Queryを整理しても、Domain / Rename UseCase / API自体は削除しない。実一覧Previewの新しいQueryは今回の必須範囲としない。

**受け入れ条件（Browser検証前の案）:** Create/Listへの入口が明瞭、既存RenameとCreateを誤認しない、CSS Illustrationを保持、Link Semanticsを保つ、Desktop/MobileでOverflowしない、Keyboard/Focusが適切、不要なDemo QueryのLoadingがNavigationを妨げない、CQ Execution・Analytics Tracking・Loadingの既存契約を損なわない。Browser確認事項と未検証項目を分けて報告する。

### 8.2 Designerの実装開始前Preflight

1. **最初にRemote mainとPR #77 Head・Checkoutの状態を確認し、許可済みのDesigner `update-branch`で`main → #77`の取り込みを完了する。** PRをmainへマージする操作ではない。Workflow成功だけでなく、Remote HEAD更新とLocal Checkoutの安全な同期を確認。既存の未公開変更を保護し、Conflict時に無断Force Push/Hard Reset/Rebaseを使わない。
2. **同期後の最新Documentを再読**：`AGENTS.md`、`DESIGN.md`、本計画、`docs/architecture/04-presentation-and-ui.md`、`docs/architecture/10-ui-composition-units.md`、`docs/agent/presentation-rules.md`、`docs/agent/codex-orchestration.md`、`docs/agent/github-operations.md`および必要なArchitecture/Coding Rules。以前の会話や古いBranchで読んだ内容を最新とみなさない。Rich Root継続、Compact Root #75は進めない。
3. 新しいHEADのHome/List/Create/Detail/Edit/Budget/Place List、CSS・Testsを確認し、**そこからUI実装を開始**。実`.env`・Secretsを読まず、必要なら`.env.example`と公開Configのみ確認。
4. DesignerはUX、Vue Template/Style、Semantic HTML等を担当。Application Behavior、UseCase/Execution、Form/Validation、Tracking、Server/DBに変更が必要ならDeveloper / Primary Application Architectへ返す。許可されたGitHub Scopeで変更し、最終HEADをBrowserと独立Reviewerで検証、**自動Mergeしない**。

### 8.3 分離して扱う判断

Quick Create（名前のみ/Placeのみ）はDraftの不変条件とCreate Input契約、Place-firstのDestination対Visitの意味、Homeの実Plan一覧PreviewはQuery/Sorting/SSRの設計を必要とする。Place IllustrationのSeedとDB/Domain参照も別Slice。Back/CancelやDirty、Toast/Modalの意味を見た目の統一だけで変更しない。
