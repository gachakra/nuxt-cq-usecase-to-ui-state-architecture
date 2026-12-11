# Presentation and UI（プレゼンテーションとUI）

Presentation は UseCase より UI 側に位置し、Context 固有の UI 表現 / 適応 / 編集上の意味 を所有する。

具体的な描画 / route 構成 は `app/ui/` が所有する。

```text
Context Presentation
→ UI-purpose representation / adaptation

app/ui/
→ Page / Widget / Component composition / rendering
```

## Route Name と Navigation（ルート名と遷移）

Page / Route の所有者は `app/ui/`。画面遷移の named route は
`app/ui/support/navigation/RouteName.ts` の `as const` Object + 同名 Literal Union Type に集約し、
`RouterLink` / `NuxtLink` / `navigateTo` から `RouteName.TravelPlanDetail` のように参照する。

Nuxt `definePageMeta({ name: '...' })` の route name は build-time extraction のため、
Page 側の定義は静的 string literal を維持する。Navigation 側と Page 側の name の一致は
`tests/ui/RouteName.test.ts` で検査し、実際の route generation は Nuxt build でも確認する。
Home は `index.vue` の自動生成 route name `index` を利用する。Home のリンクから Create、プレビューした Plan の Detail、Plan List へ進める。
旧固定デモ redirect `/travel-plan/edit` は削除済みで、存在しない旧 URL は新 Edit へ転送しない。

Route Name は Navigation identity、QueryExecution key は Query cache / state ownership の identity であり、
Page と Query を 1:1 に対応させたり、同じ定数集合へ統合したりしない。

`app/ui/layouts/default.vue` は Michi #nuxt の Sticky Header、共通 Navigation、main、Footer を所有する。
Header は左の Brand Group（Brand Link と補助ラベル）と右の Navigation に分かれ、狭幅では Navigation が次の行へ回る。
現在地は named route から導出し、リンク先と同じ Page は `aria-current="page"`、旅行プラン配下での一覧 Link は
`aria-current="location"` を使う。Header の操作計測は各 Navigation Link の既存の行き先と対応する。
Layout はブラウザで Header 高さを計測し、読み込み表示、Toast の表示位置、文書のスクロール余白が同じ高さを参照する。

## Presentation ownership（プレゼンテーションの責務）

責務が実際に存在する場合、次の 用途に基づくディレクトリ を使用できる。

```text
contexts/.../presentation/
├─ presenters/
├─ view-models/
├─ converters/       # optional
├─ states/           # optional
├─ options/          # optional
└─ validations/      # optional
```

Preset 雛形 にはしない。

## Presenter（UI への適応）

Application / Domain 側の data / 状態 を、UI が扱いやすい ViewModel や リアクティブな Presentation 状態 へ適応する。

Presenter は 純粋関数 に限定しない。

```text
Query / Domain Data
→ Presenter / useAsXxxForm
→ reactive XxxForm
```

例えば `useAsXxxForm` は reactive adaptation / editing ライフサイクル を所有する Presenter。

```text
presentation/presenters/useAsTravelPlanContentForm.ts
```

`useAsXxxForm` に QueryExecution object 全体を渡すことを 既定 にせず、原則として `query.data` 等の リアクティブな source / value を入力にする。Presentation が Execution 仕組み 自体へ不必要に結合しないため。

Query 再取得 時に編集中 Form を 置き換えるか、初期化だけに使うか、編集中の変更 を維持するかは 外部から観測できるライフサイクル上の意味 なので Presenter / Vertical Slice ごとに明示する。

## ViewModel / Form（UI用データモデル / フォーム）

ViewModel は Entity-oriented ではなく UI 用途に基づく に命名する。

```text
UserEditForm
UserEditOverview
UserListItem
UserSearchResult
RegionOption
```

`XxxForm` は ViewModel の一種であり `presentation/view-models/` を 標準配置 とする。Form 専用の 包括的な `forms/` ディレクトリ を作らない。

Presentation 内だけに存在する未保存入力は Domain Draft ではなく Form として扱う。

```text
UserEditForm
= current UI editing representation

UserEditDraft
= server-side persisted WIP with 独立した同一性 / ライフサイクル
```

TravelPlan の Create / Edit は共通 Form を使い、選択に既存 Visit ID があれば保持する。作成は Place ID 一覧、更新は既存 ID を含む Visit 一覧という別 Application Input に変換し、HTTP DTO を Form から参照しない。

Budget Page は見積 Form と上限 Form を Page instance ごとに所有する。Query は表示用 snapshot、Form は未保存入力であり、別操作の成功後 refresh で編集中の入力を暗黙破棄しない。削除済み Visit の関連を保つ編集では関連 field を省略し、明示解除は Form companion から Application changes に変換する。表示用の関連文言・金額表記は Presentation が所有する。

見積 Form は、一覧上部の追加、編集中の行、一覧の復旧欄のいずれか一箇所に表示する。PageModel は未保存入力と編集対象 ID を持ち、保存可否を Query と Form から導出する。
取得成功で編集対象が一覧にない場合は保存を止める。取得失敗でも入力を保持し、一覧の復旧欄から取り消せる。
Update が成功したら既存の必須再取得を行う。Page は結果の ID を編集操作の Focus 復帰に使い、操作ロックの解除後に同じ行、一覧見出し、または Query の復旧案内へ移す。

上限 Form は、初回取得・未編集時の取得成功・自身の保存成功で値を採用する。PageModel は最後に Form へ実際に適用した raw 文字列を基準として保持し、現入力が基準と同じなら再取得した最新設定へ追従する。空欄（未設定）と `0` は区別し、基準と異なる入力は無効値や別表記も含めて保持する。dirty 中に受信しただけの Query 値では基準を進めず、元の基準値へ戻した後の次回取得成功で最新設定を採用する。取得失敗では入力・基準とも変更しない。

## Concept-owned Presentation conversion（プレゼンテーション概念が所有する変換）

ViewModel / Form にとって 標準的かつ一意な 純粋な変換 は 同名の companion object が所有してよい。

```text
TravelPlanContentForm.fromPlan(...)
TravelPlanContentForm.toInput(...)
```

title 一項目の Rename Form は `TravelPlanRenameForm.copy(source, title)` で新しい Form を返す。
現在の入力は必須の raw string とし、partial object や trim / validation をここへ持ち込まない。

Pure conversion が独立 責務 になった場合だけ `presentation/converters/` へ分離する。

導入候補:

```text
複数の変換元 / 変換先表現
複数の変換方針
大きな変換ロジック
外部依存
独立した再利用
```

用語を分ける。

```text
Presenter
= Application / Domain data / state
  → UI ViewModel / リアクティブな Presentation 状態 への adaptation

Converter
= Presentation model
  ↔ Application / Domain representation の independent 純粋な変換

Mapper
= transport / persistence representation
  ↔ Domain / Application value の mapping
= Infrastructure ownership
```

Pure conversion だけを担当する object を Presenter と呼ばない。

## Presentation State（プレゼンテーション状態）

`presentation/states/` は **リアクティブなものの置き場ではない**。

Presenter / ViewModel / PageModel / component 内のローカル状態 / app-wide Store のどれにも自然に所有されず、Context Presentation に属する 独立した状態概念 が成立する場合だけ導入する。

導入条件の例:

```text
独立した同一性 / ライフサイクル
multiple Presentation consumers share same state identity
reset / replace / dispose owner can be explained
外部から観測できるスコープ / ライフサイクル can be explained
Context Presentation に reusable meaning がある
```

候補:

```text
Context-specific Navigation Selection
Comparison State
Reusable Interaction Mode
```

置かないもの:

```text
component 内のローカル状態
page 固有の連携処理
Execution data / error / status / isPending の mirror
Application / Domain → UI adaptation mechanism
application 全体の共有状態
Repository / HTTP
UseCase orchestration
```

### TravelPlanStartForm と共有 State（PR #110）

TravelPlan の `presentation/view-models/TravelPlanStartForm.ts` は Home で作成を始めるための未確定入力を表す。pure な companion の `new()` で空の地域配列を生成する。保持方法や Navigation を ViewModel に組み込まない。

`presentation/states/useTravelPlanStartFormState.ts` は、同じ Nuxt App instance 内の Home / Create が共有する、この Form 固有の State identity を提供する。通常の Form adapter を `states/` へ移す例ではない。Home の Page instance を離れても選択を保持し、Create の作成成功を reset の契機とする独立した lifecycle があるため、この directory を使用する。

- SSR request ごとに隔離し、初回 Hydration は SSR の値を引き継ぐ。同一 App 内の SPA 再訪では保持し、ブラウザのリロードでは空に初期化する。
- Home は入力を編集する。Create は遷移時の URL を検証して別の Page-local Form を初期化し、以後の編集を Start Form に書き戻さない。
- 作成の中止・失敗では Start Form を保持し、作成成功時に Create Page が `TravelPlanStartForm.new()` で reset する。永続 Storage や Home の URL との同期は行わない。
- 実装には Nuxt の `useState` を使うが、App-wide Store ではない。共有 mechanism と意味上の State scope を区別する。Widget は Controlled Widget として caller の入力を扱い、共有 State の取得・reset や Route を知らない。

| State の分類 | TravelPlanner での具体例 | Owner / lifetime |
| --- | --- | --- |
| ViewModel | TravelPlanStartForm | 入力の構造・初期値。保持方法を知らない |
| Context Presentation State | useTravelPlanStartFormState | TravelPlan / current Nuxt App。作成成功時 reset |
| Page-local Form State | TravelPlanContentForm の編集値 | Create / Edit の各 Page instance |
| Page-local Navigation State | isMovingToCreatePage | Home から Create への遷移中だけ |
| Component-local State | RegionSearch の検索文字列・Popup・Active Option | RegionSearch instance |
| URL State | Create の region query | 初期入力を運ぶ Route 契約 |
| Execution State | Home の preview Query、Create の作成 Command | 対応する Execution |
| App-wide Store | AppShell 等（将来候補） | application 全体の共有 UI。今回未導入 |

#### 設計の変遷と採用理由

初期実装では Home の選択順を URL query に毎回反映し、履歴から Back 時に復元した。連続選択と CTA の競合に対応するため、非同期の `router.replace()`、一時的な `pendingSelection`、`changeDestinationRegions()`、`startPlan()` による完了待機・選択順の再照合が必要になった。Widget 統合により地域選択の重複は解消したが、Home に残る同期処理を改めて検討した。

Home の選択値は画面を識別する URL State ではなく、Create へ進む前の入力 Form である。リロードで未確定入力を復元する要求はなく、むしろ初期化する。Page-local `ref` にすれば単純になるが、Create から Back した場合の復元を失う。CTA 時にだけ Home の履歴へ書く案でも URL が入力の保存先になる。KeepAlive は Form 以外の Page / Query lifecycle まで保持し、History State や sessionStorage は履歴・リロード時の意味が異なる。Pinia や新規 Store framework もこの規模では必要ない。

そこで、ViewModel とその共有 lifetime を分離し、Context Presentation State として `useState` を選択した。URL は Create への初期値引き継ぎ時だけに使う。Home の URL 同期・一時 State・完了待機・再照合を削除でき、`moveToCreatePage()` は画面遷移に集中する。`isStartingPlan` は作成 Command と紛らわしいため、Page-local な `isMovingToCreatePage` とした。

この経緯は実際の Vertical Slice から State concept が必要になった例であり、すべての Form に共有 State を追加したり、URL State を避けたりする一般規則ではない。

## Selectable options（選択肢表現）

選択 UI 表現 自体は ViewModel。

```ts
export type RegionOption = {
  label: string
  value: RegionId
}
```

単純かつ標準的な 選択肢生成 は 同名の companion を第一選択にできる。

`presentation/options/` は ordering / availability / disabled reason / context-dependent filtering / localization 等の independent option-set 方針 が成立した場合のみ導入する。

## Presentation validation（プレゼンテーションの検証）

`presentation/validations/` は 編集 UX のための 任意の検証方針 を置く。

```text
Frontend Presentation の検証
= UX feedback / operation suppression

サーバー側の最終検証
= latest authoritative state に対する business rule enforcement
```

Frontend の状態は stale になり得るため、Presentation の検証 を サーバー側の最終検証 の代替にしない。

Form 固有で一意な 純粋な検証 は Form companion が所有してよい。

```text
TravelPlanContentForm.isValid(form)
```

Rule 数や 方針 が増え、独立 責務 になった場合だけ `validations/` へ分離する。

現在の TravelPlan Create / Edit は、複数 field にまたがる独立した validation policy を共有する具体例。
Page が利用する concept-owned API は Form companion に残し、検証の実体へ薄く委譲する。

```text
Page
→ TravelPlanContentForm.isValid(form)
  → presentation/validations/TravelPlanContentFormValidation.isValid(form)
    → support/DateTime/DateTimes.isValidYmd(date)
```

Validation は Create / Edit の入力 field の構造だけを受け取る。runtime dependency は Form → Validation とし、
Validation から Form companion を呼び戻す cycle を作らない。これは独立 policy が成立したときの
配置例であり、すべての Form に専用 Validation file を要求するものではない。

| Owner | TravelPlan Edit で所有する責務 |
| --- | --- |
| Support の `DateTimes.isValidYmd` | 指定形式の年月日の実在性。default は `YYYY-MM-DD`、対応形式は `YmdFormat` が列挙し、日付間の順序や Form の規則は知らない |
| `TravelPlanContentFormValidation` | 出発日の実在性と、帰着日を指定した場合の実在性・`startDate <= endDate`、他 field の Form content validity を判定する。入力は変更しない |
| `TravelPlanContentForm.orderDates` | 両日付が有効で逆順のときだけ、新しい Form を返す pure / non-mutating な入力表現の調整 |
| Page | 両 date input の `change` 後に調整を実行する timing と、Execution lifecycle を含む `canEdit` / `canSave` |

`orderDates` は Form 全体の validity を前提にせず、`fromPlan` / `isValid` / `toInput` から
暗黙には呼ばない。具体的な入力・保存 policy と検証範囲は
[TravelPlan Edit の検証済み例](planned/form-editing-lifecycle.md#current-travelplan-verified-example検証済みの実装例)を参照する。

Create / Edit では「帰着日（任意）」を空欄のまま保存できる。Form は native date input 向けに空文字を保持し、Application Input に変換するとき `undefined` にする。一覧・詳細で取得済みの帰着日が未定なら「未定」と表示する。一覧 Card の `time` 要素は日付がある場合にだけ使う。詳細の未取得時は空表現を使う。

一覧 Card と詳細の既存ラベル枠に、予定期間の分類を「今後」「期間中」「過去」で表示する。Home の候補抽出にも同じ [Temporal Concept](02-contexts-and-domain.md#travelplan-の帰着日と状態軸) を使う。

## Execution State and Presentation State（実行状態とプレゼンテーション状態）

Execution が所有する state を同じ意味の Presentation state として mirror しない。

```text
Execution
- data
- error
- status
- isPending
```

一方、別の UI 上の意味への投影 は許可する。

```text
Execution Error
→ UiError
→ feedback message / alert state

Query Data
→ Presenter
→ Form / selection / UI-purpose ViewModel
```

Feedback message、Form、selection は Execution State の重複 ではなく purpose-specific state。

現在の TravelPlanner は Query / Command の `watch.onFailure(error)` から `Toast.error(error)` を
呼ぶ。Command success も Toast で通知し、最新 Error 文言の mirror ref と事前 clear を持たない。
データを表示できない Query failure は `isError` / `hasData` に基づく Inline と局所 Retry を残す。
Inline は取得不能と回復操作を示す短い固定文言、Toast は `UiError` の安全な詳細とし、
内部 message / cause / trace を公開しない。Validation は Form / Field に残す。

Toast は callback で browser-only guard し、SSR でも同じ Query state から Inline を描画する。
SSR では Toast を生成せず、hydration 時の既存 Error の初期観測は一件の通知として扱う。
Command の並行 invocation ごとの failure は watcher によりそれぞれ通知する。
Form は独立した未保存入力であり、失敗後の再送でも保持する。独立した UI lifecycle を持つ
Feedback ref 自体は禁止せず、今回不要になった ref と `onDataUpdated` の消去処理のみ除去した。

### TravelPlanner の再取得 UI

| 対象 | 取得・回復の入口 |
| --- | --- |
| Home | SSR の初回取得と失敗時の局所 Retry。クライアント遷移後の取得中も、Create と Plan List へのリンクを利用できる |
| Plan List / Place List | 初回取得と右上の共通更新アイコン。取得失敗時も同じアイコンで再試行 |
| Detail | 右上に一つの更新アイコン。Content と Visit[] を同じ Plan Query から更新。Visit Add / Remove 成功後の必須同期も維持 |
| Create / Edit | 初回 Plan / Place 取得（Create は Place のみ）、入力を保持する Place Retry、失敗後の保存再送 |
| Edit の Plan | 初回失敗時だけ Retry。編集中の手動 refresh は提供しない |
| Detail の Visits Component | PageModel の Place Retry Action を利用。候補一覧の取得失敗は Place Query のみで回復し、Find の登録済み Visit 表示・削除は維持する。登録済み Place の欠落は Find failure として Plan refresh で回復する |

旅行プラン一覧・場所一覧・詳細の更新アイコンは共通の `RefreshButton` を使い、再取得中は処理中表示と操作抑止を行う。
Page の handler guard と Command 成功後の必須同期は区別し、後者を pending guard で捨てない。
Create / Edit と Detail の Visits 領域に平常時の常設更新 UI は持たず、Visit Input の refresh props / emit も追加しない。Create / Edit の
未知 Place の選択を暗黙に消去せず、利用者による明示削除後に保存を許す。

Create / Edit と Detail の候補 Retry は、キーボード操作後に消える起点の Focus を継続する。
候補が復旧したら実候補を選べる Select、候補0件なら訪問予定の見出し、再失敗なら描画された同じ意味の Retry へ移す。
Edit の Plan が復旧したらプラン名の入力へ移す。Edit で候補だけ復旧して Plan が失敗中なら Plan Retry を案内する。
移動先は各 Page / Component が決め、全 Pending と Overlay の操作解除、DOM 更新を待つ。
ポインター操作や別の操作先へ移った場合は追加の Focus 移動を行わない。

Query 再取得の通常入口は対象の `QueryExecution.refresh()`。`refreshNuxtData` / `app:data:refresh`
の未使用経路への防御を各 Page に追加しない。例外が必要になれば key・発火元・Form 上書き方針を明示する。
Nuxt の keyed state / dedupe、Command の invocation semantics は変更しない。

read-only `errorMessage` API と将来の比較案は
[Query 再取得と Error Feedback](planned/query-refresh-and-error-feedback.md) に Planned として残す。

### Region の選択と Plan Card の画像

Home の「新しい旅をはじめる」カードでは、「次の旅はどこへ？」とラベルを付けた検索から固定9 Region を複数選択する。検索 Input、選択順の Chip、右端の「計画を始める」は一つの枠に収め、Chip と Input は幅に応じて折り返す。選択後は検索文字列を消して Input の Focus を維持し、Chip を削除した Region は候補に戻る。キーボードで削除した場合は残る隣接 Chip の削除ボタンへ、最後の Chip なら Input へ Focus を移す。

「計画を始める」は選択が空のときに無効となる。押下した時点の選択順で Region ID を `region` query に渡し、Create へ SPA 遷移する。Home の URL は変更しない。[TravelPlanStartForm の共有 State](#travelplanstartform-と共有-statepr-110) により SPA で Home に戻ると Chip を選択順で復元する。リロードまたは作成成功で選択を初期化し、中止・失敗では保持する。検索文字列と Popup は再訪時に初期状態に戻る。遷移中は CTA と選択操作を無効にし、同じ可否判定で再実行を抑止する。

Create は初期化時の `region` query を検証し、選択順の地域名を「・」で連結した「〜への旅」を初期タイトルとして設定する。以後は Page ローカルの Form が編集値を所有し、直接開いた Create でも複数の地域を選択できる。検索の入力文字列や編集中のタイトルは URL に保存せず、ユーザーが編集したタイトルを地域変更で上書きしない。Edit は保存済み Destination を初期化に使用し、Visit は Destination の Region にかかわらず Spot から選択する。

Home と Create / Edit の検索 Input は初期状態では空で、Focus・Click・入力で直下の Suggestion Popup を開く。入力が空なら選択可能な Region を Domain 順に列挙し、検索中は `RegionOption.matching()` で漢字・ひらがな・カタカナ・Region ID を照合する。Popup は最大高さで内部をスクロールし、周囲のコンテンツを押し下げない。候補が0件の場合と全件選択済みの場合は、それぞれの説明を表示する。

Home / Create / Edit は [Controlled Widget の `DestinationRegionPicker`](10-ui-composition-units.md#destinationregionpickerpr-110) を使う。Home は Context Presentation State、Create / Edit は Page-local Form を入力の owner とし、Widget は追加・削除後の選択順を `update:modelValue` で通知する。Home は Inline layout と action slot に配置する CTA を使い、Create / Edit は Stacked layout で検索 Input の下に選択済み一覧を表示する。候補確定後の検索 Input への Focus 復帰は `RegionSearch`、Chip 削除後の Focus 復旧は Widget が所有する。

Input は `combobox`、候補は `listbox` / `option` とし、`aria-expanded` / `aria-controls` / `aria-activedescendant` を Popup の状態と Keyboard Active Option に同期する。ArrowUp/Down で移動した候補は DOM 更新後に可視範囲へスクロールし、Input の Focus を維持する。Enter で Active Option を確定し、通常の Enter による親 Form の暗黙送信を抑止する。IME 変換中の Enter は確定に使わない。Pointer は通常の Click / Tap 完了時に限って確定し、押下・右クリック・長押し・ドラッグ・スクロール・キャンセルでは確定しない。Escape・Tab・外側 Pointer で閉じ、Tab の通常の Focus 移動は妨げない。Popup の開閉・検索入力・Keyboard Active Option は `RegionSearch` の局所状態とし、SSR / Hydration の初期 Popup は閉じた状態に統一する。Pointer の記録と Click 成立判定は `OptionPointerSelection` が担当する。

Plan Card は取得済み Plan の Visit を登録順に確認し、割当済み Illustration を持つ最初の Spot を使う。割当がなければ `journey-landscape.svg` を表示する。割当は UI の `PlaceIllustration` が Place ID ごとに所有し、同じ画像を複数 Spot で共有できる。画像決定のための API 呼び出しは発生しない。

## UI feedback（Loading / Toast）

共通 Part は `app/ui/parts/` が所有し、role で命名する。`App` prefix は必須にしない。`Button.vue` / `ButtonVariant.ts` は
native button の type / click / submit / disabled / busy / slot を保ち、CSS は `.ui-button` とする。

```text
Execution.isPending → computed / template → LoadingOverlay.active
Command completion → watchCommandExecution → setup で取得した Toast → library
```

Execution の Pending を参照し、操作を止める UI 範囲に応じて一つの LoadingOverlay の表示範囲を選ぶ。
Home はプレビューのカード・空表示・取得失敗と Retry を `local` の対象 slot に入れる。見出し、地域入力、新規作成導線、
全一覧 Link、ページのスクロールは利用できる。結果の Live Region は slot の外に常設し、取得中と失敗中は空にする。
成功時は空、対象なし、または表示件数を通知し、可視の空メッセージは読み上げを重複させない。
Plan List、Place List、Detail、Create、Edit、Budget の単独の取得・再取得では
Header 下端から viewport 下端を全幅で覆い、Header と Toast は引き続き操作できる。
保存・変更の modal を単独の取得表示より優先する。Detail / Budget は成功後の必須再取得、Create / Edit は保存後の
遷移処理が終わるまで modal を維持する。Page / PageModel がその後続処理の範囲を所有する。
`initial: 'server'` の通常 SSR は取得完了後に HTML を返すため、直接アクセス時の
**最初の HTML の到着前**には Page 内 LoadingOverlay は描画できない。
SPA Navigation や refresh の Pending 表示とは分けて判断する。
SSR・SPA Navigation・`lazy`・`await` の詳細は
[CQ UseCases and Execution](03-cq-usecases-and-execution.md#ssr-spa-navigation-and-lazy初回描画と遷移) に記載する。
`LoadingOverlay.vue` は default slot の対象領域を `inert` にし、`role="status"` と label を提供する。
`local` は薄いベールを slot に重ね、カードがない初回取得でも表示に必要な高さを確保する。
`below-header` は濃いベールを Layout が提供する Header 高さに追従させ、document のスクロールを止める。
読み込み中に利用者が Header 等へ移した Focus を解除時にも維持する。
`full-screen` は browser の native modal dialog で pointer / keyboard / focus を全体で抑止する。
`closedby="none"` と Tab / Escape の抑止で、処理中のブラウザ操作による解除を防ぐ。
Document scroll は CSS で lock する。
inactive / unmount で UI blocking を解除する。Operation の cancel / ordering / 多重実行は所有せず、
既存の handler guard / `canSave` / Button `busy` を維持する。

default slot と明示公開した Component instance の `interactionReleased` は同じ DOM の操作解除を示す。
初期 SSR では `active` に従い、
開いた Full-screen modal は native `close` 通知と従来の Focus 復帰を経て解放済みになる。
Scope 切替や再 open の間は実際の解放を待つ。Part は解除時機を伝え、継続する操作と移動先は caller が決める。
`ownsReleasedModalFocus()` は判定時の active element を照合し、この Part 自身の解放済み dialog に Focus が残る場合を伝える。

操作可否は Page / Widget が `canSave` / `canRefreshPlaces` 等として一度定義し、
template の disabled と handler の guard で同じ判定を利用する。DOM 更新前の再呼び出しも
handler で抑止する。入力・保存・再取得は別の操作であり、取得失敗からの再取得を
入力不可と混同しない。項目ごとの操作では対象を受け取る predicate を共有してよい。

Global Toast の state owner はライブラリでよい。現在は `vue3-toastify` 0.2.9 を採用し、
`app/ui/support/feedback/Toast` が UI 用の薄い API / DI boundary を提供する。
独自 ToastStore / ToastHost / Toast component は追加しない。`app/plugins/toast.client.ts` が browser で
生成・初期化・登録し、library 自身が body に rendering container を作る。`app.vue` に ToastContainer は置かない。
同じ client plugin から `vue3-toastify/dist/index.css` を明示 import し、通知 container の fixed 配置と icon のサイズを適用する。
Nuxt の global `css` 設定はアプリ固有の `main.css` のみとし、library stylesheet を二重に登録しない。
SSR の provider 未登録は stateless no-op とし、server runtime では library を初期化しない。
新しい browser app の初期化と app unmount で library の通知を終了し、空の state で始める。

`Toast` は interface / companion object の同名 concept とし、Page setup 等の有効な injection context で
`const toast = Toast.use()` を取得する。非同期 completion は取得済みの `toast.success(...)` /
`toast.error(uiError)` を利用し、callback 内で `Toast.use()` を呼び直さない。
登録済みなら SSR / client ともその app の adapter 自体を返す。未登録は SSR だけ warning なしの
stateless no-op、client では `Error('Toast provider is not registered in the client app.')` とする。
`inject(key, undefined)` により正常な SSR の未登録 warning を抑え、context 外の利用の warning は
隠さない。Error は app の配線ミスを表す native `Error`。通知ごとの `ToastNotificationOptions` は維持し、
旧 `ToastNotifications` alias は公開しない。

`app/ui/support/feedback/createToastAdapter.ts` は `vue3-toastify` を `Toast` contract へ適応する実装を生成する。
browser app 初期化時に一度だけ呼び、既存通知の終了、`app.use` による初期化、`app.onUnmount` の
cleanup 登録を伴う。`Toast.use()` は登録済み API の取得に留め、factory を呼ばない。

| 設定 | 現在の方針 / library option |
| --- | --- |
| Close | `closeButton: true`、success / error とも本文 click でも閉じる (`closeOnClick: true`) |
| 表示位置 | Sticky Header 下端に追従する固定レイヤー。Desktop は右上、480px 以下では全幅で、通知の出現や消滅は本文の配置に影響しない |
| 標準の時間 | success は2500ms、error は `false` で明示的に閉じる |
| 通知ごとの時間 | `false` または正の有限値（ms）で上書き可能。0以下 / 非有限値は自動消去しない |
| Hover | `pauseOnHover: true` / `pauseOnFocusLoss: true`、Hover / window focus loss 中は CSS timer を停止する |
| 件数 | `multiple: true`、`limit` を指定しない。全件を表示対象とし、件数による待機・押し出しは行わない |
| 並び順 | `newestOnTop: true`、新しい通知を上へ追加する |
| 表示領域 | 短い viewport に合わせて余白を縮め、残りの高さを通知領域として縦スクロールする。Close は44px以上で、古い通知も閲覧・個別 Close できる |
| 通知単位 | 文言由来の固定 `toastId` や独自の重複排除を使わず、library が発生ごとの identity を生成する |
| 内容 | `dangerouslyHTMLString: false`、Error は `UiError.userMessage` だけを渡す |
| Lifetime | `clearOnUrlChange: false`、SPA navigation をまたぐ。full browser reload で復元しない |

Close に Focus がある間に通知領域の寸法が変わった場合は、通知領域内のスクロールだけを調整して Close を表示範囲に保つ。

同じ成功 message でも、2 回送信して成功したら 2 件通知する。それぞれの通知が独立した timer / Close を持つ。
表示件数の制限、独自の重複排除・件数管理・通知の押し出し処理は設けない。
画面を占有しすぎる等の UX 問題が実際に生じた時点で再検討する。

TravelPlan Update の成功は watcher から Toast に通知し、同じ内容の Page-local success
message は重複表示しない。Edit の Update success 後は詳細へ SPA 遷移し、遷移完了までは
Command の success state から再編集・再保存を抑止する。離脱する Edit Query は refresh せず、
Detail が独立した Query で保存済み data を取得する。Detail の取得失敗は保存の取り消しを意味せず、
Update を再送せずに Detail の Query Error / Retry UI で復旧する。
Toast 自体は設定された時間で終了する。
UseCase / Repository / Infrastructure / Execution は Toast API を知らない。

保証対象は「Command completion で表示済みの Toast が SPA navigation 後も残る」まで。
Page 破棄後の completion 通知保証、Modal flow / invocation identity、reload 後の outcome recovery は
PR #27 の別論点として残す。採用評価と検証範囲は [Implementation Notes](../implementation-notes.md#ui-feedback-loading--global-toast) を参照する。

## PageModel（ページ単位の処理調整）

PageModel は 具体的な Page に増えた page 固有の処理調整 を分離する 切り出し境界。

必須 抽象 ではない。

Page Component が Execution / Context Presentation API を直接組み合わせ して十分読みやすいなら作らない。

導入候補:

```text
multiple QueryExecution / CommandExecution
Form
refresh
navigation
notification
focus / scroll
page-specific derived state
```

PageModel は Domain / Infrastructure を bypass せず、UseCase / Execution / Presentation API を組み合わせ する。

### Placement（配置）

専用 `page-models/` ディレクトリ に集約せず、対応 Page の近くへ 同じ場所に配置する。

```text
app/ui/pages/users/[id]/edit.vue
app/ui/pages/users/[id]/useUserEditPageModel.ts
```

### Naming（命名）

Route / information architecture と UI purpose を反映する。

```text
users/index.vue
→ useUserIndexPageModel

users/new.vue
→ useUserNewPageModel

users/[id]/index.vue
→ useUserDetailPageModel

users/[id]/edit.vue
→ useUserEditPageModel
```

Dynamic parameter を機械的に `Id` として名前へ含めず、意味上の目的 へ normalize してよい。

## UI composition units（Part / Component / Widget / Page）

UI の構成単位の分類・Ownership・命名・境界例は **[UI Composition Units](10-ui-composition-units.md)** を Source of Truth とする。

- **Part**：機能固有の名前を持たない汎用 UI primitive / interaction mechanism。
- **Component**：Page / Widget の UI を分割し、親の Model / State / Action を受け取って表現することが多い単位。Interaction も持ってよい。
- **Widget**：名前のある機能を集合・構成し、独立した配置を志向する単位。必要なら WidgetModel / Query / Command を所有するが必須ではない。
- **Page**：Route 固有の UI composition / orchestration。必要なら PageModel を利用する。

Component は分割、Widget は集合の結果となることが多いが、strict hierarchy ではない。UI scope や responsibility を優先し、通信や操作の有無・入力が ID か Model かでは機械的に分類しない。

TravelPlanner は Part を `app/ui/parts/`、親の画面領域を表現する Component を `app/ui/components/` へ配置する。Detail Page は近傍の PageModel で Plan / Place Query と Visit Commands を所有し、Context Presentation の `TravelPlanDetailOverview` を computed で導出する。Details / Visits は初回 Pending から mount する兄弟 Component とし、Loading は active で制御する。Detail / Edit 共通 Container と Form 切替は後続の対象である。

## App-wide stores（アプリ全体の共有ストア）

`app/stores/` は特定 Context に自然に所有されない application 全体の 共有 Reactive State のみ。

候補:

```text
application navigation
sidebar / drawer
command palette
global overlay / modal host
app-wide UI preference
```

Store から Repository / HTTP を直接呼び UseCase 境界 を bypass しない。

## `useXxx` / `useAsXxx`（命名上の意味）

接頭辞自体は Architecture concept ではない。

```text
useXxx
→ 先に定義された Xxx capability / state / dependency を
   current Vue / Nuxt context で利用可能にする accessor / adapter

useAsXxx
→ 別 representation / reactive source を
   Xxx として UI から扱えるよう適応する
```

`useXxx` しか存在せず、対応する Named Concept の意味を説明できない状態を避ける。
