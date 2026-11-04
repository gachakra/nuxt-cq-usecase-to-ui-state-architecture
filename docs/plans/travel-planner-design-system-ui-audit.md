# TravelPlanner Design System — UI Audit / Improvement Plan

> **PR #77 で Home・共通 Plan Card・Place Illustration を実装。後続の改善は計画段階。**
> 本書は [DESIGN.md](../../DESIGN.md) の設計判断を将来のUI改善へ引き継ぐ計画であり、Application Architectureの新たな正本ではない。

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

[DESIGN.mdのMermaid Navigation Map](../../DESIGN.md#8-実際の-user-journey-と非同期-ux)はこの **Code-observed baseline** とPR #77で実装したHomeの導線を図示する。矢印はNavigationとCommand成功時Navigationであり、Query Retry、失敗時の残留、未保存フォームの扱い、すべてのRoute/Edgeを表す完全なグラフではない。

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

**PR #77 の実装範囲**は Home の入口と実プラン表示、Plan List との Card 共通化、Place List の固定 Illustration、共通 UTC Formatter の復元。Quick Create と画像の永続化は後続の設計対象とする。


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

上表は PR #77 の改修前に確認した main の記録。Home の改修後の導線は [DESIGN.md の Navigation Map](../../DESIGN.md#コードで確認できる主要なpage-navigation) に示す。

## 8. 優先度付き修正候補（Planned）

P1/P2/P3は着手の優先順位であり、実測した不具合Severityではない。**この表全件をPR #77で実装しない。** Design Systemの一般RuleはDESIGN.mdがOwnerであり、ここは個別の改善Inventoryと判定過程を所有する。

| 優先 | 対象 | 修正案・観点 | Evidence | 主な境界 |
| --- | --- | --- | --- | --- |
| P1 | Home / Rename | 固定デモプランのRenameをHomeの中心から除く。UseCase自体は残す | Code-observed + User-reported | Designer / Page |
| P1 | Home / Create | 「新しいプランを作成」を視覚的PrimaryなLinkとして設置 | Proposal + User-reported | Designer / Navigation |
| P1 | Home / Illustration | 現在の山と太陽、色彩、Typography、背景を維持。Renameと表示が結合していれば最小分離 | Code-observed + User preference | Designer |
| P1 | Home / Continue | 一覧と同じ取得順の最大2件、共通 Card、全件一覧への導線 | User request / 実装済み | Home Query と Card の責務分離 |
| P1（次） | Detail / Actions | EditとBudgetの同強調LinkをAction Meaning / Priorityで比較 | Code-observed / UX未検証 | Designer |
| P2 | List / Create | Create Linkの視覚的優先度を検証 | Code-observed / UX未検証 | Designer |
| P2 | Page Header / Navigation | List/Detail/Budget/Place Listの戻りLink、主Action、Refreshの配置 | Code-observed / UX未検証 | Designer |
| P2 | Create / Edit | Formの幅・Label・Spacing・Submit/Back・Action Areaの一致 | Code-observed / UX未検証 | Designer。Form Lifecycleは別判断 |
| P2 | Error / Retry / Loading | Inline Error、共通Refresh、#72全画面Loading、Focus復元の一貫性 | Code-observed / Browser未検証 | Designer / Developer |
| P3 | Button / Link | Primary/Secondary、LinkとButtonの意味、Placementを共通化。新Variantは必要に応じて | Proposal | Designer |
| P3 | Place List / Empty | 次の操作への導線、空状態のメッセージとAction | Proposal | Designer |
| P3 | Mobile / Accessibility | 幅・折返し・Overflow・Focus・Keyboard・Contrast・Touch Target | Browser未検証 | Designer / Reviewer |
| P1 | Place Illustration | 清水寺・伏見稲荷大社・地中美術館の固定 SVG と未登録 ID 用の汎用 SVG | User request / 実装済み | UI 内の Place ID 対応 |

### 8.1 PR #77 で実装した範囲

- Home は固定デモの Rename UI を外し、山と太陽の CSS Illustration、Create Link、実プランのプレビューを配置した。
- Home は最大2件、Plan List は全件をそれぞれ取得順に表示する。同じカードが日程・目的地・状態・詳細へのリンクを描画する。
- Place List は Place ID から固定 Illustration を選ぶ。共通の `UtcMonthDayFormatter` は従来の UTC 月日表示として復元した。

[統合実装指示書](travel-planner-home-first-slice-implementation-brief.md) に Checkout Preflight、Query / Card / Illustration の責務、受け入れ条件を記載する。

### 8.2 未実装と後続判断

| 候補 | 検討条件 |
| --- | --- |
| Home のプレビュー選択 | 現行は開始日昇順、同日は ID 昇順の先頭2件を表示するため、終了済みの旅行も先頭に入る。既存の一覧結果から旅行中・今後のプランを優先する案では、SSR と hydration で共有する基準日・タイムゾーンと、該当件数が足りない場合の扱いを決める。下書きの優先は状態による別の選択基準として評価する。最近編集順には更新日時の契約が必要になる。 |
| Plan Card の画像の個別化 | プランを代表する Place ID を明示できる契約が成立した場合に、既存の Place Illustration を使う。自由入力の `destination` は照合キーに使わず、代表 Place がなければ汎用の風景を表示する。 |
| Home プレビューの取得量 | 現行の2件制限は表示に適用し、一覧 API の全件を取得する。件数増加で転送量や待ち時間が問題になった場合に、表示方針が確定した上でプレビュー用の Server 側 Limit / Order を検討する。 |

Quick Create（名前のみ・場所のみ）は、永続 Draft と Create Input、Destination と Visit の契約を別途設計する。Place 選択 UI への画像展開、ユーザー編集と永続化は具体的な利用場面が生じた時点で検討する。Page Header / Action Area の横断整合と Back / Cancel / Dirty、Toast / Modal は §4–5 の後続候補とする。
