# PR #77 — Home UI改善 First Vertical Slice — Designer 統合実装指示書

> **Status:** Temporary, task-scoped implementation guidance. **Not** a new Architecture Specification or proof of browser validation.
>
> **Target:** [PR #77](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/77), first **Home UI Vertical Slice** only.
> **Owner:** Designer for UX, Vue Template / Style, semantic HTML, and browser-based evaluation; coordinate any Application Behavior change with Developer / Primary Application Architect.
> **Formal owners:** [DESIGN.md](../../DESIGN.md) for Design principles, [UI Audit / Planned Inventory](travel-planner-design-system-ui-audit.md) for backlog and findings, current `AGENTS.md` and `docs/agent/` for operational rules.
>
> **Goal:** Homeを「新しい旅を始める / 既存の旅へ戻る」入口に整理する。**現行の山・太陽のCSS Illustration、色彩、書体、背景、Visual Identityは維持**する。新しいUI Frameworkや別のデザインへの置換はしない。



## 0. 作業開始時の必須Preflight

**UI実装や実装に伴うDocumentation修正を開始する前に、必ず最新mainをPR #77に取り込み、その状態で最新Formal Documentを再読する。** ただし同期操作に必要な最新GitHub Operations / Checkout Rulesは取り込みより先に確認する。 過去のChat・2026-10-29のPR HEAD・この一時文書を最新の正式ルールの代わりにはしない。

次の図は作業順序を表し、GitHub上のPR Merge許可を表すものではない。

```mermaid
flowchart TD
    A["Remote main / PR #77 HEADと作業Checkoutの確認"] --> B["同期操作のため現行GitHub Rulesを確認"]
    B --> C["許可済みDesigner update-branch: main → #77"]
    C --> D{"Remote HEAD更新・Local同期を検証"}
    D -->|"成功"| E["同期後の最新Formal Docsを再読"]
    D -->|"競合・不一致"| X["変更を保護し、停止・報告"]
    E --> F["同期後Code / Tests / UIを再監査"]
    F --> G["Homeだけ実装"]
    G --> H["Tests + Desktop / Mobile Browser検証"]
    H --> I["最終SHAで独立Review"]
```

- **取り込み前に最低限確認する規則:** 現行`AGENTS.md`のGitHub/Checkout境界、`docs/agent/github-operations.md`のDesigner `update-branch`、`docs/agent/codex-orchestration.md`のCheckout Preflight。Remoteの`main` / PR Head SHA、CheckoutのBranch/HEAD/未コミット・未公開変更を確認する。必要なGitHub操作許可とRoleの制限を守る。
- **取り込み方向:** `main → PR #77 branch`。`PR #77 → main`のMergeではない。Workflow dispatchだけで成功とは判断しない。実際のRemote Head更新後にLocal Checkoutを安全に同期する。Conflict、既存変更、権限の問題を無断`reset --hard` / Force Push / Rebase / Identity変更で回避しない。
- **取り込み後に全文または該当部分を再読:** `AGENTS.md`、`DESIGN.md`、本Brief、[UI Audit Plan](travel-planner-design-system-ui-audit.md)、`docs/architecture/04-presentation-and-ui.md`、`docs/architecture/10-ui-composition-units.md`、`docs/agent/presentation-rules.md`、`docs/agent/codex-orchestration.md`、`docs/agent/github-operations.md`、必要なCoding/Architecture Rules。
- **最新Codeの再確認:** Home / Create / List / Detail / Budget / Place List、`TravelPlanCard.vue`、Global/Scoped CSS、RouteName、関連Tests。#66 Budgeting・#72 Loading・#83 Analytics Tracking・#86 Agent Rulesの採用済み契約を維持。**Rich Rootを継続**し、保留中の#75 Compact Rootには着手しない。
- **Secrets:** 実`.env`や秘密情報ファイルを開かない。環境設定確認が必要なら`.env.example`と公開可能なConfigに限定する。

## 1. 最優先方針 — 現行Visual Identityを維持する

TravelPlannerの現行Visual Identityを維持する。特に、現在の**山・太陽のCSS Illustration、色彩、Typography、背景、全体の雰囲気を変更しない**。

- 新しいDesign Systemへの置換や全面リデザインは行わない。既存Hero「旅の輪郭を、ゆっくり描く。」、Architecture説明、Flow Stripも正当な理由なく削除しない。
- 以前生成したモック画像は**情報配置の考え方だけ**参照し、新しい配色・写真・タイポグラフィを導入しない。
- 大規模なDesign Token / Component Library / Button Variantを先に作らない。

**今回の中心はVisual Designの刷新ではなく、Homeの役割とInformation Architectureの改善である。**



## 2. 実装対象 — HomeのP1 4項目

### A. Homeから既存プランのRenameを外す

現在Homeには固定デモプランのRename Formがある。

- Rename Formと保存ButtonをHomeから除去する。
- 不要となったPage-level Rename Command、Form、`watch`、Toast、Retry、Loading、Query等を、実際の参照を確認して整理する。
- Rename UseCase / Domain / Application Contractは**変更・削除しない**。
- Rename機能の今後の配置先は今回確定しない。
- 固定Demo Queryが不要なら外し、**Homeの主要NavigationがそのQueryのLoading / Errorに依存しない**ようにする。残す場合はその理由を説明する。
- Execution Stateを別の`ref`に移して二重管理しない。

### B. 新規作成をPrimary Actionにする

- **「新しいプランを作成」**をHomeの主要CTAとして配置する。
- 既存Create PageへのNavigationを使う。新しいCreate CommandやHome内Quick Createを実装しない。
- `RouterLink` / `RouteName.TravelPlanCreate`を使用する。**視覚的なPrimary Actionであっても、Semantic HTMLはLink**のまま。
- 現行のVisual Identityに沿ったColor、Border、Spacingで視覚的に強調する。
- Keyboard / Focus Visible、Accessible Name、Mobileでの発見性を確認する。

### C. 現行Illustrationを維持する

- 現行の山と太陽のCSS Illustrationを保持する。**色、形、構図、重なり、雰囲気を不用意に変更しない**。
- Rename Formを除去してもIllustrationが失われないようにする。
- 必要ならIllustrationと`TravelPlanCard`の責務を分離する。Home内の簡潔なDisplay Markupと、小さな表示専用Part/Componentの両案を比較する。巨大な汎用Cardは作らない。
- 現行Illustrationは`TravelPlanCard.vue`のMarkupと`main.css`の`.plan-card__visual` / `.sun-disc` / `.mountain--back` / `.mountain--front`等の組合せ。Markupを消すだけでは画像も失う点に注意する。
- `.destination-stamp`は`plan.destination`に由来する。Demo Queryを除去する場合、Place名・日付・Status・「Current plan」を**偽データで埋めない**。Stampの削除か中立表現を比較し、Illustration本体の見た目は保つ。
- `TravelPlanCard`がHome以外で利用されるか検索し、未参照になった表示用Code/CSS/Testを整理するか判断する。Rename UseCaseを削除する理由にはならない。
- 新しい画像素材、AI画像生成、外部画像検索API、画像Libraryは導入しない。

### D. 既存プランへの導線を整理する

- **「旅のつづき」**などのセクションを設ける。
- **「すべての旅行プランを見る」**への明確なNavigationを用意する（`RouteName.TravelPlanList`）。
- 固定Demo Planを「最近のプラン」であるかのように表示しない。
- 実Planの一覧Previewや「最近順」にはQuery / Ordering / SSR / Empty / Error等の判断が必要となるため、今回の必須条件にせず、必要ならDeveloper / Primary Application Architectへ相談する。



### 2.1 Homeの実装前に提案したNavigation

この図は実装前に提案したHomeの導線を示す。実装後のコードに対応する図は [DESIGN.md](../../DESIGN.md#コードで確認できる主要なpage-navigation) を参照。Create成功後の遷移は既存の契約に従う。

```mermaid
flowchart TD
    H["Home: 現行Hero + CSS Illustration"]
    C["Create: 現行の作成フォーム"]
    L["Plan List: 既存プラン一覧"]
    D["Plan Detail"]

    H -->|"新しいプランを作成（Link）"| C
    H -->|"すべての旅行プランを見る（Link）"| L
    L -->|"既存プランを選択"| D
    C -->|"Create Command成功"| D
```

推奨する情報構成:

1. **Hero:** 現行の「旅の輪郭を、ゆっくり描く。」とVisual Identityを維持。既存のArchitecture説明やFlow Stripも、依頼なく削除しない。主目的の発見性を妨げる場合は配置を調整するが、技術デモの意味と表記を確認する。
2. **新しい旅をはじめる:** 「新しいプランを作成」を視覚的に主Actionへ。`RouterLink` / named RouteNameを使い、**Button風の外見でもLink semantics**を維持する。新たなCommandやFormは不要。
3. **旅のつづき:** 既存プラン一覧への明確なNavigationを設ける。**実PlanのPreviewや2〜3件の最近順表示は今回の必須条件としない**。一覧データがないのに「最近の旅」の偽カードや固定Demoを表示しない。
4. **Illustration:** 現行CSSのMountain/Sunを主要な視覚要素として残す。Rename Formを削除しても崩れない構成にする。

### UI responsibilityの切り分け

- 第一案：Home用の既存Illustration markupを必要最小限で移し、Rename Form/Plan Data依存を削除する。
- 代替案：Illustrationが独立した意味を持ち、利用先の整理に価値があるなら、**小さな表示用Part/Component**へ抽出する。既存`TravelPlanCard`を汎用巨大Cardに改造しない。
- 既存`TravelPlanCard`がHome以外で使われないなら、未参照になったUI定義を残すか整理するかを参照検索・Testsと合わせて判断する。Domain / Rename UseCaseを削除する理由にはしない。
- 実際のPlanと結び付いた情報（日付、Status、Place、Highlights）をHomeで表示しないなら、見た目のための偽データを増やさない。

## 3. Place Illustrationの将来方針 — 今回は実装しない

Placeごとに、現行の山と太陽に近いスタイルのIllustrationを**Seedであらかじめ用意**する。

- 当面はユーザー編集不可。
- Placeに対応するIllustrationは**決定的に自動選択**する（ランダム選択しない）。
- AI画像生成・外部画像検索APIは導入しない。
- Seed / DB / Domainへの画像参照追加は**今回のHome Sliceの対象外**。
- Image KeyをDBに保存するかUI側でPlace ID Mappingするかは未決。DBに保存することとDomain Entityが所有することは別の判断。
- 既存の山と太陽のIllustrationは今回維持する。



## 4. Architecture Boundary

- CQ UseCase / QueryExecution / CommandExecutionのSemanticsを変更しない。
- Domain / Application / HTTP / Infrastructure / DB Contractを独断で変更しない。
- Execution Stateを`ref`等に重複保存しない。表示はExecution Stateから導出する。
- WatcherはImperative UI Reactionに使い、Reactive Stateの代替保存手段にしない。
- Form Lifecycle、Query Sharing、SSR / Hydration、Validation、Error Semanticsの意味を変更しない。
- NavigationはLink、操作実行はButtonというSemantic HTMLを維持する。
- #72 Loading Dialog / Focus / inertと#83 Analytics Trackingの既存契約を維持する。Homeで不要となるExecutionを整理することと共有基盤の変更は区別する。
- Accessibility / Responsiveを尊重する。Nuxt / Vue / Component / Project Moduleの明示ImportとUI Composition Unitsの契約を守る。
- Design上の判断がApplication Behaviorへ影響する場合はDeveloper / Primary Application Architectへ相談する。



### 4.1 DesignからApplication Boundaryへ影響する場合

UseCase/Execution、Server/DB、Form/Validation、SSR Queryの新しい共有、Analytics Tracking等に変更が必要と判断した場合、勝手に実装を広げず次を報告する。

1. 具体的なUX課題と、現在のCodeまたはBrowserで確認した証拠。
2. なぜ単純なHome Template/Style変更では足りないか。
3. **Application契約を維持する実装案**と、契約変更を伴う代替案。
4. Primary Application Architect / Developerに決めてほしい境界・Semantics。

**Publication note:** このBriefの作成は将来のDesigner BotによるCommit/Push/Mergeの一般許可ではない。対象PR、Role、GitHub操作の許可を確認する。`main`への直接のCommit、#75 Compact Rootへの変更、Secretの閲覧は行わない。

**Handoff completion condition:** 最新main同期の結果と正式Docsの再読を、Home実装開始時の報告で明示する。既に#77へ公開済みの文書・コメントを前提に、今回実際に変更したFiles、残したVisual Identity、未変更のApplication Semantics、検証対象の最終SHA、Browserで確認した/できなかった項目、Reviewerへの引渡しを報告する。

## 5. 変更対象候補

最終的な対象Fileは、**最新mainをPR #77に取り込んだ後**に確定する。

- `app/ui/pages/index.vue`
- `app/ui/components/TravelPlanCard.vue`
- `app/ui/assets/styles/main.css`
- 必要なUI Test
- PR #77内の関連Design Documentation（`DESIGN.md`、Audit Plan、本Brief）



### 5.1 現行Codeの具体的な確認箇所

2026-11-04のmain調査時点:

| 位置 | 現行Codeから分かる事実 | 実装時の注意 |
| --- | --- | --- |
| `app/ui/pages/index.vue` | 固定`TravelPlanDemoIds.Naoshima`をFindし、`TravelPlanRenameForm` / Rename Command / Loading / Toastと`TravelPlanCard`を描画 | Homeが新規作成でなくRename中心。不要になる依存・Watchersを局所的に整理 |
| `app/ui/components/TravelPlanCard.vue` | Display（Illustration / Destination / 日付 / Highlights）とRename Form / Save Emitが同居 | Rename UIを消すためにImageまで消さない。データを捏造しない |
| `app/ui/assets/styles/main.css` | `.plan-card__visual`、`.sun-disc`、`.mountain--back`、`.mountain--front`にIllustrationを定義 | 色・形・重なり・サイズ感を保護。現行見た目をBefore/Afterで比較 |
| `app/ui/pages/travel-plans/new.vue` | 正式なCreateは別Page、成功時にDetailへNavigation | 新規作成CTAは既存Routeへ誘導。Quick Createを実装しない |
| `app/ui/pages/travel-plans/index.vue` | 全プランの一覧と各DetailへのLinkを所有 | Homeに「最近のプラン」の新Queryを無断追加しない |

現行の`.destination-stamp`は`plan.destination`に由来する。デモQueryをHomeから外す場合、**特定のPlace名を固定で描く・無関係な旅を「現在の旅」と呼ぶことを避ける**。Illustration本体のCSS造形を維持し、Data依存のStampは無表示または意味が通る中立表現への調整をDesignerが比較する。Illustrationの「同じ見た目」を守ることと、実データに依存しないHomeへすることの境界を明示する。

### 5.2 Work ItemsとScope外

| Work item | 実装 | 対象候補 |
| --- | --- | --- |
| HomeからRenameを外す | 固定DemoのFind/Rename/Form/Toast/Retry/Loading依存を**本当に不要になった範囲だけ**整理する。Application UseCaseは削除しない | `app/ui/pages/index.vue` |
| Primary Create CTA | Named Route経由のSemantic Link、既存Paletteに沿った視覚的Hierarchy | Home Template / 必要最小限のCSS |
| Illustration維持 | CSS Sun/Mountainと視覚構成を保護し、Renameから分離 | `TravelPlanCard.vue`と`main.css`（必要に応じて） |
| 既存プラン導線 | `TravelPlanList`へのLinkと自然なInformation Hierarchy | Home |
| Documentation sync | 変更後のHome Flowを`DESIGN.md`のCode-observed Baselineと整合し、Planned候補を実装済みと混同しない | `DESIGN.md` / Audit Plan / PR #77 |

**Not in this slice:** Quick Create（名前のみ/PlaceのみでDraftを作成）、Create Domain invariantの変更、Recent Plan取得Query/並び順決定、Place Illustration Seed/DB/API、他のPage Header一括統一、Create/Edit Form Lifecycle、Button Variant Framework追加、Tracking Eventの変更、Loading Overlayの仕組みの変更。

**Place Illustrationの後続判断:** 現行テイストのIllustrationをPlaceごとに事前Seedで用意し、当面は編集不可・決定的に自動選択する。画像KeyをDBで永続化するかPresentation側のID MappingにするかはPrimary Architect / Developerと別途協議する。今回HeroのCSS Illustrationを別の生成画像に置換しない。

## 6. 受け入れ条件

- Homeで新規プラン作成の入口が明確である。
- Homeから既存プランのRename UIが除去されている。
- **現行の山と太陽のIllustrationが維持**されている。
- Plan Listへの自然な導線があり、固定Demoを「最近のプラン」と誤認させない。
- 現行Hero、Palette、Typography、背景、Architecture説明の重要な部分を不用意に削除していない。
- Desktop / MobileでLayoutが成立し、OverflowやActionの埋没がない。
- Keyboard / Focus / Accessible Name / Link semantics / Touch Targetに問題がない。
- 不要なQuery LoadingがHomeの主要Navigationを妨げない。
- Application / CQ Execution / Tracking / Domain Contractを変更していない。
- Browserで実際に確認した内容と未検証事項を区別して報告する。



### 6.1 Before / After・Tests・Evidence

- **Before:** 同期後・実装前のHomeをDesktop（例 1280px前後）/ Mobile（例 390px前後）で表示し、既存Illustrationの色・形・相対配置、Hero、Linkの見え方を記録する。Browserが使えない場合は理由と未確認項目を明記する。
- **After:** 同一ViewportでBefore/Afterを比較。特にHero→Create CTA→List導線の視線誘導、幅不足でのOverflow、Card/Illustrationの縦横比、可読性を確認する。
- **Navigation:** Home→CreateとHome→Listを実際に操作し、RouterLinkの意味、Named Route、ブラウザBack / Keyboard Tab / Focus Visibleを確認する。
- **State:** RenameがHomeから消え、Homeの作成・一覧導線がデモプランのQuery/Retry/Full-screen Loadingに依存しないこと。CreateとListの既存Loading/Error/Trackingを壊さないこと。
- **Tests:** 関連するUI Tests（既存があれば更新）、`npm run typecheck`、`npm test`、`npm run format:indent:check`、必要に応じ`npm run build`。実行できなかった検証を成功と報告しない。
- **Documentation:** Mermaidの矢印はUser Navigationか実行成功時の遷移かを明示。説明やTableからも主要Flowが分かるようにする。既存説明がDiagramでより明瞭になるなら**文意・境界を維持して置換可**。元のInvariantや現行/提案の区別を失わず、GitHubでの描画も確認する。
- **Final:** 変更・検証・未確認事項を最終Commit SHAと紐付け、独立Reviewerが固定HEADで確認できる状態にする。ユーザーの明示的な判断前にMergeしない。

## 7. 実装・検証・PR運用

1. **必須Preflightと最新mainの取り込みを完了**し、Remote HeadとLocal Checkoutを同期する。
2. **同期後の正式Documentationを読んでから**実装前HomeをDesktop / Mobileで確認する。
3. Homeの4項目に限定して最小限のUI改善を実装する。
4. Typecheck / 関連Test / Formatting Check / Browser検証を行い、未確認事項と実測内容を区別する。
5. 実装範囲に合わせ、PR #77のDocumentationとPR本文を必要な範囲で更新する。**既に反映した設計資料を重複して作成しない**。
6. **Mermaidは有用なら積極的に使用する。** 既存説明を置き換えた方が分かりやすい場合も、Invariant / 例外 / Ownership / 現行と提案の区別を維持して置換してよい。GitHub描画を確認する。
7. 許可済みの範囲で実装とDocumentationを意味のある単位でCommitする。Commit数の最小化を目的にしない。
8. PR本文は持続するPurpose/Scope/Acceptanceを、PRコメントは進捗/検証/レビュー履歴を記録する。
9. Commit / Push / PR更新は**ユーザーの明示的な許可と現行Role・Identity・Named Operation契約**を守る。Designer Botの運用とChatGPTからの個人アカウント操作方針を混同しない。
10. 最終HEADで独立Reviewerの検証を受ける。Ready等のLifecycle判断は正式規則に従い、**Mergeはユーザーの明示判断まで行わない**。
11. 最終報告では取り込んだmain SHA、検証対象HEAD、再読した正式Docs、変更Files、Visual Identity維持点、Browser/Tests、残留課題、Commit/PRの直接リンクを記載する。

**今回の対象外:** Quick Create、Draft Domain Contract、Place Illustration Seed / DB実装、実Planの「最近順」Query、全画面のPage Header統一、Create / Edit Form Lifecycle変更、全体Button/Token Library構築、Tracking / LoadingのBehavior変更。


## 付録A. PR #77に公開済みの成果物・引継ぎSnapshot

**このBriefは、過去のChatに貼られた実装指示の再掲ではなく、既にPRへ公開した設計判断・Planned・Scopeを参照してDesignerが着手するための最新引継ぎ入口である。** 実装担当は以下の資料を**既存の成果物として読むこと**。同じ資料をゼロから作り直したり、確認済みの議論を未決に戻したりしない。ただし、同期後のFormal Owner・Code・実Browserで違いを見つけたら理由を示して再評価してよい。

| 既にPRへ反映した成果物 | 内容・役割 | 参照 |
| --- | --- | --- |
| Initial Design System提案（2026-10-29） | `DESIGN.md` §5.1–5.4: Foundations / Components / Patterns / Evolution、Action意味・視覚Priority・Navigation Semantics・段階的共通化、当時のCode-observed Mermaid | [DESIGN.md](../../DESIGN.md) / [Original design commit](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/6ea3d4fce7056fef196b5873c114db8aeee2cfaf) |
| Original UI Audit Plan（2026-10-29） | 画面Inventory、Action Matrix、Journey、Code / BrowserのEvidence区分、候補Sliceの比較 | [Audit plan](travel-planner-design-system-ui-audit.md) / [Original plan commit](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/de778773dfd2905957251057a082a99caaf5993d) |
| 現行mainとの差異＋P1–P3（2026-11-04） | §7の#66 Budgeting / #72 Loading / #83 Tracking / #86 Agent Rulesを踏まえた差異、§8の修正一覧、Home-firstの優先順位、Seed Illustrationの後続判断 | [Audit §7–8](travel-planner-design-system-ui-audit.md) / [Audit update commit](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/983a8589818c27535c7942bd1d6c58296301679c) |
| PR Scope更新 | [PR #77](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/77)本文は**Documentation-onlyから「Design System / Audit + 小さなHome実装」へ変更済み**。既存のUX/Architecture境界・受け入れ条件を参照 | [PR body](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/77) |
| Design Architectの合意・Decision Log | HomeのRename除去、Create/Listの導線、現行CSS Illustrationの維持、Quick Create / Place画像のScope分離、Designer必須Preflightをコメントへ記録済み | [Design decision comment](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/77#issuecomment-6630815707) |
| この詳細実装指示書（前版） | Home実装方針、2つのMermaid（作業Gate・提案Navigation）、実装境界、検証項目を既に追加済み | [Initial brief commit](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/c950c90ff2195988ed4f9db305ffb477b4e115f6) |
| PlannedからのBrief導線とPR追加コメント | Audit §8.1–8.2からこのBriefへリンクし、作業指示の重複を整理。PR会話に資料追加を記録済み | [Plan link commit](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/63efda2fb0984fc6ddae96cd755cf2a345b3c38b) / [Handoff comment](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/77#issuecomment-6630928965) |

**開始時点の公開状態（履歴記録、作業時にはRemote再確認必須）:** 2026-11-04のこのBrief改訂前の#77 HEADは`63efda2fb0984fc6ddae96cd755cf2a345b3c38b`、PRはOpen/Draftで、変更ファイルは`DESIGN.md`、Audit Plan、本Briefの**文書3件**。そのHEADへ最新mainを取り込む作業、HomeのVue/CSS実装、実Browser検証、独立Reviewerの最終HEADレビュー、mainへのMergeは**未実施**。最新SHA・PRの状態・他のAgentによる進展があればそちらを優先する。

### Designerが今回新たに完成させるもの

1. 最初に最新Remoteを確認し、**現行Operation Rulesに従ってmain → PR #77同期**を行う。PR上の既存ドキュメント変更を保護して引き継ぐ。これはmainへのPR Mergeではない。
2. 同期後の正式Document・関連Codeを読み、**`DESIGN.md` §5とAudit §7–8の最新内容**を踏まえて、HomeのBeforeを確認する。古いCode-observed Navigation Diagramと新しい**提案**Flowを区別する。
3. 本Brief §1–3の範囲でHomeのみ実装する。既にPRへ書いたPlanned全項目をまとめて実装する指示ではない。
4. Browser Before/After、検証可能なTests、必要なMermaid / 文書の整合更新、最終HEAD独立Reviewの材料を揃える。PR本文を毎回進行記録で上書きせず、**テスト結果や検証HEADの変遷はPR Conversation側に記録**する。
5. 本作業のGitHub Code Publication / Designer `update-branch`等の許可は各Operationの明示承認と正式ルールで判断する。**既に本チャットでDocがCommitされた事実を、Designerの今後のCommit/Push/Mergeへの包括的な許可として扱わない**。Mergeはユーザー判断とする。

### Mermaidを用いる判断

このBriefの2つの図は、**実装前の作業順序**と**実装後の提案Navigation**をそれぞれ表す。GUIやPRの状態が変われば最新の意味へ同期する。Flow・責務・状態・Dependencyの説明に図が有用な場合は積極的に利用し、既存文章をMermaidへ**置換してよい**。ただし、Invariant、例外、現行Code-observedとPlanned Proposalの区別を失わないこと。正本の変更が不要な箇所まで一括Diagram化しない。