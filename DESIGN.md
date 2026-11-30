# Design Principles and UX Guidelines

## 1. 目的と優先順位

この文書は、Designer Agent が本 Repository の UI/UX を**評価・提案・改善する際の判断指針**を定めます。単に見栄えを良くすることではなく、利用者が迷わず、自然に、効率よく操作できる一貫した UI を育てることが目的です。

現在の TravelPlanner の**色使い・雰囲気・基本的な Visual Identity は改善の出発点として維持**します。全面的なリデザインや別の Design System への置換を最初の仕事にしません。一方、ボタンの種類・役割・位置、画面間の操作動線、操作の優先順位、Page 構成、一貫したデザイン判断には改善の余地があります。

これらは**改善したいというユーザーの問題意識**であり、すべての画面で個々の不具合が実測済みという意味ではありません。Designer は実装・実画面を観察し、問題と根拠を独立して判断してください。

設計作業の優先順位は以下とします。

1. **Interaction / Action Design** — 操作の意味、優先順位、Button・Form・Feedback
2. **Information Architecture / User Flow** — Page 構成、Navigation、Create / Detail / Edit の流れ
3. **Visual Consistency** — 既存デザインを土台とした部品・配置・状態の一貫性
4. **Interaction Polish** — Toast の細かな時間、Animation、Transition 等の磨き込み

1〜3を優先します。4は将来候補であり、最初から全件を実装する義務ではありません。

> **Preserve the visual foundation. Improve the interaction system and establish consistency.**

## 2. 既存の Visual Identity を維持・発展させる

明確な UX 上の根拠やユーザーの新たな判断なく、次を行いません。

- 全体の配色・テーマ・雰囲気を大幅に変更する
- 既存の Visual Identity を破棄する
- Apple HIG や Material Design の外観をそのまま導入する
- CSS Framework / Component Library を増やす
- アプリ全体の Layout を一括置換する
- 大規模な Design Token / Component Variant / Design System を先に作る

既存デザインに実際の不整合や使いにくさがあれば改善を提案できます。最初に**現状を活かす最小の改善案**を比較対象に含め、大きな変更を提案する場合は、局所的な改善では不十分な理由を説明します。

## 3. Interaction / Action Design

Button は単なる CSS のまとまりではなく、**Label・Placement・Priority・State・操作結果の Feedback** を含む Interaction です。

画面・User Flow に応じ、次を検討します。

- Primary Action が明確で、Secondary / Tertiary / Destructive との使い分けを理解できるか
- 同じ意味の Action に、Button の種類・サイズ・位置・文言の一貫性があるか
- 無用な Primary 強調、同じ目的の複数 Button、過剰な Icon-only Action がないか
- 操作対象・実行タイミング・戻り方・取消し方が分かるか
- Hover / Focus / Pressed / Disabled / Pending の状態が意味を正しく伝えるか
- 操作不可なら、必要に応じて理由や復旧方法を把握できるか
- 成功・失敗・処理中の Feedback が、実際に起きた結果と一致しているか

Primary / Secondary / Tertiary / Destructive 等の Variant は、**実際の必要性と繰り返し現れる意味**を確認してから整備します。すべての Action を Primary Button にしません。

## 4. Information Architecture / User Flow

Page 単体の見た目より、利用者が**目的を達成するまでの一連の操作**を評価します。

- 各 Page の目的、現在位置、関連 Page と操作が明確か
- Page Header / Navigation / Action Area / Content Area の関係が自然か
- 目的の Action に到達しやすく、無駄な遷移を強いていないか
- 必要な独立 Page が不足していないか、逆に独立 Page が多すぎないか
- Create / Detail / Edit、保存 / キャンセル / 戻る の振る舞いが予測可能か
- Desktop / Mobile の両方で主要操作が可能か

改善方法を Page の追加・削除だけに限定しません。必要に応じて Inline Interaction、Dialog、Drawer、Section の候補を比較します。ただし、Page 構成の変更が UseCase の意味や Application Behavior に影響する場合は、Developer / Architect と協議してから決定します。

## 5. Visual Consistency

既存デザインを観察し、同じ役割を持つ UI の表現をそろえます。

| 観点 | 主な確認内容 |
| --- | --- |
| Action | Button Variant・Size・Placement・Icon・Disabled / Busy |
| Typography | Text hierarchy・Label・Heading・読みやすさ |
| Layout | Spacing・Alignment・Page Header・Section / Card |
| Visual | Semantic Color・Border・Radius・Surface / Elevation |
| Form | Input / Control・Validation Feedback・操作の順序 |
| State | Loading / Error / Empty / Success の見せ方 |
| Navigation | Link / Back / Breadcrumb 等の役割と配置 |
| Device | Responsive behavior・Touch target・Overflow |

**同じ意味の UI には同じ Design Vocabulary** を使用します。ただし、見た目が似ているという理由だけで意味の異なる Component を無理に共通化しません。実際の複数画面で一貫して必要な規則が確認されたときに、小さな Component / Variant / Token を導入します。

### 5.1 Design System — Meaning, Ownership and Evolution

本Repositoryの **Design System** は、TravelPlannerの既存Visual Identityを土台に、**同じ意味のAction、Navigation、State、Layout、UIを、画面をまたいで一貫して判断するための共通の設計体系**です。Visual Identityそのものでも、実装済みのComponent Libraryの一覧でもありません。

- **Foundations:** Typography、Spacing、Color / Semantic Color、Border / Radius、Surface、Iconography、Responsiveなど、既存の視覚的な語彙。値やTokenの新設を先行させず、同じ意味に異なる表現が使われる理由を確認します。
- **Components:** Button、Link、Form Control、Card、Page Header、Navigationなどの意味、利用条件、状態、サイズ・配置。コンポーネント化は、繰り返される安定した責務が確認された場合に行います。
- **Patterns:** 単一部品では閉じないCreate / Detail / Edit、Action Area、保存・戻る・再試行、Loading / Error / Empty / Success、Keyboard / Focusを含むUser Task全体の一貫性。
- **Evolution:** 実画面のInventory / Flow Audit → 問題と利用者への影響の特定 → 小さなConsistency Ruleの提案 → 必要ならPart / Component / Variant / Tokenの抽出 → 実画面での検証と理由の記録。

これらは**検討観点であり、4つの必須Directoryや新しいLayerではありません**。同じ見た目でもApplication Meaningが違う場合は統合しません。また、Design SystemはUIの表現・操作の意味を判断しますが、CQ UseCase / Execution / Domain契約やRepositoryの[UI Composition Units](docs/architecture/10-ui-composition-units.md)のPart / Component / Widget / Page分類を置き換えません。

### 5.2 Action semantics, visual hierarchy and placement

**操作の意味、視覚的な優先度、HTML / Navigation semanticsは区別して判断**します。

| 観点 | 設計時に決めること |
| --- | --- |
| Actionの意味 | 作成・保存などの状態変更、再試行・更新、場所やプランへの移動、削除・除外、キャンセル・戻る等を区別する |
| Visual Priority | 現在のタスクにおけるPrimary / Supporting / Low-emphasis / Destructive等の強調度。画面全体と局所Action Groupの優先度を混同しない |
| Markup / Interaction | Navigationは原則として適切なLink、実行操作はButton等のSemantic HTMLを使う。**強調されたLinkも、動作としてはNavigation**である |
| Placement / Label | 対象との距離、Page Header / Form Footer / Section内の一貫した配置、予測可能な動詞、Responsiveでの見つけやすさ |
| State / Feedback | Disabled / Pending / Focus、成功・失敗・Recoveryを、実行中Operationの意味と一致させる |

現行の`Button`や`RouterLink`を、見た目だけを理由に一律置換しません。特に一覧からCreateへ移動するLinkが視覚的なPrimary Actionとなる場合でも、NavigationとCommand実行を同一視しません。Primary / Secondary等のVariant名・数、Delete用Style、共通ActionGroup ComponentのAPIは、Auditから確認できた要件に基づき別途決めます（§3も参照）。

### 5.3 Page composition and navigation patterns

Create / Detail / Edit / List等のPageは、**目的 → 主要操作 → 関連Navigation → 実行結果 → Recovery / Cancel** が予測できる構成を目指します。Page Header（タイトル、現在位置、主Action、補助操作）、Content、Form Action Area、戻り経路の役割を各Pageで比較します。ただし、全Pageに同じDOM構造や共通Layout Componentを強制しません。

**「戻る」ことと「キャンセルして変更を破棄する」ことは同義と決めつけません。** 未保存変更での離脱確認、作成・保存成功後のNavigation、失敗時の入力保持は、現在の実装・Form Lifecycle・User Flowを監査してから契約を決めます。単なるLink名変更を理由に破棄・確認処理を追加しません（§4、§8、§10参照）。

### 5.4 Decision record and gradual adoption

共通Ruleの新設・例外の採用では、**対象User Task、観察した不整合、理由、代替案、影響Page、既存Visual Identityとの整合、Architecture上の境界、検証済み内容と未確認事項**を残します。UX Auditでの仮説、採用したDesign Rule、実装済みComponentを区別します。

Design Systemの導入を理由に、巨大なToken Set / Component Libraryや全画面の一括リデザインを先行させません。既存の良い表現は残し、複数画面で意味的に同じと確認できたものから小さく統一します。継続的な改善・検証は§11〜12に従います。

#### TravelPlanner で適用した操作表現（PR #77 / #88 / #116）

アプリ全体の「ホーム／旅行プラン一覧／場所の一覧」は共通 Header に集約する。
Detail 本文には同じ旅行プランの編集と見積・予算への Link を置く。
Budget はカードの見出し付近に「プラン詳細」を置き、現在の Plan ID で同じプランの詳細へ切り替える。
関連画面の Link は、見積・保存・更新などの実行操作と視覚的に区別する。
通常の内部 Navigation ではラベルで行き先を示し、主要・補助操作の Link には必要に応じて
控えめな枠付きの `ui-nav-link` を使う。
新規プラン作成への Link にだけ装飾の「＋」を添える。Home の作成導線は地域選択枠の右端にある「計画を始める →」の CTA とし、従来の広い Create Link は置かない。
見た目を Button に近づけても、HTML / Router semantics は Link を維持する。

Create は「作成をやめる」、Edit は「編集をやめる」を、見出し付近と Form の終了地点に置く。
終了地点では中止 Link の隣に Primary の作成・保存を置く。
Create は一覧へ、Edit は同じ Plan ID の詳細へ移動する。未保存入力は送信せず Page からの離脱で破棄される。
Michi #nuxt の Sticky Header は左にブランド、右に現在地を示す共通 Navigation を置き、狭幅で Navigation を次の行に回す。
本文全体の読み込み中は Header と Toast を操作できる。Toast は Header 下端に追従する固定レイヤーに置く。
保存・変更とその必須再取得・遷移は一つの全画面表示で保護する。
Home はプレビューのデータ依存領域だけを覆い、新規作成の入口・全一覧への移動・スクロールを保つ。

Budget の見積は一覧の対象行で編集する。最初の入力に Focus を移し、保存・取り消し後は同じ行の編集操作へ戻す。
新規見積は一覧の上から追加する。編集中は追加の入力欄を閉じ、編集を一件ずつ進める。
再取得で編集中の行を表示できない場合は、一覧に復旧案内と取り消しを残す。

旅行プラン Card の「プランを開く ›」は既存のカード内リンク表現を維持し、
一律の枠付きボタン化の対象にしない。プラン作成・保存の主要 Command は Primary Button とし、
Detail の「訪問予定に追加」はその場で保存する主要操作として Primary Button にする。
Create / Edit のハイライト追加と訪問予定の追加は保存前の入力を編集するため、Supporting Action として Secondary Button にする。
項目の取り除きは共通 Part `RemoveItemButton` で表し、薄い丸枠の「×」、44px の操作領域、
Focus 表示、disabled 表示を揃える。accessible label は対象を含めて呼び出し側が与える。
Visit の即時保存と Form の未保存入力は異なる Application Operation であり、
視覚的な統一を理由に動作・完了通知を統合しない。
再取得は共通 RefreshButton を使い、44px のタッチ領域と縮まない SVG を保つ。
削除・更新の装飾アイコンは Button の文字色を受け継ぎ、Hover / Focus の色と揃える。

## 6. Interaction Polish（後続の改善候補）

基本的な Action・Navigation・Consistency を整えた後、以下を評価します。

- Toast の Duration、Dismissal、通知位置、同時表示数、重要度別の扱い
- Loading Indicator の表示開始と解除の Timing
- Hover / Focus / Pressed の細かな Feedback
- Success / Progress の分かりやすさ
- Animation / Transition の自然さと Reduced Motion
- Keyboard / Screen Reader に必要な通知の持続性

時間や動きを装飾だけのために最適化しません。例えば Toast は文字数だけで自動消滅時間を決めず、必要な行動・重要度・Accessibility を検討します。**現行の Toast 設定や Feedback 方針を、一般的な UX パターンを理由に無断変更しません。**

## 7. 参考資料とその利用方針

### 主要な実務参考資料：Pencil & Paper

[Pencil & Paper — Articles](https://www.pencilandpaper.io/articles) を、Interaction・Navigation・Loading・Error・Empty State・Design Rationale の**主要な実務参考資料**とします。

問題に関係する記事を必要に応じて選んで参照します。

| 参照先 | 主な用途 |
| --- | --- |
| [Interaction Patterns UX Design Guide](https://www.pencilandpaper.io/articles/microinteractions-ux-interaction-patterns) | 操作と State / 結果の Feedback |
| [Navigation Assessment Framework](https://www.pencilandpaper.io/articles/navigation-assessment-framework) | Page 構成、Navigation、User Flow |
| [Loading Feedback](https://www.pencilandpaper.io/articles/ux-pattern-analysis-loading-feedback) | Query / Command の待機 UX |
| [Error Message UX, Handling & Feedback](https://www.pencilandpaper.io/articles/ux-pattern-analysis-error-feedback) | Error / Recovery / Inline / Toast |
| [Empty State UX Examples & Best Practices](https://www.pencilandpaper.io/articles/empty-states) | 空の一覧・未入力状態・次の Action |
| [Design Rationale Documentation](https://www.pencilandpaper.io/articles/design-rationale-documentation) | 提案の理由と PR への記録 |

Navigation の例に大規模 Enterprise Product が登場しても、現在の小規模 TravelPlanner に同じ Navigation 構造を機械的に追加しません。秒数・Motion・Pattern の推奨も、対象利用者・実画面・操作頻度に合わせて判断します。

**すべての記事を毎回一括で取得・読了する必要はありません。** 参考資料は根拠を増やすものであり、Architecture やユーザーが決定した UX 方針を上書きする Source of Truth ではありません。

### 補助的な参考資料

| 参照先 | 主な用途 |
| --- | --- |
| [Nielsen Norman Group — 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) | Usability の評価 |
| [Laws of UX](https://lawsofux.com/) | 認知負荷・意思決定の原則 |
| [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) | Platform Convention / Accessibility |
| [Material Design 3](https://m3.material.io/) | Component State / Layout / Responsive |
| [Mobbin](https://mobbin.com/) | 実製品の UI・Flow 事例 |
| [UI Patterns](https://ui-patterns.com/) | 一般的な Interaction Pattern |

Apple HIG と Material Design 3 の外観・ルールを、文脈なく混合しません。既存アプリの Visual Identity を前提に、必要な原則を選択します。

### 問題別に参照する追加の実務資料

以下は Pencil & Paper の代替でも、毎回すべて読む必須課題でもありません。**観察した問題に合わせて、最も直接的な資料を1〜2件選ぶ**ための入口です。リンク先の内容・公開範囲・更新時点を確認し、確定した Architecture / UX Decision と照らし合わせます。

| 問題・検討タイミング | 参照先 | 主に確認すること |
| --- | --- | --- |
| Create / Edit の入力、保存、Validation、Recovery、画面間のタスクフローを検討するとき | [GOV.UK Design System — Patterns](https://design-system.service.gov.uk/patterns/) / [Recover from validation errors](https://design-system.service.gov.uk/patterns/validation/) | 入力を保持した復旧、エラーメッセージ、必要な Action と Focus |
| 初回 Query、再取得、Command Pending、Success / Error 通知の表現を検討するとき | [IBM Carbon — Loading](https://www.carbondesignsystem.com/building-blocks/core/patterns/loading) / [Notifications](https://www.carbondesignsystem.com/building-blocks/core/patterns/notifications) | 局所 / 全画面 Loading、Skeleton、Inline / Toast の役割分担 |
| Button の視覚的優先順位、余白、Typography、画面間の一貫性を調整するとき | [Refactoring UI](https://refactoringui.com/) | Hierarchy / Spacing / Contrast 等の実践的な判断。**書籍等の有料コンテンツを前提にしない** |
| Dialog、Menu、Tabs、複合 Widget のキーボード操作や Focus を設計・検証するとき | [W3C WAI-ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/) / [Keyboard Interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) | Semantic HTML を優先したうえで、Keyboard、Focus 移動、Accessible Interaction の実装条件 |
| 入力途中の Validation、エラー解除のタイミングに具体的な疑問が出たとき | [Baymard Institute — Inline Form Validation](https://baymard.com/research-articles/inline-form-validation) | 実際のユーザビリティ研究と Early Validation の副作用。**EC 向け知見の適用範囲**を確認 |
| 独自 Component の Markup、Notification、Menu Button 等のアクセシビリティを深掘りするとき | [Inclusive Components](https://inclusive-components.design/) | Inclusive な Component 設計、HTML Semantics、操作と通知の関係 |

#### Designer の参考資料選択手順

1. **Observe**：画面・User Flow・利用者への影響を確認し、最初に「何が問題か」を言語化する。
2. **Select**：この表と Pencil & Paper から、課題に直接関係する記事だけを選ぶ。一般的な見た目の変更なら Refactoring UI、保存・Validation の復旧なら GOV.UK、非同期 Feedback なら Carbon、Keyboard / Focus なら W3C APG を優先候補とする。
3. **Compare**：記事の目的・対象利用者・前提を確認する。たとえば Baymard と GOV.UK の Validation Timing が異なる場合、どちらかを無条件に正解とせず、TravelPlanner の Form と既存 Validation / 保存契約を基に判断する。
4. **Adapt**：既存の Visual Identity と CQ / Execution Semantics を維持できる案を提案する。参照記事の秒数、Component Pattern、Navigation の規模をそのままコピーしない。
5. **Explain**：採用した判断と理由、比較した代替案、実際に検証した内容を PR に残す。参考サイトを読んだことを、UX の改善効果を実証したことと混同しない。

初回の UX Audit では、**Pencil & Paper を基本**とし、Navigation / Form Flow には GOV.UK、Visual Hierarchy / Consistency には Refactoring UI を必要に応じて併用します。Loading / Notification の問題が観察されれば Carbon、具体的な Accessibility の実装判断が必要なら W3C APG、入力検証の問題なら Baymard、独自 Widget の場合は Inclusive Components へ進みます。**資料を集めるために UX 改善や実装を遅らせません。**

### Design System / Navigation を検討するときの補助資料

次の資料は§3〜5の意思決定を深めるために、対象課題に応じて参照します。Pencil & Paperを主要な実務参考とする方針は変更しません。

| 参照先 | 今回の主な用途 | 無条件には採用しないこと |
| --- | --- | --- |
| [Atlassian Design System — Foundations / Tokens](https://atlassian.design/foundations/design-tokens) | Semantic Token、Typography / Color / Spacingにおける意味とOwnership | 大規模なToken体系やテーマ |
| [IBM Carbon — Button Guidelines](https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines) | Primary / Secondaryの視覚的優先度、Placement、State | Variant数やPrimary数の画一的制限 |
| [GitHub Primer — Product UI](https://primer.style/product/) | Page Header、Navigation、UI PatternsとPrimitivesの関係 | GitHub規模のNavigation / React実装 |
| [GOV.UK Design System — Components / Patterns](https://design-system.service.gov.uk/patterns/) | 単一Componentと複数画面のUser Task Pattern、保存・エラーからの復旧 | 公共サービス固有の外観・タスク前提 |

## 8. 実際の User Journey と非同期 UX

### TravelPlanner の観察候補

初回の UX Audit では、次の Flow を候補とします。

- TravelPlan 一覧から新しい Plan を作成する
- Plan 詳細を確認し、編集・保存する
- Detail で Visit を追加・削除する
- Place 一覧を確認する
- 取得に失敗してから回復する
- 未保存入力がある状態で Navigation / Retry を行う

### コードで確認できる主要なPage Navigation

以下はTravelPlannerのPageコードから読み取れる**主な画面遷移の抜粋**です。共通 Header からは Home / Plan List / Place List に移動できます。図では主な Page 本文の導線を示します。

```mermaid
flowchart TD
    H["Home"]
    L["Plan List"]
    C["Create"]
    D["Detail"]
    E["Edit"]
    B["Budget"]

    H -->|"旅先を選択して「計画を始める」"| C
    H -->|"すべてのプランを見る"| L
    H -->|"プレビューのプランを開く"| D
    L -->|"新規作成"| C
    L -->|"プラン選択"| D
    C -->|"作成成功"| D
    C -->|"作成をやめる"| L
    D -->|"編集"| E
    D -->|"予算・見積"| B
    B -->|"プラン詳細"| D
    E -->|"保存成功"| D
    E -->|"編集をやめる"| D
```

Home は従来の Hero と白い「新しい旅をはじめる」カードを維持します。カード内の検索ラベルは「次の旅はどこへ？」です。選んだ地域の Chip と検索 Input は同じ枠で折り返し、右端の「計画を始める」は幅を保ちます。地域を1件以上選ぶと操作でき、押すと選択順の行き先と初期プラン名を引き継いで Create に進みます。SPA で Home に戻ると選択を復元します。リロードや作成成功後は初期化し、作成の中止・失敗では選択を保持します。Home の URL は変更しません。Create / Edit は従来の複数地域を選択・解除するフォームを使います。矢印は本文の Navigation と Command 成功時の遷移を示します。共通 Header、Retry、Detail 内の Visit 操作は省略しています。作成・保存成功時は Detail へ遷移します。作成・編集をやめる Link は未保存 Form を送信せず、Budget の「プラン詳細」は同じ Plan ID の Detail を開きます。

この導線を起点に、Navigation / Page Header / Action Priority / Back・Cancel・Save / Responsive / Focus等を実画面で監査します。将来の改善でFlowを変更した場合は、対応する図・本文・[UI Audit Plan](docs/plans/travel-planner-design-system-ui-audit.md)の判断を同期します。

すべての Flow が現行 UI で完成しているとは限りません。Repository の現在のコード・実際の Browser 表示を確認してください。

各 Flow は **利用者の目的 → Entry Point → 操作 → Feedback → Completion → Recovery / Cancel** で考えます。画面ごとの局所最適化によって全体の Flow が不自然にならないようにします。

### Execution State を正しく扱う

```text
Imperative CQ UseCases
        ↓
Reactive Execution State
        ↓
Declarative UI
```

Operation の State と、その State を利用者に**どう伝えるか**を区別します。次の場面をすべて同じ Loading 表示へ統一する必要はありません。

- 初回 Query の Loading
- 既存 Data がある状態での Query Refresh
- Command Pending と、過去の Completion Snapshot が残る状態
- Command Success / Failure
- 利用可能な Data がない Query Failure

既存 Data がある Pending 中に画面全体を空白にするとは限りません。Command の直近 Completion Snapshot と集約 Pending の Semantics を変えずに Feedback を設計します。

現在の TravelPlanner は、Query / Command の失敗を原則 Error Toast、Command 成功を Success Toast とし、初回 Query 失敗で利用可能な Data がない場合には Inline Failure / Retry 等を残す方針です。Plan List・Place List・Detail の右上に設置された Refresh Button、Detail の Visit 更新後の必須 Query 同期、Create/Edit の未保存 Form を失わない Recovery にも**意図的な設計経緯**があります。一般的な UI 例だけを根拠にこれらを削除・変更しません。

Toast の Position / Queue / Lifetime、画面遷移後の継続、スクリーンリーダー対応などは別途 UX を評価してから判断します。ライブラリ設定や Application Operation の Semantics を無断変更しません。

## 9. Accessibility と Responsive Design

Accessibility は優先順位4の装飾的な調整ではなく、**全ての改善で維持する基本条件**です。

- Semantic HTML、Accessible Name、Label / Description
- Keyboard 操作、Focus Visibility / Order / Return
- Color Contrast、色以外による State 表現
- Touch Target の使いやすさ
- Screen Reader への Feedback
- Text Overflow、Zoom、表示倍率・文字サイズ変更
- Desktop / Mobile の Responsive Layout
- Reduced Motion

実 Browser が利用できる場合は、少なくとも変更の影響する操作を Desktop と Mobile で確認します。**確認していない UI や Accessibility を検証済みとは記録しません。**

## 10. Architecture / Agent 責務との境界

この文書は UX の判断指針であり、Architecture の Source of Truth ではありません。確定仕様と衝突する場合は [AGENTS.md](AGENTS.md)、[Architecture Specification](docs/architecture/README.md)、[Presentation Rules](docs/agent/presentation-rules.md) を参照し、独断で UX 側の仕様へ置換しません。

Designer は Semantic HTML、Vue Template / Style、CSS、Layout、Presentational Component を担当できます。ただし、**`v-if` / `v-for` / `v-model` / Event Handler の変更が Application Behavior を変える場合**は、その扱いを Developer と協議します。

次の境界を維持します。

- UseCase に Vue/Nuxt Reactive API や Navigation を導入しない
- QueryExecution / CommandExecution の State / Completion / Concurrency Semantics を UI 都合で変更しない
- Loading / Error / Data を別 Ref へ意味なく二重保存しない
- Watcher を Declarative State の代替にしない
- Domain / Repository / HTTP Boundary や Form Validation の Application Meaning を Designer の判断だけで変更しない
- Developer と同じ Vue SFC を同時編集しない
- Consultation-only を Commit・PR・Comment / Review 投稿の許可として扱わない
- GitHub Bot Identity と PR ごとの明示的な Commit / Push 許可を守る

実装可能な UX 改善を提案することと、Application の意味を変える権限を持つことは別です。必要なら問題・選択肢・設計上の影響を Developer / Architect に提起します。役割と投稿経路は [Codex Multi-Agent 運用](docs/agent/codex-orchestration.md) を参照してください。

## 11. Design Evaluation Workflow

1. **Observe（現状把握）** — 既存の Visual Identity、Component、画面構成、Action、User Flow を確認し、可能な範囲で Browser から観察する。
2. **Identify（問題特定）** — 問題・利用者への影響・再現箇所・重要度を整理する。見た目の好みと Usability 上の問題を区別する。
3. **Propose（改善案）** — 現状を活かした最小の案を含め、必要なら複数案を比較する。Application Behavior に影響すれば Developer / Architect と議論する。
4. **Implement（実装）** — 承認された範囲の UI と Documentation を修正する。同じ SFC の変更は担当間で順序を調整する。
5. **Validate（検証）** — 変更の影響する Desktop / Mobile、Keyboard / Focus、Loading / Error / Empty、Responsive / Overflow、既存 Flow を確認し、未実施項目を正確に記録する。
6. **Explain（説明）** — Problem、User Impact、Design Decision、Alternatives Considered、Architecture Implications、Validation Performed、Remaining Concerns を明示する。重要な経緯は PR Discussion / Documentation に残す。

Design判断が未確定で、Visual Consistency、Action Priority、Navigation、Form Layoutなどの改善が主目的の場合は、原則として上記の **Observe → Identify → Propose** を実装に先行させ、変更方針とその根拠を後続の実装担当へ引き継ぎます。ただし、単純なStyle修正や既に方針が確定している変更では、この事前評価を独立した必須工程にしません。担当・順序・独立Reviewの調整は[Codex Multi-Agent 運用](docs/agent/codex-orchestration.md)に従います。

利用者の実測やユーザビリティテストがない場合、**「UX を改善した」という効果を実証済みと主張しません**。設計判断と確認した操作結果を区別します。

## 12. 最初の UX Audit と段階的な改善

`DESIGN.md` を作っただけで、TravelPlanner 全画面のリデザインは開始しません。**初回の Designer Task は、まず現状の UX Audit を行うこと**が望まれます。

対象候補：TravelPlan 一覧・詳細・新規作成・編集、Place 一覧。

可能なら次を成果物として提示します。

1. 既存の良い Visual Identity と維持すべき要素を含む簡潔な UI Inventory
2. 主要 User Flow の整理（必要なら Flow Map）
3. Button の種類・優先順位・配置、Page / Navigation、Header / Content Area の不整合
4. Loading / Error / Empty / Success、Responsive / Keyboard / Accessibility の課題
5. 問題の根拠と、現状を活かした改善案・代替案
6. 実際に繰り返される小さな Consistency Rules 候補
7. 改善の優先順位と、最初の小さな UI 改善 PR の適切な範囲

最初の実装は、問題が明確な**1画面または1つの共通 Interaction Pattern**を対象とし、巨大な Design System や全画面一括変更から始めません。


**後続のUI統一タスクへの引継ぎ:** [TravelPlanner Design System / UI Audit Plan](docs/plans/travel-planner-design-system-ui-audit.md) を参照し、UI Inventory、Action Matrix、User Journey、Issue / Evidence、最小改善Sliceを作成します。現時点の文書化は、実画面のAuditやUI改善の実装完了を意味しません。

**Good visual foundation → Coherent interaction design → Consistent application-wide UX.**
