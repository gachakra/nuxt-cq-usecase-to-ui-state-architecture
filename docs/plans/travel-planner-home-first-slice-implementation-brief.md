# PR #77 — Home Entry Point: Designer Implementation Brief

> **Status:** Temporary, task-scoped implementation guidance. **Not** a new Architecture Specification or proof of browser validation.
>
> **Target:** [PR #77](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/77), first **Home UI Vertical Slice** only.
> **Owner:** Designer for UX, Vue Template / Style, semantic HTML, and browser-based evaluation; coordinate any Application Behavior change with Developer / Primary Application Architect.
> **Formal owners:** [DESIGN.md](../../DESIGN.md) for Design principles, [UI Audit / Planned Inventory](travel-planner-design-system-ui-audit.md) for backlog and findings, current `AGENTS.md` and `docs/agent/` for operational rules.
>
> **Goal:** Homeを「新しい旅を始める / 既存の旅へ戻る」入口に整理する。**現行の山・太陽のCSS Illustration、色彩、書体、背景、Visual Identityは維持**する。新しいUI Frameworkや別のデザインへの置換はしない。

## 0. Mandatory preflight — latest main first, latest docs next

**実装前に最新mainをPR #77へ取り込み、その結果のDocumentとCodeを読み直す。** 過去のChat・2026-10-29のPR HEAD・この一時文書を最新の正式ルールの代わりにはしない。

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

## 1. Code-observed starting point — implementationで再検証すること

2026-11-04のmain調査時点:

| 位置 | 現行Codeから分かる事実 | 実装時の注意 |
| --- | --- | --- |
| `app/ui/pages/index.vue` | 固定`TravelPlanDemoIds.Naoshima`をFindし、`TravelPlanRenameForm` / Rename Command / Loading / Toastと`TravelPlanCard`を描画 | Homeが新規作成でなくRename中心。不要になる依存・Watchersを局所的に整理 |
| `app/ui/components/TravelPlanCard.vue` | Display（Illustration / Destination / 日付 / Highlights）とRename Form / Save Emitが同居 | Rename UIを消すためにImageまで消さない。データを捏造しない |
| `app/ui/assets/styles/main.css` | `.plan-card__visual`、`.sun-disc`、`.mountain--back`、`.mountain--front`にIllustrationを定義 | 色・形・重なり・サイズ感を保護。現行見た目をBefore/Afterで比較 |
| `app/ui/pages/travel-plans/new.vue` | 正式なCreateは別Page、成功時にDetailへNavigation | 新規作成CTAは既存Routeへ誘導。Quick Createを実装しない |
| `app/ui/pages/travel-plans/index.vue` | 全プランの一覧と各DetailへのLinkを所有 | Homeに「最近のプラン」の新Queryを無断追加しない |

現行の`.destination-stamp`は`plan.destination`に由来する。デモQueryをHomeから外す場合、**特定のPlace名を固定で描く・無関係な旅を「現在の旅」と呼ぶことを避ける**。Illustration本体のCSS造形を維持し、Data依存のStampは無表示または意味が通る中立表現への調整をDesignerが比較する。Illustrationの「同じ見た目」を守ることと、実データに依存しないHomeへすることの境界を明示する。

## 2. Homeでの目標User Journey

この図は**提案するNavigation**であり、現行mainで実装済みとは扱わない。Create成功の後続Navigationは現行の契約を維持する。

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

## 3. Work items and explicit boundaries

| Work item | 実装 | 対象候補 |
| --- | --- | --- |
| HomeからRenameを外す | 固定DemoのFind/Rename/Form/Toast/Retry/Loading依存を**本当に不要になった範囲だけ**整理する。Application UseCaseは削除しない | `app/ui/pages/index.vue` |
| Primary Create CTA | Named Route経由のSemantic Link、既存Paletteに沿った視覚的Hierarchy | Home Template / 必要最小限のCSS |
| Illustration維持 | CSS Sun/Mountainと視覚構成を保護し、Renameから分離 | `TravelPlanCard.vue`と`main.css`（必要に応じて） |
| 既存プラン導線 | `TravelPlanList`へのLinkと自然なInformation Hierarchy | Home |
| Documentation sync | 変更後のHome Flowを`DESIGN.md`のCode-observed Baselineと整合し、Planned候補を実装済みと混同しない | `DESIGN.md` / Audit Plan / PR #77 |

**Not in this slice:** Quick Create（名前のみ/PlaceのみでDraftを作成）、Create Domain invariantの変更、Recent Plan取得Query/並び順決定、Place Illustration Seed/DB/API、他のPage Header一括統一、Create/Edit Form Lifecycle、Button Variant Framework追加、Tracking Eventの変更、Loading Overlayの仕組みの変更。

**Place Illustrationの後続判断:** 現行テイストのIllustrationをPlaceごとに事前Seedで用意し、当面は編集不可・決定的に自動選択する。画像KeyをDBで永続化するかPresentation側のID MappingにするかはPrimary Architect / Developerと別途協議する。今回HeroのCSS Illustrationを別の生成画像に置換しない。

## 4. Verification and evidence

- **Before:** 同期後・実装前のHomeをDesktop（例 1280px前後）/ Mobile（例 390px前後）で表示し、既存Illustrationの色・形・相対配置、Hero、Linkの見え方を記録する。Browserが使えない場合は理由と未確認項目を明記する。
- **After:** 同一ViewportでBefore/Afterを比較。特にHero→Create CTA→List導線の視線誘導、幅不足でのOverflow、Card/Illustrationの縦横比、可読性を確認する。
- **Navigation:** Home→CreateとHome→Listを実際に操作し、RouterLinkの意味、Named Route、ブラウザBack / Keyboard Tab / Focus Visibleを確認する。
- **State:** RenameがHomeから消え、Homeの作成・一覧導線がデモプランのQuery/Retry/Full-screen Loadingに依存しないこと。CreateとListの既存Loading/Error/Trackingを壊さないこと。
- **Tests:** 関連するUI Tests（既存があれば更新）、`npm run typecheck`、`npm test`、`npm run format:indent:check`、必要に応じ`npm run build`。実行できなかった検証を成功と報告しない。
- **Documentation:** Mermaidの矢印はUser Navigationか実行成功時の遷移かを明示。説明やTableからも主要Flowが分かるようにする。既存説明がDiagramでより明瞭になるなら**文意・境界を維持して置換可**。元のInvariantや現行/提案の区別を失わず、GitHubでの描画も確認する。
- **Final:** 変更・検証・未確認事項を最終Commit SHAと紐付け、独立Reviewerが固定HEADで確認できる状態にする。ユーザーの明示的な判断前にMergeしない。

## 5. If a requirement crosses the Design boundary

UseCase/Execution、Server/DB、Form/Validation、SSR Queryの新しい共有、Analytics Tracking等に変更が必要と判断した場合、勝手に実装を広げず次を報告する。

1. 具体的なUX課題と、現在のCodeまたはBrowserで確認した証拠。
2. なぜ単純なHome Template/Style変更では足りないか。
3. **Application契約を維持する実装案**と、契約変更を伴う代替案。
4. Primary Application Architect / Developerに決めてほしい境界・Semantics。

**Publication note:** このBriefの作成は将来のDesigner BotによるCommit/Push/Mergeの一般許可ではない。対象PR、Role、GitHub操作の許可を確認する。`main`への直接のCommit、#75 Compact Rootへの変更、Secretの閲覧は行わない。
