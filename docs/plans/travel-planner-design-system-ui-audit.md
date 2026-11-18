# TravelPlanner Design System — UI Audit / Improvement Plan

> **PR #77 で Home・共通 Plan Card・Place Illustration、項目削除 Part と内部 Navigation の統一を実装。PR #88 の採用判断と適用範囲は §9 に記録する。**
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

**PR #77 の実装範囲**は Home の入口と実プラン表示、Plan List との Card 共通化、Place List の固定 Illustration、共通 UTC Formatter の復元、項目削除 Part と内部 Navigation の統一。Quick Create と画像の個別化・永続化は後続の設計対象とする。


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

以下の Evidence は PR #77 当時の整理である。PR #88 で比較・採用・適用した範囲は §9 を参照する。

| 優先 | 対象 | 修正案・観点 | Evidence | 主な境界 |
| --- | --- | --- | --- | --- |
| P1 | Home / Rename | 固定デモプランのRenameをHomeの中心から除く。UseCase自体は残す | Code-observed + User-reported | Designer / Page |
| P1 | Home / Create | 「新しいプランを作成」を視覚的PrimaryなLinkとして設置 | Proposal + User-reported | Designer / Navigation |
| P1 | Home / Illustration | 現在の山と太陽、色彩、Typography、背景を維持。Renameと表示が結合していれば最小分離 | Code-observed + User preference | Designer |
| P1 | Home / Continue | 日本時間で旅行中、これからの順に最大3件表示。共通 Card と全件一覧への導線 | User request / 実装済み | Home Query と Card の責務分離 |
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
- Home は日本時間で旅行中のプランを終了日順に、これからのプランを開始日順に、合わせて最大3件表示する。Plan List は全件を取得順に表示する。同じカードが日程・目的地・状態・詳細へのリンクを描画する。
- Place List は Place ID から固定 Illustration を選ぶ。共通の `UtcMonthDayFormatter` は従来の UTC 月日表示として復元した。
- Create / Edit のハイライト、未保存の Visit 入力、Detail の Visit 削除は `RemoveItemButton` を使う。薄い丸枠の × と44px の操作領域を共通化し、対象 label と処理は各 caller が所有する。
- 内部 Navigation の `ui-nav-link` は行き先のラベルで表し、新規プラン作成への Link にだけ ＋ を添える。Card の「プランを開く ›」と項目追加の Secondary Button を使う。

[統合実装指示書](travel-planner-home-first-slice-implementation-brief.md) に Checkout Preflight、Query / Card / Illustration の責務、受け入れ条件を記載する。

### 8.2 未実装と後続判断

| 候補 | 検討条件 |
| --- | --- |
| 終了日未設定の Draft | 日程未確定の Draft を認める契約が成立した場合に、「日程未確定」を旅行中・これからのプランの後に置く。Home の表示枠に空きがあれば表示し、カードには「終了日未定」等を示す。 |
| Plan Card の画像の個別化 | §8.3 の UI の安定選択と明示的な代表画像契約を比較し、後続タスクで採用を判断する。 |
| Home プレビューの取得量 | 現行の3件制限は表示に適用し、一覧 API の全件を取得する。件数増加で転送量や待ち時間が問題になった場合に、表示方針が確定した上でプレビュー用の Server 側 Limit / Order を検討する。 |
| 行削除後の Focus 継続 | Create / Edit のハイライト・未保存 Visit、Detail の即時 Visit 削除を対象に、§8.4 の後続 UX 候補を検討する。 |

Quick Create（名前のみ・場所のみ）は、永続 Draft と Create Input、Destination と Visit の契約を別途設計する。Place 選択 UI への画像展開、ユーザー編集と永続化は具体的な利用場面が生じた時点で検討する。Page Header / Action Area の横断整合と Back / Cancel / Dirty、Toast / Modal は §4–5 の後続候補とする。

### 8.3 Plan Card の画像の個別化に向けた比較

現在の Plan Card は汎用の風景を表示する。次の案は後続タスクの検討対象とし、本 Slice の画像 Asset・選択処理・Domain・HTTP 契約には追加しない。

| 案 | 意味と Ownership | SSR / hydration と採用条件 |
| --- | --- | --- |
| A — Plan ID による UI の安定選択 | UI が Plan ID から固定の中立的な風景を選ぶ。旅先の写真や Place の指定を意味しない。Domain / HTTP への画像情報追加を要さない。 | 同じ ID と Asset 集合から server / browser が常に同じ画像を選ぶ。再読込や再訪で画像が変わらない規則と、未登録 ID の fallback を検証する。目的地を示さずカードを見分けやすくしたい場合の候補。 |
| B — 代表 Place ID / Cover Image ID の明示契約 | プランを代表する場所または画像を明示する。選択権限、Owner、欠落・削除時の fallback、保存の必要性を定め、必要な Application / Transport 契約を設計する。 | SSR が検証済みの同じ参照を payload に渡し、browser でも対応する画像を使う。利用者が選んだ代表画像や旅先の意味を表したい場合の候補。 |

両案とも自由入力の `destination` から Place ID を推測しない。実行時のランダム選択や外部画像生成を使わず、現在の Visual Identity と画像の代替テキストの役割を検証する。

A 案は有限の画像候補を使うため、複数の Plan が同じ画像を使う場合もある。候補 Asset を追加・削除するときに既存 Plan の画像を維持するか、選択規則や Version の方針を決める。

### 8.4 行削除後の Focus 継続（後続 UX 候補）

[Design Architect Review](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/77#pullrequestreview-5796919506) で、行削除後に Focus を移す処理がなく、Keyboard 操作の位置が不安定になる可能性が挙げられた。PR #77 の Part 化による新規 Regression とは扱わず、同 PR では実装しなかった。以下は採用前の受け入れ条件案として残し、PR #88 の Browser 観測に基づく採用 Policy と適用範囲は §9.3 を参照する。

対象は Create / Edit のハイライトと未保存 Visit、Detail の即時 Visit 削除。行や操作を所有する親 Page / Component が次の操作先を選び、必要な非同期処理は Page / PageModel と調整する。`RemoveItemButton` に削除対象・保存方式に依存する Focus Policy や Domain / Execution 処理を持たせない。現行の UI 分類、Form 保存、Command completion と必須 Query refresh の契約を維持する。

後続タスクの受け入れ条件案:

- 先頭・中間・末尾・最後の1行を削除した場合に、親が選んだ次の操作先で Keyboard 操作を続けられる。残る行の値と未保存入力を保持する。
- Detail の削除失敗時は対象行を保持し、再試行を続けられる。成功時は Command 完了だけで Focus を移さず、必須 Query refresh と Overlay 解除後に有効な移動先を確認する。
- 各対象を実 Browser / Keyboard で検証し、Focus の移動先と時機、未保存入力の保持、成功・失敗時の継続操作を確認してから Policy を採用する。

## 9. PR #88 の UI Consistency

PR #88 は既存の Visual Identity と操作契約を維持し、Place List の Empty State / Page Header、Create / Edit、行削除後の Focus、Error / Retry / Loading の順に扱う。各 Slice の実装結果と後続判断を区別し、SHA ごとの自動検証・Browser 確認結果は PR Conversation に記録する。

### 9.1 Slice 1 — Place List Empty State / Page Header

Designer が Desktop 1280px / Mobile 320px の現行画面を比較し、Coordinator が次の案を採用した。下表の観測は改修前の実 Browser 評価であり、利用者テストによる効果測定ではない。

| 対象 | 観測した問題・利用者への影響 | 採用した Design と実装 |
| --- | --- | --- |
| Detail | 外側と Content の二重 Padding で狭幅の Header が縮み、Title が不自然に折り返す | 外側の重複した面・Padding だけを外す。Content の境界と単一 Overlay を維持する |
| Place List | 説明と Refresh の横並びで、320px では説明の幅が狭くなる | Header の折返しで説明の幅を確保し、DOM と Keyboard の順序を維持する |
| Plan List / Detail / Budget / Place List | Heading、Navigation、Content の間隔が異なり、関連操作を探す位置が変わる | 既存画面内の余白と Heading の表現をそろえる。新しい PageHeader や Button Variant は導入しない |
| Place List の成功0件 | 空の理由と続けられる操作が文言から分かりにくい | 「表示できる場所はありません」と表示し、右上の Refresh と上の「旅行プラン一覧へ」を案内する。Empty 内に重複 Link や存在しない Place 作成操作を置かない |

**Action Matrix と判断理由：**

| Page | Navigation | 実行操作と Priority |
| --- | --- | --- |
| Plan List | Home / Place List、Primary な新規プラン作成 Link | 右上の Refresh Button。新規作成 Link を Command に置換しない |
| Detail | Home / Plan List / Place List、Edit / Budget | Edit と Budget は同じ淡い枠付き Link を維持する。どちらかを Primary に上げる根拠がなく、Refresh と Visit Command はそれぞれの実行操作として保つ |
| Budget | Detail へ戻る Link | 右上の Refresh、各 Form の保存・追加・削除を維持する |
| Place List | 既存の「旅行プラン一覧へ」Link | 右上の Refresh を平常時の更新と失敗時の再試行に使う。Empty はこの2つの実在する操作を案内する |

代替案として、Empty 内の追加 Link、Edit / Budget の一方の強調、共通 PageHeader の先行導入を比較した。導線の重複、タスクの優先度に関する根拠不足、各 Page の異なる責務を理由に採用しなかった。場所の0件を永続化仕様や登録機能の不存在によるものとは断定しない。

**維持した境界：** Empty は Query 成功かつ0件だけとし、初回 Pending、Error、再試行中、成功データありと分ける。4 Page の script、Query Key / SSR / Hydration、Refresh の guard / Busy、Error Toast、Overlay の範囲と Focus 復帰、Link / Button の意味は変更しない。画面幅・描画・Keyboard は Browser、状態遷移・SSR の Empty と Error の分離・既存の操作抑止は関連テストでそれぞれ確認する。

Designer が参照した [Pencil & Paper の Empty States](https://www.pencilandpaper.io/articles/empty-states)、[Navigation Assessment](https://www.pencilandpaper.io/articles/navigation-assessment-framework)、[Carbon Button](https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines) は、空状態での次操作、利用者タスク、Link と実行操作の区別を比較する根拠として使った。各 System の外観、Variant、Primary 数のルールや大規模な Navigation 構造は移植していない。

Designer は改修後の production build を Chrome の 1280×900 / 320×820 で確認した。4 Page の Header / Action、現行の長い Label、横 Overflow がないことと44px の Refresh を観測した。Place List は Source を変えない応答 Fixture を使い、SPA 初回 Pending、成功0件・複数件、503 の Toast / Inline、Keyboard Retry 後の成功復帰、Overlay 解除と Refresh への Focus 復帰を確認した。Detail → Budget と Place List → Plan List の Keyboard Navigation も確認した。

この実 Browser 確認は Reduced Motion 有効下で行った。初回 SSR Pending、全 Page の全状態横断、人工的に延長した Label、Zoom、Screen Reader 音声、通常 Motion は未確認である。SSR の snapshot 描画テストと実 Browser の初回 SSR 観測は区別する。

Create / Edit の Form 整合、§8.4 の Removal Focus、Error / Retry / Loading の横断整合はそれぞれ Slice 2–4 で扱い、Slice 1 の適用範囲には含めない。Screen Reader の音声や実利用者による Usability は、実施していない限り検証済みとしない。

### 9.2 Slice 2 — Create / Edit Form Consistency

Designer の先行比較で、Create / Edit の Page 幅、Field の余白・Label、ハイライトの見出しと入力の関係、保存 Action の区切りが異なっていた。既存の Input、淡い Navigation、Cream / Moss の表現を維持し、同じ意味の入力を次の範囲でそろえた。

| 対象 | 採用した Design と実装 | 維持する差異・境界 |
| --- | --- | --- |
| Page / Field | Slice 1 と同じ Page 幅・Content 余白、Label の強調、入力間隔、入力面・枠・Focus 表示を使う | 取得済み Plan を編集する Edit と blank Form から作成する Create の lifecycle は別に保つ |
| 日程 | 出発日・帰着日の2列配置を狭幅では1列にし、Field の幅を確保する | `required`、`v-model`、日付順序を調整する change handler は変更しない |
| ハイライト | 両 Page を fieldset / legend の「旅のハイライト」で Group 化し、Edit の「ハイライト N」Label も可視にする | for / id、未保存入力、Secondary の追加と44px の削除操作を維持する |
| 保存 Action | Create の保存周囲にも区切りを設け、Edit の Action Area と同じ余白の意味を与える | Create は Form 内の Submit、Edit は Form 外の `form="travel-plan-content-form"` による Submit とする |
| Mobile の項目領域 | ハイライトと Visit 入力の Padding を狭幅でそろえる | Visit Input 本体を変更せず、Create / Edit の未保存編集と Detail の即時 Command を統合しない |

DOM を完全に一致させる案や共通巨大 Form Component の導入は採用しなかった。Field の wrapper と局所 Style で整合でき、取得状態、保存先、Description を空欄で保存する場合の説明など、Page ごとに必要な意味を維持できるためである。Field の Label 文言・説明・関連付けと入力順を保ち、保存・Validation・Place Retry・Tracking・Navigation の script は変更しない。

関連テストでは Label と Control の関連、Highlight の legend、Create 内 / Edit 外の Native Form owner、Native Click による単一 Command と Pending 中の再 Submit 抑止を確認する。Keyboard による暗黙 Submit の成立は、DOM fixture の keydown だけで検証済みとせず、production build の実 Browser で確認する。日付、Highlight / Visit、入力保持、保存失敗 / Retry の既存回帰も維持する。

Designer は production build の Chrome 1280×900 / 320×820 で両 Page の Field / Highlight / Visit / Footer と横 Overflow がないことを確認した。日付は Desktop 2列 / Mobile 1列となり、同じ Label と Focus 表示を保つ。Place 取得503からの Retry でも、両 Page の Title / Destination / 日付 / Description の未保存入力を保持した。

入力欄からの Enter は Create の POST / Edit の PUT を各1回、Edit の Form 外 Submit に Tab → Enter した場合は PUT を1回、Create の Click と Visit を含む一括保存では POST を1回発行した。UI の成功後 Detail 遷移と、Source を変更しない Proxy の Method / Path 記録から4操作・4保存 Request を確認した。Screen Reader 音声、Zoom、実 Browser の Command failure と初回 SSR Pending はこの確認には含めず、状態横断は Slice 4 で扱う。

§8.4 の行削除後の Focus Policy は Slice 3 の対象であり、この Form 表現の整合では実装していない。Error / Retry / Loading の全状態横断は Slice 4 として区別する。

### 9.3 Slice 3 — Removal Focus

Designer が Slice 2 の production で観測したところ、Create の中間 Highlight は index-key による同じ DOM への Focus を保つ一方、末尾 / 最後の Highlight・Visit は削除後に BODY へ移った。Detail の削除成功は DELETE → Find 成功後に BODY、削除失敗は対象行と Overlay の trigger 復帰を保ち、Find 失敗では選択不能のまま BODY へ移った。これらを起点に、Keyboard 相当の削除だけに次の Policy を採用した。

| 所有する親 | 同期と移動先 | 維持する境界 |
| --- | --- | --- |
| Create / Edit の Highlight | DOM 同期後、次の enabled Remove → 前の enabled Remove → 最後の行なら enabled Add | Form 値を移し替えず、保存・通信を追加しない |
| Create / Edit の Visit Input | 次の enabled Remove → 前の enabled Remove。0行なら実候補のある enabled Select、候補0件なら同じ領域の見出し | 未保存 Form の編集だけを親へ返す。取得失敗の Retry は引き続き Page が所有する |
| Detail の Visits | 必須 Find と全 Pending / Overlay / DOM 同期後、次の enabled Remove → 前の enabled Remove | void Command の戻り値で成功を推測せず、既存 completion watcher / Toast / 必須 refresh を維持する |
| Detail で0行になった場合 | 実候補のある enabled Select、候補取得失敗なら既存候補 Retry、成功0候補なら既存 Visits 見出し | 候補の回復先を無関係な Plan Refresh にしない。見出しは `tabindex="-1"` で Tab 順に追加しない |
| Detail の Find failure | Page が所有する既存 Plan Refresh | 削除失敗で行が残る場合は、既存 Overlay の trigger 復帰を上書きしない |

`RemoveItemButton` は元の native click event を透過するだけとし、対象 ID・入力手段・Domain / Form / Command / Focus Policy を持たない。単一 event の detail と pointerType の判定は UI の pure helper が担い、mouse / touch / pen 等の非空 pointerType を detail=0 でも除外する。AT / programmatic click も Keyboard 相当となり得るため、物理 Keyboard の使用を証明するものとは扱わない。親は削除元に実際の Focus があることも確認する。

親の local Focus intent は起点 DOM と前後の行順だけを持ち、Execution の pending / status / error を mirror しない。同じ削除の Find / Pending を待つ間は意図を保つが、離脱、新たな削除、別 Control への Focus 移動があれば古い操作で奪わない。Pointer 操作では利用者の Focus を尊重する。PageModel が必須 refresh と通知を、LoadingOverlay が open / close / inert と元の Focus 復帰を引き続き所有する。

production Chrome の遅延削除では、Find 完了、DOM 同期、native `close` 通知の後にも、閉じた自 Overlay の dialog に一時的に Focus が残った。Detail は `interactionReleased` を待ち、`ownsReleasedModalFocus()` で判定時点の自 dialog との一致を確認して次の操作先へ進む。別 Control や別 dialog へ移った場合はその Focus を保つ。Overlay が伝えるのは解除時機と現在の Focus の位置であり、移動先の Policy は行を所有する親に置く。

先頭 / 中間 / 末尾 / 唯一行と残存値、入力手段、操作可否、遅延 Command / Find、削除失敗、Find failure、候補 error / 0、再 Pending、unmount と別 Focus は UI テストで組み合わせを確認する。最終候補の独立 Review と実 Browser 観測の結果は対象 SHA とともに PR Conversation に残す。局所 Retry 自体の完了後 Focus と Error / Loading の横断整合は Slice 4 の対象として区別する。

### 9.4 Slice 4 — Error / Retry / Loading Consistency

取得失敗の通知は Error Toast、表示を復旧するための操作は Inline Error の案内と既存の Refresh / Retry が担う。Command の失敗は Error Toast で伝え、入力や同じ操作から再開できる状態を保つ。初回取得と再取得は対象の Execution State から表示し、成功0件と未取得・失敗を区別する。

| 画面 | Query の復旧経路 | 既存の操作と入力の扱い |
| --- | --- | --- |
| Plan List / Place List | Inline Error が右上の Refresh を案内 | 平常時と再試行で同じ Button を使用。成功0件の表示とは分ける |
| Detail | Plan は右上の Refresh、候補 Place は訪問予定内の Retry | Plan と Place は別々に復旧。Visit Command 成功後の必須 Plan 再取得は継続する |
| Budget | Inline Error が右上の Refresh を案内 | 編集中の見積・上限の入力を保持。Command の成否に応じた既存の Focus 制御を維持する |
| Create | 候補 Place の Inline Error 内に Retry | 入力を保持して候補だけを再取得する。保存失敗でも入力を維持する |
| Edit | Plan 初回取得と候補 Place の失敗それぞれに Retry | Plan の取得で編集を開始し、候補 Retry で編集途中の Plan を再初期化しない |

Designer は、Create と Detail で候補 Place の再試行が成功すると起点が消え、Focus が BODY に残ることを実 Browser で確認した。Create では再失敗でも、元の DOM が消えて再描画された Retry に Focus が戻らなかった。Edit も Plan と候補 Place の Inline Error が復旧時に消える構造を持つ。Plan List / Budget の右上 Refresh は同じ Button が残り、復旧後も Focus を保った。この差に合わせ、常設 Refresh は維持し、消える局所 Retry にだけ継続先を与える。

| 局所 Retry | 成功時の Keyboard Focus |
| --- | --- |
| Create / Edit / Detail の候補 Place | 実候補のある操作可能な Select。操作できる候補がなければ訪問予定の見出し |
| Edit の Plan 初回取得 | プラン名の入力 |
| Edit の候補 Place が復旧し、Plan は失敗中 | 訪問予定の入力がまだ表示できないため、既存の Plan Retry |

再失敗時に起点が再描画される場合は、同じ意味の Retry を継続先とする。Page / Component が各操作の起点と移動先を持ち、全 Pending・Overlay の解除と DOM 同期後に有効な対象へ移す。Pointer 操作や別 Control へ移った利用者の Focus は尊重する。解除と DOM 同期を待つ部分は局所 Retry の UI helper が担い、取得する対象・再試行の可否・移動先は呼出元が決める。Query の key、初回取得、SSR / Hydration、Command の実行・完了、既存 Form の初期化と保存の契約は変更しない。

Detail の候補0件は「追加できる場所はありません。」と表示する。候補0件だけでは全登録場所が既に追加済みか判定できないためである。Error Toast の Close は既存のライブラリと閉じる操作を保ち、44px の操作領域と Moss の Keyboard Focus を与える。通知の表示位置や寿命は維持し、狭幅で複数の通知が重なる場合の扱いは §9.8 の後続評価対象とする。

復旧時の操作先・再失敗・未保存入力・Pointer・読み込み中の操作抑止を関連テストと実 Browser で確認する。SSR 描画、production Browser の観測、支援技術の音声や実機入力の未確認事項は区別し、実行結果は対象 SHA とともに PR Conversation に記録する。

本 PR では、保存済み SVG の画面適用、地域・場所との関連付け、Domain / HTTP 契約、Place 作成、Quick Create / Draft は扱わない。

### 9.5 Slice 5 — Navigation / Cancel / Typography

利用者から、詳細の右上から編集を開いたあと、未保存のまま戻る操作を左上で探す必要があるという指摘があった。変更前の production Chrome（1280px / 320px）では、詳細の編集 Link と編集の戻る Link の位置が離れ、作成・編集の Form 末尾にはキャンセルがなかった。320px の詳細上部では3本の Link が2行に折り返した。Header メニューは13.44pxで、対象6画面の汎用 H1 は Desktop 44.8px、320px で30.4pxだった。

| 対象 | 採用した設計 | 比較した代替と理由 |
| --- | --- | --- |
| 全体 Navigation | Home / Plan List / Place List は共通 Header に集約する。Detail 本文の一覧 Link も撤去する | 初回 Slice 5 の Detail 本文にも一覧 Link があり、実画面で Header と重複していたため一本化した |
| Budget の関連画面 | カード内の見出し付近に「プラン詳細」を置き、同じ Plan ID の Detail へ移動する | 行き先を示す Link なら、予算へ直接アクセスした場合にも操作の意味が通じる |
| 場所一覧の成功0件 | 重複する上部 Link を除き、実在する Header の「旅行プラン一覧」と右上の更新を案内 | 空状態に同じ Link を足す案も比較した。短い画面では Header の操作を案内すれば次の行動を示せる |
| 新規作成・編集 | 見出し付近と Form 末尾で「作成をやめる」「編集をやめる」に統一し、末尾には Primary の作成・保存を隣に置く | 括弧付きの行き先はラベルを長くし、「破棄する」はプラン自体の削除と紛らわしい。上下配置は長い Form の両端から中止できるよう維持する |
| Typography | Header メニューは1rem。6画面の汎用 H1 は24〜36px。Home Hero と詳細のプラン名は維持 | 詳細のプラン名を H1 に昇格すると未取得・失敗時の見出しと既存の階層を組み直す必要がある。今回は汎用見出しの強さだけを調整する |

Header の現在位置表示、44px の操作領域、Focus 表示、折返しを保つ。関連画面への移動と作成・編集の中止は RouterLink を使う。
中止は Create から Plan List、Edit から同じ ID の Detail へ移動し、作成・更新を送信しない。
上下の中止 Link と Budget の「プラン詳細」は既存 LoadingOverlay の操作制限内に置く。
Create の Form 内 Submit、Edit の `form` 属性による Form 外 Submit、入力検証、保存失敗時の入力保持、成功後の遷移は維持する。

作成・保存を主操作として区別する判断には [GOV.UK Button](https://design-system.service.gov.uk/components/button/) を参照した。
既存の Michi の色・外観・構造を使い、関連画面への Link は予算や見積の実行操作より控えめに置く。

旅行プラン一覧本文の「場所の一覧を見る」と、その導線専用の計測は終了する。
Header の「ホーム／旅行プラン一覧／場所の一覧」のクリックは行き先別の新しいイベントで記録する。
旧イベントへ Header のクリックを混ぜると過去の集計と意味が変わるため、流用しない。
ロゴのクリックは対象外。クリックは遷移完了・閲覧を表さず、Navigation は計測結果を待たない。
計測の正式な契約は [Cross-Context Integration](../architecture/08-cross-context-integration.md#analytics-tracking分析対象の記録) を参照する。

初回 Slice 5（`54d4ef9`）の production Chrome（1280px / 320px）では、Header 3リンクの遷移先・現在位置・16px の文字・44px の操作領域と、
320px で横 Overflow がないことを確認した。汎用 H1 は36px / 24px。本文の重複 Link がなく、Place の成功0件は Header の実在する操作を案内した。
320px で入力済みの Create 下部・Edit 上部のキャンセルを Keyboard で操作し、それぞれ一覧・同一 ID の詳細へ戻ることと、POST / PUT が発生しないことを確認した。

Form と関連 Style が同一の計測追加前の候補では、上下両方のキャンセルと画面再訪、遅延中の操作抑止、保存の成功・失敗とリクエスト件数、
長いプラン名、Place の失敗・復旧も観測した。実 Browser での Link 操作と、イベント名・送信抑止を確認する自動テストは区別する。
他 Browser、実機の Touch、スクリーンリーダーの読み上げ、実 Browser での GTM 送信は未確認。追修正後の実測と検証結果は対象 Revision を明記して PR Conversation に記録する。


### 9.6 Visit 一覧と追加操作の視覚優先度

Create / Edit の訪問予定は、一覧の各場所名を太字と本文色で示す。場所名が長い場合は既存の折返しで表示する。
Detail では「訪問予定の場所」の見出しを少し大きくし、セクションの境界が分かるようにする。

Detail の「訪問予定に追加」はその場で保存する操作なので、既存の Primary Button を使う。
Create / Edit の追加は保存前のフォーム入力を編集する操作なので、既存の Secondary Button を使う。
この差は操作の優先度を示す。見出しの階層、復旧時の Focus、操作可否、保存と再取得は既存の契約に従う。

ブラウザー履歴の Back / Forward は、関連画面への移動や作成・編集の中止とは別の後続候補とする。
利用環境で必要性が具体化した段階で、直接アクセスや履歴がない場合、外部サイトへの移動、未保存入力、
SSR / Hydration、操作可否、アクセシビリティを検討する。


### 9.7 見積一覧の行内編集

変更前の本番ビルド（`ed40d99`）を Chrome で確認した。2行目の「編集」と上部の入力欄はページ内で1280px幅では約600px、320px幅では約800px離れていた。取り消し後は Focus がページ本体に移った。
選んだ行をその場で編集フォームに切り替え、金額や訪問予定との関連をその行で更新できるようにする。
追加は一覧上部の専用フォームで行う。追加中の入力を守り、編集は一件ずつ行う。

| 状態 | 画面と操作 |
| --- | --- |
| 通常 | 見積名・金額・訪問予定との関連を表示し、選んだ行から編集または削除できる |
| 行内編集中 | 対象行の最初の入力に Focus を移す。変更を保存または取り消す。他の見積を一覧に残す |
| 更新失敗 | 編集中の行と入力を保持し、既存の Error Toast で知らせる |
| 保存後 | 必須再取得と操作ロックの解除を待ち、更新値を表示した行の編集操作へ Focus を戻す |
| 対象行の消失・取得失敗 | 一覧に復旧手段を残す。成功した取得結果に対象がない場合はそのことを伝え、取得失敗は別の案内にする。保存を止め、入力を取り消せるようにする |

フォームの状態と Query / Command は引き続き Budget Page と PageModel が所有する。
Focus は実際に表示された編集操作へ移し、移動先がない場合は一覧見出しなどの復旧先を使う。
画面幅、保存・再取得・取り消しの操作、未検証事項は対象 Revision を明記して PR Conversation に記録する。


### 9.8 PR #88 終了時の後続項目 — 観測した問題と未検証を区別する

PR #88 の最終レビューでは、本PRの機能変更を妨げる修正必須事項は確認されなかった。一方、**観測されたUX上の問題**と、**未実施の環境別検証**は意味が異なるため、以下のように後続へ引き継ぐ。未検証を既知の不具合や動作保証と扱わず、後続作業の実施・完了時には対象 Revision、環境、観測結果を記録する。いずれも本PRのマージ前に一括して実装・検証する条件とはしない。

| 項目 | Evidence / 現状 | 後続の扱いと着手条件 | 完了・判定条件 |
| --- | --- | --- | --- |
| 狭幅で複数 Toast が重なる | **観測されたUX問題**。PR #88 の初期独立Reviewで、320px幅における連続失敗時の複数ToastがBudgetのリンクのポインター操作面を覆うと報告された。最新HEADでの解消は確認していない | **P2のUI改善候補**。次の小さなUI改善時に再現を確認し、表示数・積み重ね・配置・寿命・Closeの扱いを比較する。新しいToast機構やCommand Error契約の変更を先行させない | 320pxで複数Toastを同時表示し、重要な操作への到達・Close・Keyboard Focusが阻害されないか実ブラウザーで確認。主要操作が隠れて公開用途に影響すると判明した場合は、公開前の修正必須へ格上げする |
| Safari / Firefox等のブラウザー互換性 | **未検証**。PR #88 の主な実Browser確認はChrome 320px / 1280px。別Browserでの問題は未確認 | 公開対象ブラウザーを決め、**その環境での公開前QA**に組み込む。ブラウザー横断E2Eの自動化範囲は [planned の自動Browser E2E](../architecture/planned/topics-inventory.md) と区別して判断する | 対象環境でCreate / Editの中止・保存、Budgetの行内編集・取消・失敗復旧、Dialog / LoadingOverlay、Navigation / Focusを確認し、発見した不具合のみ別修正タスクへ送る |
| iPhone / Androidなどの実機Touch | **未検証**。320pxのChrome表示確認は実機Touch操作の検証を代替しない | Mobileを公開対象とする際の**公開前QA**として実施。タップ領域、Form入力、スクロール、Toast/Overlay、長い一覧・編集フォームを重点確認 | 対象実機・OS・Browserと操作結果を記録し、主要操作のTap、Dialog解除・スクロール復帰、横Overflow、未保存入力保持を確認。問題があれば修正Issueを作る |
| Screen Readerの読み上げ | **未検証**。Keyboard FocusやARIA属性の検証は、支援技術による実際の音声確認と同一ではない | Accessibility検証の範囲・環境を定めた**公開前QA**に含める。代表的なScreen Reader / Browserの組合せを決めて確認する | 見出し階層、Form Label / Error、見積の行内編集切替、Toast通知、Dialog開始・終了・Focus移動が適切に伝わるか確認し、問題は具体的な再現手順とともに修正タスク化する |

**Ownership / 管理方針:** 本節はPR #88で残った具体的なUX問題と検証ギャップの引継ぎ先とする。横断的な自動E2E、Modal / Toastの長期的な契約検討は [planned/topics-inventory.md](../architecture/planned/topics-inventory.md) と既存の関連文書を参照し、同じ課題の一覧を重複して増やさない。着手日や担当が確定した時点、または再現できる実不具合が見つかった時点でGitHub Issue / 小規模PRへ移す。**実装・検証していない状態は未完了のまま残す**。
