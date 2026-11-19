# [Nuxt to Next] Plan List UI Reference Package — 作業指示

## 目的と成果物の境界

現行の旅行プラン一覧（Plan List）から、フレームワーク非依存の **UI Reference Package（UI参照パッケージ）** を抽出する。完成した資料だけで、別実装の担当者が画面の見た目・操作・表示状態を再現できることを目標とする。

これは **UI / UX の引き渡し** であり、Nuxt/Vue のソースコード、CQ UseCase / Execution、Context / Kernel / Capability の設計・状態管理・Repository / Provider 等の実装方針を移植する作業ではない。対象のNuxtアプリ実装・仕様は変更しない。

- 作業Branch: `next/ui-reference/plan-list`
- PR: `[Nuxt to Next] Plan List UI Reference`（Draft、**マージしない**）
- 元実装の基準SHAは作業開始時に `main` を固定・確認し、`coordination/source-record.md` に記録する。途中で変化しても無断で参照元を切り替えない。
- 通常のRepository指示・権限境界・Checkout preflight を守る。ユーザー許可なく `main` に変更を加えない。

## 参照する実装

初期調査対象。必要に応じて関連するUI部品・Formatter・テスト・正式仕様を調べる。

- `app/ui/pages/travel-plans/index.vue`
- `app/ui/components/TravelPlanListCard.vue`
- `app/ui/layouts/default.vue`
- `app/ui/assets/styles/main.css`
- `app/ui/assets/illustrations/PlaceIllustration.ts` および対応する `.svg`
- `app/ui/parts/{LoadingOverlay,RefreshButton}.vue`、Navigation・Toast等の表示仕様
- `DESIGN.md`、Plan Listに該当する正式なProduct/UI仕様と既存テスト

## ディレクトリ構成

```text
docs/next-ui-reference/plan-list/
├── package/                  # 実装先に渡すもの。自立して読めること
│   ├── index.html            # 純粋なHTML5・代表的な通常表示
│   ├── styles/
│   │   ├── shared.css
│   │   └── plan-list.css
│   ├── assets/               # 使用するSVG・画像を同一バイトで複製
│   ├── screenshots/          # 実ブラウザで撮影したDesktop / Mobile等
│   ├── fixtures/             # 通常・Empty等を再現する製品向けサンプル
│   ├── behavior.md           # 状態・操作・遷移・Accessibility
│   └── README.md             # 読み方、状態再現、撮影のViewport等
└── coordination/             # この作業環境にのみ残す
    ├── task.md               # この指示
    ├── review-checklist.md   # 独立Reviewerの確認項目
    ├── source-record.md      # 元SHA、元Path、意図的差分、未検証事項
    └── handoff.md            # 引き渡し時の指示案と境界確認
```

必要なファイル・State variantは実装を確認して決める。`package/` 内に、元リポジトリのURL、内部Source Path、Commit SHA、Agent運用履歴、CQ / Vueの設計説明を混入しない。内部の来歴は `coordination/` にのみ保持する。

## HTML / CSS / Assets

- HTMLは実際の DOM とSemantic HTMLを基準とする。共通Header、Navigation、一覧Page Header、Action Area、Status / Error / Empty、Card、Footerを含める。Vue Directive、Nuxt固有属性、イベント式、Framework hydration markupを含めない。
- 元の Class 名、DOM階層、Text、ARIA、見出し階層、Link/Button semantics を可能な限り維持する。ただしコンポーネント階層は受け手に強制しない。未実装のリンク・動かない操作を「実装済み」と装わない。
- 既存の共通CSS・Page/Card/LayoutのStyleから関連規則を抽出し、色、フォント、余白、Border、Radius、Hover/Focus/Disabled、Media Queryを保つ。Scoped selectorを純粋CSSに変換するための必要最小限の調整だけを行い、無関係なCSSや特定Framework用Styleを持ち込まない。
- 使用するSVG・画像は同一ファイルを複製する。Illustrationの割当は製品挙動として文章化し、内部の型・モジュール構成は持ち込まない。Asset名と参照Pathは参照パッケージ内で有効にする。
- Headerの `Architecture prototype`、FooterのNuxt/CQ等、アーキテクチャ紹介用の文言は製品UIから除外する。一般ユーザー向けの代替文言を勝手に決めず、除外を `coordination/source-record.md` に記す。
- `index.html` は少なくとも通常表示を見られるものとし、追加Stateを別HTML/Fixture等で再現する方式は作業中に明示する。静的マークアップだけで実動作を証明したことにしない。

## Behavior / Fixtures / Screenshots

`package/behavior.md` で、内部API名を使わず利用者に観測可能なルールを記載する。

- 一覧の取得結果の表示順（取得結果順を保持する仕様を確認）、成功0件のEmpty、初回Loading、再取得Pending、失敗のError、再試行・再取得の可否。
- 各CardのTitle、Status（準備完了/下書き）、開始日/終了日、複数地域の表示、Visit順に最初の割当済みIllustrationを探して採用し、未割当ならFallback。
- 新規プラン作成へのNavigation、Plan CardのタイトルLinkとカード全体のクリック領域、HeaderのNavigation。
- LoadingOverlay、RefreshButton、Alert/Toast、aria-busy、Focus、Keyboard、Mobileでの折返し。Errorと既存Dataが同時に残る場合等は実挙動を確認し、安易に一般論で置き換えない。
- 本来のPlan Listに存在しない機能は追加しない。未実装の遷移先についてはURL・目的を仕様に残し、参照HTMLが実アプリであるかのような偽装を避ける。

`screenshots/` は実ブラウザ撮影だけを置く。DesktopとMobileのViewport、ブラウザ、使用Fixture、撮影対象（元実装/静的HTML）を記録。実ブラウザが使えないときはスクリーンショットを捏造・代用せず未取得と記録し、完了要件を満たしていないことを報告する。追加のError/Empty/Loading画像も、実際に再現できた場合のみ撮影する。

## 担当・レビュー・引き渡し

1. Coordinator はCheckout/Branch/HEADを開示し、作業を具体的に分担する。必要なら単独Developer/Designerに委任し、同一ファイルの同時編集を避ける。
2. DeveloperはHTML、必要な動作仕様/Fixture、CSS抽出の基礎を作成する。Designerは画像・Visual Parity・Responsive・操作/Focusを検証し、許可された範囲でHTML/CSSを改善する。
3. Nuxt側の独立Reviewerに、このPRの対象固定SHAの資料を評価してもらう。忠実性・意図的差分・Framework独立性・引き渡し漏れを確認し、PRコメントで議論してよい。PRがDraftでも作業途中の論点整理は許可する。Reviewerのコード書き込みやMergeは要求しない。
4. 指摘を修正して再評価し、`coordination/source-record.md` に元SHA、確認方法、未検証事項を残す。
5. 引き渡すものは `package/` の内容と、元のアーキテクチャ・来歴・Agent議論を含まない中立な最終指示のみ。`coordination/` とNuxt側PR/Reviewのリンクは引き渡さない。
6. 参照パッケージの受領と必要ファイルの整合が確認できた後、このNuxt側PRは未マージでクローズする。引き渡し前に成果物のBranchを削除しない。

## 受入条件

- 静的HTML＋CSS＋画像で、代表的な通常表示を実際に再現可能。
- 実際のDesktop/Mobileスクリーンショットと撮影条件がある（未取得の場合は未完了）。
- Loading / Error / Empty / Success / Refresh / Navigation / Keyboard / Focusの契約が確認可能。
- 画像とFallbackの選択、表示文言、Semantic HTML、Responsiveが元実装と照合済み。
- Nuxt固有の実装・Architectureや出典・作業議論が引き渡し資料に残らない。
- Reviewerの独立確認結果と残差が作業側に記録され、完成したPackageだけで実装先が着手できる。

PR本文はTaskの目的・Scope・受入条件など長期有効な情報に限定する。最新HEAD、CIの進捗、レビュー待ち等はPR本文を毎回書き換えず、GitHubのChecks/Reviews/必要なConversationで扱う。
