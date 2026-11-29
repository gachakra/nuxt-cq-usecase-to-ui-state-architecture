# UI Composition Units（Parts / Components / Widgets / Pages）

この文書は、`app/ui/` の Vue UI 単位について、**分類の意味、典型的な Ownership、構成の自由度、境界での判断基準**を定める Architecture Specification である。

従来の「Widget = 複数 UI 部品からなる再利用可能な functional UI unit」を、Part / Component / Widget / Page の関係から具体化する。これは **責務と配置のルール**であり、強制的な inheritance hierarchy、import graph、通信の必須条件ではない。

> **実装状況**：TravelPlanner の汎用 Part / 画面 Component の配置と Detail の Execution Ownership に適用している。Detail / Edit 共通 Container、Form 切替、Route 間の Query / Form 共有、再取得・競合制御の追加設計は後続の対象として区別する。

## 1. 中心となる見方

**Component は UI を分割（Decomposition）した結果であることが多い。Widget は Parts を起点に機能を集合・構成（Composition）した結果であることが多い。**

Page と Widget はそれぞれの Scope で UI と Operation を成立させる **Orchestration Root に近い役割**を持つ。Component は主として親の Scope の Model / State / Action を受け取り、その UI の一部を表現する。

```text
Page（Route 固有の UI / Orchestration）
├─ PageModel（必要な場合のみ）
├─ Component（Page の UI を分割）
│  ├─ Part
│  ├─ Component
│  └─ Widget（独立した機能を配置）
│     ├─ WidgetModel（必要な場合のみ）
│     ├─ Part
│     └─ Component（Widget 専用でもよい）
└─ Widget
   ├─ Part
   └─ Component
```

これは**可能な包含関係の例**であり、必ずこの深さ・順序・依存構造を作るという意味ではない。Component に Widget が含まれても Component のままでよく、Widget が Component を含んでもよい。

### 分類の早見表

| 分類 | 典型的な成り立ち | 入力の傾向 | 典型的な Ownership |
| --- | --- | --- | --- |
| **Part** | 汎用 UI 機構 | value / active / label / slots / events | 汎用の表示・Interaction・focus 等 |
| **Component** | 親 Page / Widget の UI の分割 | Model / ViewModel / Form / State / Action | 具体的な画面領域の表示・入力・Interaction |
| **Widget** | 独立した機能の構成 | ID / configuration / event が多い。Model も許容 | その機能の UI / Interaction、必要なら Query / Command |
| **Page** | Route の実装 | URL / Route params | 画面全体の Composition / Orchestration / Navigation |

**規模、複雑さ、操作ボタンの有無、内部で通信するかどうかは分類の決定条件ではない。**

## 2. Part：機能固有の名前を持たない汎用 UI

- 特定 Domain / Application Feature を前提とせず、再利用できる UI primitive / mechanism を提供する。
- 一般的な表示・Interaction State（open、focus、選択、inert 等）は持ってよい。単純なものに限らない。
- 特定の QueryUseCase / CommandUseCase や Feature の Operation を自ら選択する責務は持たない。
- 名前は汎用 UI の役割を表し、特定機能・業務概念の固有名を冠しない。

例：`Button.vue`、`RefreshButton.vue`（更新対象は caller が決める）、`RemoveItemButton.vue`（取り除く対象と処理は caller が決める）、`LoadingOverlay.vue`、`Modal.vue`、`Select.vue`、`TextInput.vue`。

`LoadingOverlay` が内部で native dialog / focus / inert を管理しても、Part のままである。
default slot と明示公開した Component instance の `interactionReleased` は同じ DOM の操作解除を伝える。Full-screen は native `close` 通知と既存の Focus 復帰を経て解除を示し、その後の移動先は caller が所有する。
`ownsReleasedModalFocus()` は判定時点で自身の解放済み dialog に Focus が残るかを伝える。

`RemoveItemButton` は対象を含む label と disabled を受け、`type="button"` の操作から元の native click event を透過して通知する。
入力手段の判定や削除後の Focus Policy は caller が所有し、Part はそれらを選択しない。
Form の未保存項目を外すか、Visit の削除 Command を実行するかは caller が所有する。
Part は Collection、Form、対象 ID、UseCase、Query / Command を知らず、項目の選択・削除可否・保存時機も決めない。
Create / Edit のハイライトと訪問予定入力、Detail の訪問予定表示は、それぞれの Model と Action を使ってこの Part を構成する。

## 3. Component：親の UI を分割する表現・入力単位

- Page または Widget の一部として、その UI Purpose に対応する画面領域を構成する。
- **外部から Model / ViewModel / Form / State / Action を受け取ることが多い。** 親がいなければ対象のデータや Operation が成立しない、という意味で親に依存する。
- 表示専用に限定しない。編集モード切替、入力、validation feedback、行の追加・削除、local UI state、events を持ってよい。
- Query / Command や複数領域の調整は、原則として親 Page / PageModel または Widget / WidgetModel が所有する。
- Component 固有の orchestration abstraction としての `ComponentModel` は原則導入しない。親の orchestration が複雑になったら、その Scope の PageModel / WidgetModel を検討する。
- **Overview / Details / Form / Sidebar / Header は、具体的な画面や機能の構成を指す場合、原則 Component** とする。汎用的な `ModalHeader`・`FormField` 等は Part になり得る。

例：`TravelPlanDetails.vue`、`TravelPlanEditForm.vue`、`TravelPlanVisits.vue`、`TravelPlanVisitInput.vue`。

`TravelPlanDetails` が「編集」操作によって表示項目を Input に切り替えても Component のままでよい。Form も表示・入力を担う Component であり、Interaction の存在だけでは Widget にならない。

一覧表示に使う Card / Item / Row も、親が取得した一覧 Model を表現するなら Component となることが多い。

## 4. Widget：独立した機能を集合・構成する単位

- **名前のある機能を提供する、配置可能な UI Scope**。Part を機能的に具体化・組み合わせたものと捉える。単一の Part を基礎にする小さな Widget もあり得る。
- 名前は Domain 固有名詞である必要はない。ただし機能を識別できる名前とする（`FavoriteToggle`、`PlacePicker`、`FileUploader`、`TravelPlanDeleteModal` 等）。
- 自身の機能を成立させるために QueryExecution / CommandExecution、local state、必要な UI reaction を所有してよい。**通信は必須でも禁止でもない**。
- 複雑化した場合だけ `WidgetModel` へ Widget 固有の orchestration を切り出せる。Widget 専用の Component は Widget のディレクトリ内に置いてよい。
- ID / 設定だけを受け取り、必要な情報を自身で取得する形になりやすい。ただし **Model / ViewModel / Form を受け取ることは一切禁止しない**。これは独立性を追求した結果としての傾向であり、引数の型による機械的な分類ではない。
- Widget 外の Query 同期、複数 UI にまたがる Operation、Route 固有の Navigation は原則として Page / PageModel の責務。外部への影響は Event 等の明示契約で伝える。
- Domain Rule / UseCase orchestration を無秩序に実装へ埋め込まず、Application Operation は UseCase、Reactive lifecycle は Execution を利用する。

例：`FavoriteToggleWidget.vue`、`PlacePickerWidget.vue`、`TravelPlanVisitAddWidget.vue`、`TravelPlanDeleteModal.vue`。

```text
TravelPlanDeleteModal.vue        [Widget]
├─ Modal.vue                    [Part]
├─ TravelPlanDetails.vue        [Component]
└─ Button.vue                   [Part]
```

ここで `Modal.vue` 自体は汎用 Part、削除対象と確認フローに意味を持つ `TravelPlanDeleteModal.vue` は Widget。開閉を親から制御されることも Widget の独立性と矛盾しない。

```text
FavoritePlanCard.vue             [Component]
└─ FavoriteToggleWidget.vue     [Widget]
   └─ Button.vue                [Part]
```

この場合、Card は Model の表現を担当し、お気に入り切替は独立機能を提供する。必要なら両者をまとめた `FavoritePlanCardWidget.vue` を後から作ることもできるが、先回りで作らない。

### Widget の配置と内部構成

Widget の主要 Vue Component とその機能固有の補助 module は `app/ui/widgets/{WidgetName}/` にまとめる。主要 Component の filename は Widget の機能名と一致させ、`Widget` suffix を一律には要求しない。主要 Component が構成に使用する Widget 専用の描画 Component は、各 Widget の `components/` に置く（全 Widget 共通の `widgets/components/` ではない）。独立した利用目的のある Component は既存の `app/ui/components/`、汎用 Part は `app/ui/parts/` を利用する。WidgetModel は必要になった場合にのみ Widget の近傍へ置く。

Controlled Widget も成立する。独立した機能の UI / Interaction を Widget が構成し、確定済みの値は caller が所有して props / events で接続できる。Widget 内で確定値を別の reactive state に複製する必要はない。Query / Command を所有しないこと、また親が値を所有することだけを理由に Component に分類しない。

### DestinationRegionPicker（PR #110）

地域の検索・複数選択・解除・選択順・Focus Policy を一つの機能として構成する `DestinationRegionPicker` を Widget とする。Home は Context Presentation State を編集し、Create への遷移時だけ URL query に変換する。Create / Edit の Form と保存もそれぞれ caller が所有する。Widget は Region ID の ordered collection を受け取り、変更後の collection を通知する。検索文字列・Popup・Keyboard Active Option は Widget 内部の局所状態とする。Home / Create / Edit の確定済み UX は維持し、配置差は明示した layout（Inline / Stacked）と必要な action slot で表現する。Home 固有の CTA や Navigation は Widget に埋め込まない。

実装の配置

```text
app/ui/
├─ widgets/
│  └─ DestinationRegionPicker/
│     ├─ DestinationRegionPicker.vue
│     ├─ RegionPickerLayout.ts
│     └─ components/
│        ├─ RegionSearch.vue
│        └─ RegionChip.vue
├─ parts/
│  └─ RemoveItemButton.vue
└─ support/
   └─ interaction/
      └─ OptionPointerSelection.ts
```

RegionSearch は候補検索・Popup・候補確定の局所 UI を担当し、RegionChip は選択済み地域の表現と削除操作の通知を担当する。複数選択の更新・Chip 削除後の Focus Policy は Widget が一元化し、全件選択済みの説明と候補確定後の Input Focus は RegionSearch が所有する。Layout による表示構造の違いは許容するが、同じ機能の判定・選択処理を別実装へ分岐させない。Home は共通 Widget に検索ラベルと CTA を渡し、TravelPlanStartForm の共有 State を編集する。Create への遷移と URL query への変換は Page が扱う。Widget は State の共有 mechanism を知らない。State の scope / lifecycle と採用経緯は [Presentation State](04-presentation-and-ui.md#travelplanstartform-と共有-statepr-110) を参照する。

## 5. Page：Route 単位の Composition / Orchestration

- Page は Route と URL parameters 等から必要な入力を得て、Query / Command Execution、UI 配置、画面固有の更新同期、Navigation、Toast 等を調整する。
- Page が大きくなりそうなときは、Component や Widget への分割を早めに検討する。親が所有するデータや操作を受け取り、まとまった画面領域を表現するなら Component が候補になる。Page 全体の調整から独立して成立する機能は Widget が候補になる。1 つの Page だけで使う場合でも、読みやすさや責務の見通しが良くなるなら分割してよい。
- PageModel はこの Scope の調整が大きくなった場合に限り、Page の近くへ切り出す。すべての Page に要求しない。
- Component へ渡す Model は、Domain Object を直接使うか、必要に応じて Context Presentation の ViewModel / Form に適応する。
- Widget 内で完結する Operation は Widget に委ねてよい。ただし Page と Widget の双方が同じデータの取得・同期を所有する場合は、Query Key、cache、refresh、関連 UI の整合を具体的に設計する。
- Nuxt `pages/`、`layouts/` 等の Filesystem Convention は命名・配置上の例外として優先する。Layout は Route Page とは別の Nuxt 所有概念であり、この4分類へ無理に押し込まない。

## 6. Model / State の整理

| 名前 | 何を表すか | 既定の Owner |
| --- | --- | --- |
| Domain Object | Context における canonical な概念 | Context Domain |
| ViewModel / Form | 表示・入力目的のデータ表現 | Context Presentation |
| PageModel | Page 固有の Execution / UI orchestration | Page 近傍 |
| WidgetModel | Widget 固有の Execution / UI orchestration | Widget 近傍 |
| Execution State | data / error / pending 等の Operation lifecycle | Query / Command Execution |

- **ViewModel と PageModel / WidgetModel は別の責務**。Component が ViewModel を受け取っても ComponentModel を導入したことにはならない。
- Loading / Error / data は Execution State から宣言的に利用し、同じ意味の reactive `ref` に二重保存しない。編集用 Form や選択状態は独立した UI state として持ってよい。
- 初回未取得でも空の表示・入力が成立する場合、`v-if="plan"` のようにデータの存在で UI 全体の mount を遅らせる必要はない。表示 Component は optional data または未取得表現を持つ ViewModel を扱い、Loading / 操作可否は Execution lifecycle から導出できる。
- UI の未取得を埋める目的だけで、成立済み Domain Entity のダミー ID を含む `TravelPlan.empty()` を安易に追加しない。`TravelPlanContentForm.new()` は未保存 Form の blank representation として意味が異なる。
- `v-if` 自体は禁止しない。表示することに意味がない／表示を隠すことが仕様である場合など、実際の UI semantics で判断する。

## 7. TravelPlanner への適用

| Vue ファイル | 分類 | Ownership |
| --- | --- | --- |
| `app/ui/parts/Button.vue` / `ButtonVariant.ts` | Part | 汎用のボタンと表示 variant |
| `app/ui/parts/RefreshButton.vue` | Part | caller が対象を決める再取得 action UI |
| `app/ui/parts/RemoveItemButton.vue` | Part | caller が対象・可否・処理を決める項目削除 action UI |
| `app/ui/parts/LoadingOverlay.vue` | Part | 汎用 Loading / interaction lock |
| `app/ui/components/TravelPlanListCard.vue` | Component | Home / Plan List 共通のプラン表示と Detail へのリンク |
| `app/ui/components/TravelPlanDetails.vue` | Component | Page から渡された Overview の詳細表示 |
| `app/ui/components/TravelPlanVisits.vue` | Component | Detail Page の訪問予定 data / state / Action の表現と local selection / removal focus intent |
| `app/ui/components/BudgetEstimateForm.vue` | Component | Budget の見積入力とラベル。追加、行内編集、復旧欄で排他的に利用する |
| `app/ui/components/TravelPlanVisitInput.vue` | Component | Create / Edit Page が所有する Form / Places の入力 UI |
| `app/ui/widgets/DestinationRegionPicker/DestinationRegionPicker.vue` | Widget | Home / Create / Edit 共通の地域検索・複数選択・解除・Focus Policy。確定済み地域は各 Page が所有する |
| `app/ui/pages/**/*.vue` | Page | Route ごとの Orchestration |
| `app/ui/layouts/default.vue` | Layout | Nuxt の Layout Convention |

Home と Plan List は同じ一覧 UseCase を使い、各 Page が独立した Query Key と取得・再試行を所有する。Home は `TravelPlanStatus.Temporal.from(plan, today)` で `Past` を除外し、次の順に最大3件を `TravelPlanListCard` に渡す。Plan List は全件を渡す。

1. 帰着日が確定した `Ongoing` を帰着日昇順。同日は取得順。
2. 帰着日未定の `Ongoing` を取得順。出発日が過去の Plan も対象に含む。
3. `Upcoming` を取得順。現行の一覧取得は出発日昇順、同日は Plan ID 順。

Home・Plan List・Detail は `useTodayYmd()` から東京暦日を取得する。SSR と初回 hydration は同じ基準日を使い、mount 後はブラウザー側の東京暦日と同期する。表示中に暦日が変われば既存の取得結果から再分類する。時刻の変化だけで Query を再取得しない。

Detail は次の Ownership とする。

1. Page 近傍の `useTravelPlanDetailPageModel` が、Plan Query / Place Query を同じ setup で独立して構築する。既存の Detail 専用 Query Key と SSR / Hydration の lifecycle を維持する。
2. PageModel が Visit Add / Remove Command、Query failure / Command completion の Toast、成功後の必須 Plan refresh、候補 Place Retry と追加・削除それぞれの操作可否を所有する。Place の回復は Plan の成功を前提にせず、Plan と Place を個別に再試行できる。各 Command completion を UI selection の事情で捨てない。
3. `TravelPlanVisits` は optional な登録済み `TravelPlanVisitWithPlace[]`、追加候補 / 操作可否 / Action、親が導出した全 Pending と Find failure、Overlay の `interactionReleased` と `ownsReleasedModalFocus()` を受け取る。選択と Keyboard の削除・候補 Retry の Focus 意図を instance-local に保持し、追加成功時は当該 Action の結果から選択を解除する。削除後の Focus は Find / 全 Pending、native modal の操作解除、DOM 同期を待つ。自 Overlay の解放済み dialog に残る Focus は継続対象とし、Find 復旧先は Page へ依頼する。void Command の戻り値で成否を推測せず、Execution State を別 ref に複製しない。候補 Retry の Focus は結果に応じて候補選択・見出し・再試行へ継続する。取得前の Plan を空 Visit 一覧として確定表示しない。
4. Context Presentation の **`TravelPlanDetailOverview`** が、状態ラベル・日付の表示表現と未取得時の空表現を pure companion で生成する。Page が Query data と東京暦日から computed で導出し、Details に渡す。Loading / Error は ViewModel で複製しない。
5. **`TravelPlanDetails` / `TravelPlanVisits` の名称を維持する。** Page で兄弟領域として構成し、Details の Visits slot は持たない。Detail Container 全体を単一の `LoadingOverlay` で覆い、Plan / Place Query と Visit Add / Remove Command の進行中は同じ領域を `inert` にする。Home / Plan List / Places への全体 Navigation は共通 Layout の Header が所有する。Edit と Budget への Link は Detail の header 内（Overlay の内側）に置き、Visit 専用 LoadingOverlay は設けない。
6. 初回 Pending から両 Component の UI 構造を mount し、再取得時は既存 Data を表示したまま Overlay を利用する。初回と再取得で Loading 文言を分けず、Find の data / Error によって未取得・失敗と真の Visit 0件を区別する。候補 PlaceList failure でも Find の登録済み Visit の表示・削除を保ち、Select / Add だけを停止する。Loading / Error / Empty State を watcher から別 `ref` に保存しない。空表現のための Domain Entity や ID は生成しない。
7. **詳細表示 `/travel-plans/:id` と全項目編集 `/travel-plans/:id/edit` は別 URL とし、SPA 遷移する。** 現行の Page ごとの Query / Form lifecycle を維持する。URL 遷移時の再取得を省略する policy や Query / Form の共有は採用していない。後続の判断は [Form Editing Lifecycle](planned/form-editing-lifecycle.md#travelplan-detail--edit-uxとdata-lifecycleの設計方針) に残す。

表示と全項目編集で外観・項目配置を共通化する `TravelPlanDetailContainer` の方向性は保持するが、**今回の実装には導入していない**。Form 切替、inline editing、Dirty / Baseline / 離脱 Modal、Server-side version check / Conflict UI、将来の独立 Visit Widget は別の具体的要求で設計する。UI 分類を理由に CQ Execution / Nuxt Navigation / Server concurrency の契約を変更しない。

**TravelPlan Find の取得表現：** Find UseCase、Repository、Mapper は Domain `TravelPlanWithPlaces` を返す。登録済み Visit の `place` は必須で、候補 PlaceList との Join、旧 `hasUnknownPlace` / `canDisplayVisits` は持たない。Server 参照欠落は Find failure として扱い、Plan refresh から復旧する。候補 Retry で Find failure を回復したことにはしない。Query Interface と Domain 拡張の独立した2軸・将来の併用例は [Contexts and Domain](02-contexts-and-domain.md)、専用 DTO と Error の実装契約は [Transport](05-transport-and-api-boundary.md) を参照する。


### UI 専用の非描画 Support

`app/ui/support/{feedback,formatters,navigation,interaction}/` は Toast API / adapter、表示 formatter、RouteName、native event の入力特性判定等の UI 専用非描画 module を所有する。`isKeyboardClick` は単一 event の detail / pointerType だけを扱い、global な入力状態や Focus Policy を持たない。Domain / UI に依存しない `app/support/` と区別する。
`useKeyboardRetryFocus` は Create / Edit と Detail Visits の局所 Retry で、起点と再取得後の Focus 意図を呼出元ごとに保持し、Overlay の操作解除と DOM 更新を待つ。
操作可否・再取得する Query・成否に対応する移動先は Page / Component に残し、Execution State の複製や global な入力状態を持たない。
Create / Edit の `TravelPlanVisitInput` は実候補の選択と見出しへの Focus だけを公開し、候補取得の Action は Page が持つ。

Pointer の押下開始・移動・解放・キャンセルと Click の成立判定は、特定の描画や Domain Concept から独立する場合、`ui/support/interaction/` の非描画 mechanism として分離できる。`DestinationRegionPicker` 内の `RegionSearch` は、instance-local な Pointer 操作の記録・判定を `OptionPointerSelection.ts` に委ねる。Vue Reactive API や global state は必要とせず、Popup の開閉・候補の確定・Focus の移動先・DOM listener の登録解除は caller が所有する。既存の Pointer cancellation / Keyboard / 支援技術による Click の契約を維持する。利用箇所の数ではなく責務の独立性で判断し、汎用 Autocomplete Framework は導入しない。

PageModel は Page の近傍、Parts / Components はそれぞれの UI directory に保ち、TypeScript file という理由だけで support へ移さない。Toast の injection / client-only 初期化・SSR fallback、Formatter の UTC 表示、named route の意味は移動前から維持する。

## 8. 曖昧さの扱い

Component / Widget は strict type hierarchy ではないため、境界例は残る。

- Input の行追加・削除が親 Form を表現するだけなら Component 内でよい。独立した対象選択・検証・保存などの機能として成立させるなら Widget に切り出し得る。
- Card にお気に入りボタンが存在することだけでは Card は Widget にならない。Card を表示する Component が Widget を内包してもよい。
- Widget は小さく、Component は大きくてもよい。機能の有無ではなく **成立の起点、親への依存、Operation / State の Ownership** で判断する。
- 再利用性は両者にある。Component は親から再利用され、Widget は独立機能として配置されることを志向する。
- 規則の例外を避けるためだけに、無意味な Wrapper / WidgetModel / ViewModel / import 階層を増やさない。

## 9. 議論の変遷・採用理由（Design history）

この節は現在のルールの根拠を追跡するための経緯であり、**前段の規則を上書きしない**。

1. **出発点：Detail の Loading と Slot**\
   Detail Page で `LoadingOverlay v-if="plan"` の内側に `TravelPlanDetails` / Visits を置いていたため、Plan 未取得中は Widget が mount されず、Visits 内部の Place Query も遅れて開始されていた。Loading の lifecycle と UI の存在条件は分離すべきだと確認した。Visits を Slot で Details 内へ差し込む構造にも必然性がないと考えた。
2. **表示対象が未取得でも UI を成立させる**\
   Create / Edit の Form は `TravelPlanContentForm.new()` で取得前から表示する方針が既にある。読み取り専用 Details でも、空欄の HTML、optional data、または ViewModel で未取得表示を構成できる。Form かどうかによって mount policy を決めない。一方、UI の未取得表現を Domain Entity の `empty()` と混同しない。
3. **Widget の定義への疑問**\
   従来の「複数部品からなる functional UI unit」では Details / Visits / Card の位置付けが曖昧だった。一時は Interaction の有無で Widget を判定したが、Details の inline edit や Form も Interaction を持てるため、適切な境界ではなかった。
4. **Part を独立させる**\
   `Button` / `LoadingOverlay` / 汎用 `Modal` を Part と捉え、Component を Page 由来の UI 分割に、Widget を Part 由来の機能的構成に位置付け直した。Page と Widget はそれぞれの Scope で Orchestration Root に近い。
5. **所有する Model / Operation の傾向**\
   Component は親から Model / ViewModel / Form を受け取ることが多い。Widget は ID / 設定を起点として内部で必要な取得や状態を所有しやすい。ただし Widget の Model 入力や通信の有無を禁止・必須条件にしない。
6. **具体例での見直し**\
   一覧 Card、Visit 一覧、Edit Form は Component 寄りと判断した。Favorite Toggle や独立した Visit 追加、固有の Modal は Widget として Component 内に配置できる。この結果、現在の `TravelPlanVisits` も Page が Orchestration を担う Component へ整理する方向となった。

7. **表示／全項目編集の切り替えと命名**\
   `TravelPlanDetails` と `TravelPlanVisits` は `Section` suffix を揃える必要がないと整理した。表示内容の整形には `TravelPlanDetailOverview` を導入し、共通の見た目は `TravelPlanDetailContainer` で担う方向とした。詳細と編集は URL を分ける一方、一覧の局所的な inline editing は別の UX と捉える。編集開始時の Query 再取得、Form の初期化、Server 側の競合検出はこの分類の確定とは独立して設計する。

8. **地域選択の Widget 統合と State Ownership（PR #110）**\
   Home と Create / Edit の Chip・選択・Focus 処理を個別 Component から Controlled Widget へ統合した。Widget を複雑化するためではなく、独立した地域選択機能として責務を構成するためである。その後、Home の URL 同期の複雑さを見直し、未確定入力の ViewModel と Context Presentation State に分離した。caller が確定済み選択値を所有することと、Widget が独立した UI 機能を成立させることは矛盾しない。

設計の要点は、**「Component は分割の結果」「Widget は集合の結果」という傾向を持ちつつ、絶対的な構造制約とはせず、責務・契約・実際の利用目的を優先すること**である。
