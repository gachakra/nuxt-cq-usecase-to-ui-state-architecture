# PR #77 — Home・共通 UI・Place Illustration 実装指示書

[PR #77](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/77) の実装範囲と受け入れ条件を定める。デザイン原則は [DESIGN.md](../../DESIGN.md)、後続候補は [UI Audit / Planned](travel-planner-design-system-ui-audit.md)、実装規約は [AGENTS.md](../../AGENTS.md) と各 Formal Owner を参照する。

## 1. 着手・公開・レビューの順序

着手前に最新 main と PR の Remote HEAD を確認する。作業 Checkout の Branch、HEAD、未コミット・未公開差分を照合し、最新 main が祖先にあることを確認する。取り込みが必要な場合は担当 Role の [GitHub Operations](../agent/github-operations.md) と [Checkout Preflight](../agent/codex-orchestration.md#作業開始再開時のcheckout確認と開示preflight) に従う。

```mermaid
flowchart TD
    A["最新 main・PR HEAD・作業 Checkout を照合"] --> B{"最新 main を含むか"}
    B -->|"取り込みが必要"| C["許可済み Bot 経路で main を PR Branch に統合"]
    B -->|"取り込み済み"| D["Remote と Local HEAD の一致を確認"]
    C --> D
    D --> E["同期後の Formal Owner・差分・Tests を再読"]
    E --> F["Developer と Designer が担当範囲を実装"]
    F --> G["検証・公開 HEAD を固定"]
    G --> H["独立 Reviewer が対象 HEAD を検証"]
    H --> I["ユーザーが Merge を判断"]
```

同期や権限に問題があれば既存差分を保護し、原因を特定する。同期後は `AGENTS.md`、`DESIGN.md`、本書と Audit、[CQ](../architecture/03-cq-usecases-and-execution.md)、[Presentation](../architecture/04-presentation-and-ui.md)、[Transport](../architecture/05-transport-and-api-boundary.md)、[UI Composition Units](../architecture/10-ui-composition-units.md)、関連する Agent Rules を実装に適用する。

Developer は Home の Execution、日付 Formatter の復元、Place ID と Asset の対応、Tests を担当する。Designer は Home / Card / Place List / Header の表示・操作、SVG、実画面を担当する。Home の同じ Vue ファイルは Script を確定してから Template と Style を編集する。最終の検証結果とレビューは対象 SHA を付けて PR に記録する。

## 2. Home と一覧の表示

ユーザーの参考画像から、Header、Hero、新規作成、旅のつづき、一覧リンクの順序と横長カードの配置を採る。Michi のロゴ、Cream / Moss / Coral、書体、背景、山と太陽の CSS Illustration は現行の表現を使う。

- Header から Home、プラン一覧、場所一覧へ移動できる。Hero の見出しに山と太陽を添え、その下の「新しい旅をはじめる」に横幅のある Create Link を置く。
- 「旅のつづき」は既存の一覧 API から全件を取得し、日本時間（`Asia/Tokyo`）を基準に下表の順で最大3件を表示する。各グループで並び順の基準日が同じ場合は API の順序（開始日、同じ開始日は ID の昇順）を保つ。候補が1件以下なら、その件数だけを表示する。
- Home と Plan List は同じ `TravelPlanListCard.vue` を使う。カードは受け取ったプランのタイトル、日程、目的地、状態、装飾用 Illustration と Detail への Link を描画する。取得、再試行、件数、並び順は各 Page が所有する。
- Home は取得中、取得失敗、プラン自体が0件、旅行中・これからのプランが0件を区別する。取得中と失敗の影響はプレビューに留める。失敗時は局所 Retry、プラン自体が0件のときは最初のプランを作成するリンクを示す。上部の Create Link と「すべてのプランを見る」はどの状態でも使える。

| 優先順位 | 対象 | 並び順 |
| --- | --- | --- |
| 1 | 開始日 ≤ 今日 ≤ 終了日 | 終了日が近い順 |
| 2 | 開始日 ＞ 今日 | 開始日が近い順 |
| 対象外 | 終了日 ＜ 今日 | Home の候補から除く |

終了日は現行の Domain・HTTP・保存契約で必須。日程未確定の Draft は [UI Audit §8.2](travel-planner-design-system-ui-audit.md#82-未実装と後続判断) の後続候補とする。

```mermaid
flowchart LR
    U["TravelPlanListUseCase"] -->|"一覧データ"| H["Home QueryExecution"]
    U -->|"一覧データ"| L["Plan List QueryExecution"]
    H -->|"旅行中・これからの最大3件"| C["TravelPlanListCard"]
    L -->|"全件"| C
    C -->|"Link"| D["Plan Detail"]
```

Home の `travel-plan:home-preview` と一覧の `travel-plan:list` は独立した AsyncData Key とする。各 Route が取得状態、失敗、再試行を持ち、同じ Key に異なる navigation blocking policy を設定する必要がなくなる。Home は `initial: 'server'` で SSR データを hydrate し、`lazy: true` でクライアント遷移後の自動取得を待たずにページを表示する。失敗時は Inline とクライアント側の Error Toast を使い、Retry は同じ Query の `refresh()` に委ねる。各状態は Execution から導出する。

Home の初回 SSR と hydration は同じ基準日を使う。クライアント遷移で Home を開くときは、遷移時の日本時間で基準日を求める。プレビューの選択は Page 内で行う。取得量の後続判断は [UI Audit §8.2](travel-planner-design-system-ui-audit.md#82-未実装と後続判断) に記載する。

`UtcMonthDayFormatter` は UI 共通の `ja-JP`・UTC 月日表示として従来の実装を復元する。カードの日程は年を含む `YYYY-MM-DD` を維持する。

## 3. Place Illustration

場所一覧では Seed の Place ID に対応する固定 SVG を表示する。

| Place | モチーフ |
| --- | --- |
| 清水寺 | 山腹の本堂と舞台 |
| 伏見稲荷大社 | 連なる鳥居 |
| 地中美術館 | 地形に埋め込まれた幾何学的な建築 |

ID と URL の対応は UI の表示規則として管理し、未登録 ID には汎用の風景を使う。SVG はアプリに同梱する。Domain、Seed の内容、HTTP DTO、保存形式は既存の契約を使う。Plan Card は目的地を文字列として表示し、代表する Place の指定がないため汎用の風景を使う。既存の場所一覧・プラン一覧の Analytics は現在のイベント境界を維持する。

## 4. 実装範囲と残る判断

Create / Edit のハイライト、`TravelPlanVisitInput` の未保存選択、`TravelPlanVisits` の即時削除は、共通 Part `RemoveItemButton` を使う。Part は対象を含む label、disabled、click のみを公開し、薄い丸枠の ×、44px の操作領域、Focus と disabled 表示を所有する。処理対象と可否は caller が決め、Form の変更は一括保存、Detail の Visit は既存の Command と Query refresh を使う。

通常の内部 Navigation は枠付きの `ui-nav-link` と行き先のラベルで表す。新規プラン作成への Link にだけ ＋ を添え、Home の Create Link では一つにする。Card の「プランを開く ›」と、項目追加の Secondary Button を使う。

| 状態 | 対象 |
| --- | --- |
| 実装済み | 固定デモプランの Rename UI を Home から外し、既存 Create へ誘導する Home。実プランのプレビュー、共通 Card、場所一覧の固定 Illustration、共通 Formatter、項目削除 Part、内部 Navigation の統一 |
| 未実装 | 名前だけ・場所だけの Quick Create、永続 Draft、ユーザーによる Illustration 編集、場所選択 UI への画像展開 |
| 後続改善候補 | Page Header / Action Area の残る横断監査、Back / Cancel の意味、追加の Accessibility / Feedback 改善、Plan Card 画像の個別化 |

Plan Card 画像の個別化は [UI Audit §8.3](travel-planner-design-system-ui-audit.md#83-plan-card-の画像の個別化に向けた比較) で、UI の Plan ID 安定選択と代表 Place ID / Cover Image ID の明示契約を比較する。本 Slice は既存の汎用画像を使用する。

## 5. 受け入れ条件

- Home の SSR と hydration は同じ基準日で、旅行中、これからの順に最大3件を表示する。一覧では過去分を含む全件を表示する。Create / Detail / Plan List へ移動できる。
- 取得中・失敗・空を区別し、Retry で回復できる。プレビューが使えないときも、Create と一覧へのリンクを利用できる。
- Place List に3種類の SVG が表示され、未登録 ID は固定の汎用 SVG へフォールバックする。
- 4利用元の項目削除は共通 Part から既存の Action へ接続し、未保存入力の削除と即時 Command の違いを保つ。削除ボタンの accessible label に対象を含め、Form の submit を開始しない。disabled 中の click を抑止し、Keyboard / Focus / Hover を確認する。
- Home / Plan List / Place List / Create / Edit / Detail / Budget の通常 Navigation は装飾矢印を外し、枠と Link semantics を保つ。新規作成の ＋ が重ならず、Card の「プランを開く ›」を表示する。
- Desktop / Mobile で Home・Plan List・Place List を確認する。長いタイトルと目的地、画像、折り返し、横方向の Overflow、Keyboard、Focus を確認する。
- Create / Edit / Detail / Budget の Navigation と項目操作も確認する。320px 幅でハイライトの入力領域を確保し、削除ボタンの44px の操作領域と項目追加の間隔を保つ。
- `npm run typecheck`、`npm test`、`npm run format:indent:check`、Build、実 Browser 検証を行い、実行済み項目と未検証項目を区別する。独立 Reviewer が最終の公開 HEAD を固定して検証する。
