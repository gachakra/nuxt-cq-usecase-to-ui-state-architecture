# [Nuxt to Next] Home「旅のつづき」UI Reference — 抽出・検証Task

> Status: Draft / 静的Reference Package作成済み・独立Reviewer受入前。実Browser撮影と比較は未実施。
>
> **参照元は固定 `6e38007419f992b5f192ee13cdbe6db3e72048cb`（Nuxt main, 2026-11-20）。** 途中で別SHAへ更新しない。変更が必要なら理由をNuxt側PRで明示する。

## 1. 目的と成果物の境界

Homeの「旅のつづき」の製品UIを、**Nuxt/Vueを知らなくても表示・操作を再現できるUI Reference Package**として抽出する。前例は [Plan List Reference PR #103](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/103) の `package/` と `coordination/` の分離・ReviewerによるVisual/Behavior受入。

この作業は**UI/UXの忠実な抽出**であり、Next側の技術設計・Architecture移植・独立実装の誘導ではない。元アプリのSource/Domain/Execution/HTTP等を変更しない。

- 対象: Home `/` の共通Header/Layout、**「旅のつづき」セクション、Plan Card、全件一覧導線**、表示・操作状態。画面全体の位置関係を示す必要があれば、Heroの製品向け表現や余白を参照に含める。ただし非製品向け紹介文は除外し、代替コピーを創作しない。
- **対象外**: 「新しい旅をはじめる」のRegion Picker・入力・Create操作、保存系、Detail画面の本実装、Nuxtの内部設計・Architecture説明。
- 作業ブランチ: `next/ui-reference/home-journey`。Draft PRとして進め、**mainにはマージしない**。完成パッケージの受領後も、ユーザー指示のないMergeやBranch削除をしない。
- 本Taskおよび`coordination/`は**引き渡さない**。外部へ移すのは最終受入済みの `package/` のみ。

## 2. 参照元（初期調査対象）

固定SHAの現行ソースを実際に読み、関連する共通部品、Visual、Behaviorを確認する。

- `app/ui/pages/index.vue`：HomeのDOM、Hero、状態別表示、Preview候補の選定。
- `app/ui/components/TravelPlanListCard.vue`：Card、画像、Date、Status、Link、見出し階層。
- `app/ui/layouts/default.vue`：共通Header、Navigation、Page Layout。
- `app/ui/assets/styles/main.css`、関連するSVG / Fonts：色・共通Style・Illustration。
- `app/ui/parts/Button.vue`、共通Toast・Error表示等の視覚・操作表現。
- `DESIGN.md`、既存製品仕様・UI実装、実Browserでの表示結果。元の内部実装語彙は成果物へ転記しない。
- Plan List Referenceの受入済みPackageは、共通Card / Header / Palette / Assetの見た目や操作を再利用・参照する材料になる。ただしHome固有の状態・文言・配置をPlan Listで置換しない。

## 3. 生成物の予定

```text
docs/next-ui-reference/home-journey/
├── package/                      # 引き渡し対象 / 受入前は作業中
│   ├── README.md                 # 参照の使い方・Viewport/状態の説明
│   ├── index.html                # 製品向け通常表示の純粋HTML
│   ├── states/                   # Empty / no-eligible / Loading / Error 等
│   ├── styles/                   # 共通StyleとHome固有Style
│   ├── assets/                   # 使用する画像/SVG（必要なものだけ）
│   ├── fixtures/                 # 表示用データと各状態の再現条件
│   ├── screenshots/              # 実BrowserのDesktop/Mobile Screenshot
│   └── behavior.md               # 表示・選別・操作・Accessibility
└── coordination/                 # Nuxt側作業・独立検証用／引き渡さない
    ├── task.md
    ├── review-checklist.md
    ├── source-record.md
    ├── handoff.md                # 完成後、中立な引き渡し説明を記録
    └── evidence/                 # 元実装との比較用Capture等（必要時）
```

パッケージには元リポジトリURL/固定SHA/内部コードPath/Architecture説明/Agent議論を含めない。元画面にあるアーキテクチャ紹介のHero本文・Footer・説明ストリップ等は製品用の参照から除く。画面の余白・背景・位置関係への影響は`coordination/source-record.md`で検証し、表示を無断で創作しない。

純粋なHTML/CSS/静的状態ページは**外観参照**であり、実際のFetch、Toast、Retry、Navigation、Focus制御が実装済みという主張にしない。

## 4. 製品として記録する振る舞い

- 「旅のつづき」に旅行中・今後の旅行を**最大3件**表示する。日本時間の今日を基準とし、終了済みは除外。旅行中は終了日の近い順（同じ終了日は取得結果順を維持）、出発前は取得結果順を維持する。
- Cardは「旅のつづき」内に適切な見出し階層で表示する。Plan Listとの共通表示内容（タイトル・期間・状態・地域・表紙・Detail Link）と、Home固有の件数制限を区別する。
- **初回Loading**：セクション内「旅行プランを読み込み中…」。全画面のLoading Overlayへ勝手に置き換えない。
- **全Planが0件**：「旅行プランはまだありません。」と最初のプラン作成Link。
- **Planは存在するがPreview対象が0件**：「旅行中またはこれから出発する旅行プランはありません。」。
- **取得失敗**：セクション内Alert「旅行プランの読み込みに失敗しました。」＋「再試行」Button。Toast等も実際のブラウザ挙動を確認して記録する。
- **対象あり**：PreviewのCardと「すべてのプランを見る」Link。取得状態に関係なく利用できる導線も区別する。
- Display FixtureのDateは、テスト時の「日本時間の今日」を明示する。現在日付に依存して結果が変わるSampleを、固定3件の不変仕様として誤認させない。
- SSR/Hydration、Keyboard、Focus、Mobile、長文、多地域、画像なし、ErrorからのRetry、SPA遷移時の表示を、確認できた範囲で記録する。未検証は未検証と書く。

## 5. 抽出・Reviewer・引き渡しの手順

1. CoordinatorがBranch/HEAD/作業Checkoutを確認し、抽出担当と独立Reviewerの作業境界を調整する。
2. 抽出担当が元の製品画面を固定SHAで調査し、`package/` にHTML/CSS/Asset/behavior/Fixture/スクリーンショットを作成する。対象外の「新しい旅をはじめる」を含めない。
3. 独立Reviewerが固定SHAの元画面と静的PackageのDOM・文言・スタイル・画像・各状態を比較する。Review対象SHAと元SHAを記録し、未解決差分をNuxt側PRで指摘する。
4. 必要な差分を修正・再撮影し、Reviewerが**引き渡し受入可否**を明示する。スクリーンショットは実ブラウザ撮影したものだけを登録する。
5. 受入確認後、`package/`だけを製品Referenceとして提供する。Nuxt側`coordination/`やPR/レビュー履歴は受け渡さない。

Nuxt側ReviewerへNext実装手法を提案させない。ReactのComponent構造、Server/Client取得、Architecture、Library選択は引き渡し対象ではない。

## 6. 受入条件

- Home「旅のつづき」の通常/Loading/Empty（全件0）/対象0/Error/Retry等の**製品挙動**が独立して読み取れる。
- 共通Header/CardとHome固有の余白・文言・Responsive・A11y・Focusが元画面と照合済み。
- HTML/CSS/SVG/Fixtureで静的表示が再現可能で、Desktop/Mobileの実Browser Captureと撮影条件がある。
- UI以外のNuxt実装・Architecture説明・Source来歴・作業議論は`package/`に含まれない。
- Reviewerが元固定SHA・成果物固定SHA・残る差分を記録し、Handoff受入可否を明示する。
- このDraft PRは**参照資料の抽出と品質検証専用**。実アプリの変更やNext側実装は行わず、マージしない。
