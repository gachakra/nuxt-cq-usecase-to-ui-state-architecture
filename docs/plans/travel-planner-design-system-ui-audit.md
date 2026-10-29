# TravelPlanner Design System — UI Audit / Improvement Plan

> **Status: Planned.** UI実装と実画面のBrowser監査は未着手。本書は [DESIGN.md](../../DESIGN.md) の設計判断を将来のUI改善へ引き継ぐ計画であり、Application Architectureの新たな正本ではない。

## 1. 目的と範囲

既存TravelPlannerのVisual Identityを維持し、Button/Linkの役割・優先順位・Placement、Page Header、Navigation、Create / Detail / Edit、FeedbackとRecoveryを一貫させる。

- 別途進行中の [Capability/Query #66](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/66)、Formatting #67、Agent Architecture #75/#76とは独立する。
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

**今回の文書PRでは、実際のUI実装、画面Browser Audit、共通Component APIの確定、Visual Identityの変更はしない。**
