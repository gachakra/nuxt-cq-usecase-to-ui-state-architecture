# Form Editing Lifecycle（Form 編集ライフサイクル）

> Status: Planned — TravelPlan Edit の具体例は実装・検証済み
>
> この文書は Form の初期化、編集元 data、入力妥当性、保存可否、dirty state 等の関係について、
> concrete Vertical Slice を通して検証する設計方向と、検証済みの具体例を整理する。
> [Current TravelPlan verified example](#current-travelplan-verified-example検証済みの実装例)は
> 現在の TravelPlan Edit 固有の policy を記録する。それ以外の一般化候補・将来機能を、
> current Architecture Rule として扱わない。
>
> current rule は [Presentation and UI](../04-presentation-and-ui.md) を Source of Truth とし、
> この文書の検証済み例から、他の Form に共通する規則を自動的に導出しない。

Form は UI-purpose representation であり、Query の取得状態そのものではない。

編集画面では、次の状態を同一視しない。

```text
Form existence
≠ authoritative source acquisition
≠ Form validity
≠ current UI operation availability
```

この区別は、Query data がまだ存在しない初期状態でも入力 UI を構築したい場合や、
将来 Create / Edit で同じ Form UI を共有する場合に重要になる。

## Scope（対象）

この文書では主に次を扱う。

- blank Form の生成
- Domain / Application data から Form への変換
- authoritative source から Form が成立したことの意味
- Form content の validity
- Save 等の UI operation availability
- Query 再取得と Form replacement
- dirty / baseline / reset / discard
- `useAsXxxForm` Presenter を検討する境界

次はこの文書の直接の責務ではない。

- Server-side business validation
- Transport Schema validation
- QueryExecution / CommandExecution 自体の lifecycle
- navigation / confirmation / toast 等の imperative UI operation
- generic Form framework
- generic validation framework

## Form existence（Form の存在）

Form は Query data の存在に依存せず、blank state でも成立できる UI representation として設計できる。

例:

```ts
const form = ref(TravelPlanContentForm.new())
```

`new()` は「編集元 data を取得した」ことを意味せず、入力 UI として必要な shape を構築する operation。

```text
TravelPlanContentForm.new()
→ blank Form representation

Form exists
↛ Query success
↛ authoritative source acquired
↛ Save allowed
```

例えば scalar input を `''`、collection input を独立した `[]` として初期化することは、
Presentation representation として自然であれば許容する。

この方向では template 側が Form の existence を guard する必要がなくなる。

```vue
<input v-model="form.title">
<input v-model="form.destination">
```

Form を表示するためだけに Query の「初回取得済み」状態を持たせない。

ただし、blank Form を常時表示できることと、その Form から Application Operation を実行できることは別問題。

## Concept-owned construction（Form が所有する生成）

Form にとって標準的かつ一意な生成は、Named Concept 自身が所有してよい。

現在の TravelPlan Edit が公開する API:

```ts
TravelPlanContentForm.new()
TravelPlanContentForm.fromPlan(plan)
```

`new()` は blank Form の明示的生成を表す。

`fromPlan(...)` は TravelPlan source を Form representation へ変換する operation を表す。

### Optional source の扱い

現在の `TravelPlanContentForm.fromPlan(plan: TravelPlan | undefined)` は optional source を受け取り、
常に Form を返す。Page の初期化は次の実装を利用する。

```ts
const form = ref(TravelPlanContentForm.fromPlan(findQuery.data.value))
```

contract は次のとおり。

```text
TravelPlan
→ TravelPlan を反映した Form

undefined
→ TravelPlanContentForm.new()
→ blank Form
```

これは、

```text
optional source
→ always-existing Form representation
```

という現在の Presentation conversion を表す。`new()` は毎回独立した collection を生成し、
取得 source がある場合も `fromPlan` は collection の内容を新しい配列へコピーして未保存入力と分離する。

`onDataUpdated` は `undefined` を通知しないため、取得失敗時に既存 Form を blank へ戻さない。
optional source を受ける API はこの具体 caller に合わせた選択であり、すべての Form Factory に
同じ signature を要求しない。次の区別も維持する。

```text
fromPlan(undefined) が blank Form を返せる
≠ authoritative source acquisition
≠ Query success
≠ Update operation availability
```

また、取得失敗時に保持している既存 Form を `fromPlan(undefined)` で blank Form へ戻す、
という挙動を暗黙には導入しない。

## Authoritative source and provenance（編集元と由来）

Edit operation では、Form が存在することとは別に、

```text
この editing state が
authoritative source を起点として成立したか
```

という意味が必要になる場合がある。

例えば blank Form を最初から表示する Edit Page では、

```text
initial
→ blank Form exists

Query success
→ TravelPlan から Form を構築
→ authoritative source を起点とした editing state が成立
```

となる。

この由来を Page-local state として保持する必要が生じても、それは current Query の
`data / error / status / isPending` を別 ref へ mirror することとは意味が異なる。

```text
Query data
→ current Query result snapshot

Form provenance
→ 現在の editing state が authoritative source を起点として成立した履歴
```

特に QueryExecution の semantics により再取得失敗後に `data === undefined` となっても、
Page が保持している Form 自体は以前取得した source を起点としている場合がある。

```text
first Query success
→ Form initialized from source
→ provenance established

refresh failure
→ Query data may become undefined
→ retained Form remains
→ provenance may remain established
```

したがって、必要になった場合の provenance は `query.data !== undefined` と常に同義ではない。

ただし、具体的な requirement がない段階で generic な provenance abstraction を追加しない。

## Form validity（入力内容の妥当性）

Form 自身が判断してよいのは、Form content 自体の Presentation-level validity。

例えば Form 固有で一意な rule なら、companion operation が所有してよい。

```ts
TravelPlanContentForm.isValid(form)
```

将来 field-level feedback 等が必要になれば、

```ts
TravelPlanContentForm.validate(form)
```

のような operation も検討できる。

ただし Validation API を先に一般化しない。

```text
Form validity
= current Form content が UI 上の入力条件を満たすか
```

であり、

```text
Form validity
≠ Server-side business validity
≠ Transport Schema validity
≠ current Page で Save 可能
```

Frontend validation は UX feedback / operation suppression のための Presentation concern であり、
Server-side authoritative validation の代替にしない。

## Operation availability（操作可能性）

Page の Save availability は Form validity だけでは決めない。

概念上は次の複数条件を composition する。

```text
Form validity
+ editing source / provenance
+ Query lifecycle policy
+ Command lifecycle
+ Page-specific conditions
→ Save availability
```

例えば Create と Edit で同じ Form shape や validation を共有しても、
Application Operation の precondition は異なり得る。

```text
Create
→ Form validity
  + Create Command lifecycle
  + Create-specific conditions

Edit
→ Form validity
  + authoritative source を前提とする editing lifecycle
  + Query policy
  + Update Command lifecycle
  + Edit-specific conditions
```

そのため、

```text
Form exists
→ Save allowed
```

や、

```text
Form.isValid(form)
→ Save allowed
```

とはしない。

Page が最終的に `canSave` / `cannotSave` のどちらの vocabulary を使うかは、
template / handler の caller readability に合わせて決めてよい。

重要なのは boolean の向きではなく、その条件が複数責務の composition であること。

ボタンの disabled state だけでなく、直接 handler が呼ばれた場合にも
Application Operation の precondition を守る。

## Query failure and Save policy（再取得失敗時の保存方針）

一度 authoritative source から Form を構築した後、Query refresh が失敗した場合の Save 可否は
Architecture 全体の固定規則にしない。

少なくとも次の2方針が成立する。

```text
A. retained Form から Save を許可
→ 最後に取得した authoritative source を起点とする編集を継続

B. Query recovery まで Save を停止
→ 最新 Query lifecycle が success の間だけ UI から Save を許可
```

Server-side version check / optimistic concurrency / idempotency / serialization 等の contract があるかによっても
自然な選択は変わる。

current TravelPlan Edit は **B** を採用し、初回 failure と refresh failure の両方で意図的に
Edit / Save を停止する。これは最新 Query lifecycle が success の間だけ操作を許す UX policy。
Query success と Save の間にも server state は変化し得るため、lost update / 競合防止を保証しない。

単に `query.data !== undefined` や current `status` だけを使い、
初回 failure と「一度初期化した後の refresh failure」を無意識に同一化しない。

## Query data → Form replacement（取得 data の反映）

Query data の更新を Form へ反映することは Presentation projection。

```text
Query Data
→ TravelPlanContentForm.fromPlan(...)
→ current Form
```

simple lifecycle では Page-local `ref` と `watchQueryExecution(...).onDataUpdated` の組み合わせで十分。

この projection は Execution State の mirror ではなく、UI-purpose Form への変換。

ただし Form が dirty state を持つようになれば、

```text
new Query data arrived
→ always replace?
→ first initialization only?
→ dirty なら retain?
→ explicit replace?
```

という externally observable editing lifecycle policy が生じる。

その時点では Page-local callback の増加だけで押し切らず、Presenter への抽出を再検討する。

## Discard / reset（破棄・復元）

dedicated discard / reset operation は Form editing の必須機能ではない。

単純な別ページ型 Edit UI では、

```text
Edit Page
→ local Form を編集
→ Save

または

→ Page を離れる
→ local Form lifecycle が終了
```

で十分な場合がある。

「保存済み状態へ戻す」専用操作が Product requirement として存在しないなら、
そのためだけに baseline / canDiscard / restore source 等を追加しない。

既存操作の bug 修正を理由に、その操作自体を Architecture concept として恒久化しない。

dedicated reset / discard が実際に必要になった場合は、

```text
何へ戻すのか
```

を先に決める。

候補は current Query data とは限らず、

```text
last authoritative editing baseline
```

のような独立した Presentation meaning を持つ可能性がある。

## Dirty state and baseline（未保存変更と基準値）

`isDirty` が必要になった場合、典型的には current Form と editing baseline の差として表現できる。

```text
baseline
→ editing session の比較基準

form
→ current user input

isDirty
→ form と baseline の差
```

baseline は Query data の単純 mirror とは限らない。

例えば再取得失敗後も、

```text
Query data
→ undefined

baseline
→ 最後に editing baseline として確立した Form

form
→ user が現在編集している Form
```

という状態は成立し得る。

ただし `isDirty` が1つ必要になっただけで、新しい abstraction を機械的に導入しない。

## `useAsXxxForm` introduction boundary（Presenter 導入境界）

simple Form では Page-local composition を優先する。

```text
Query data
→ pure Form conversion
→ Page-local Form ref
```

一方、次の責務が組み合わさり、独立した reactive editing lifecycle が成立した場合は
`useAsXxxForm` Presenter を再検討する。

```text
baseline
isDirty
source replacement policy
first initialization policy
reset / discard lifecycle
reusable editing lifecycle across consumers
```

候補:

```ts
const editForm = useAsTravelPlanContentForm(source)
```

これは、

```text
reactive source / representation
→ XxxForm として UI から扱える editing state
```

への adaptation。

`isDirty` の存在だけを導入条件にしない。
責務をまとめることで semantic cohesion / reuse / readability が改善するかで判断する。

Presenter が ownership するのは editing state / lifecycle。

次の imperative UI operation は Page / UI 側へ残す。

```text
confirmation dialog
navigation
modal close
toast
focus
scroll
```

例えば dirty route leave では、

```text
Presenter
→ isDirty を公開

Page / UI
→ route transition を受ける
→ 必要なら confirmation
→ navigation を継続 / 中止
```

と分ける。

## Create / Edit reuse（作成・編集での再利用）

blank Form が常時成立する設計は、将来 Create / Edit で同じ入力 UI を共有しやすい。

```text
Create
→ Form.new()
→ user input
→ Create UseCase

Edit
→ Form.new() or source normalization
→ Query data
→ Form.fromXxx(...)
→ user input
→ Update UseCase
```

#39 の Create slice で同じ6項目の入力・validation・変換が実証されたため、#41 では
`TravelPlanContentForm` と `TravelPlanInput` を共通化する。型・pure conversion の共有であり、
Create / Edit の Form instance、Query、Command、feedback、navigation は Page-local のままである。
Widget / Layout の共通化、dirty guard、generic Form framework は導入していない。

## Current TravelPlan verified example（検証済みの実装例）

[PR #25 の実装レビュー](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/25#pullrequestreview-5468068117)で
確認した、`app/ui/pages/travel-plans/[id]/edit.vue` へ引き継いだ現在の実装例。以下は TravelPlan Edit の具体 policy であり、
Planned Document 全体や他の Form の設計候補を共通規則へ昇格させるものではない。

### Page-local operation availability

既存の `findQuery` / `updateCommand` に対し、Page は次の computed を構成する。

```ts
const isSaving = computed(() => updateCommand.isPending.value)
const formDataReady = computed(() => (
  findQuery.isSuccess.value && findQuery.hasData.value
))
const canEdit = computed(() => (
  formDataReady.value
  && !isSaving.value
  && !updateCommand.isSuccess.value
))
const canSave = computed(() => canEdit.value && TravelPlanContentForm.isValid(form.value))
```

`formDataReady` は最新 Query の success と current data の存在を組み合わせる。
過去に一度 Form へ反映した履歴ではなく、refresh pending / failure では false になる。
retained Form の存在とは別に判断し、provenance / baseline 用の別 `ref` は持たない。

| 状態 | Form | canEdit | canSave |
| --- | --- | --- | --- |
| 初回 Query 未取得・pending | blank Form を表示 | false | false |
| 初回 Query failure | blank Form を保持 | false | false |
| Query success、invalid Form、Command は idle / failure | 取得値または現在の入力を表示 | true | false |
| Query success、valid Form、Command は idle / failure | 取得値または現在の入力を表示 | true | true |
| refresh pending | 現在の Form を保持 | false | false |
| refresh failure | 現在の Form を保持 | false | false |
| Update Command pending | 現在の Form を保持 | false | false |
| Update Command failure、Query は success | 入力を保持して再編集可能 | true | Form validity に応じる |
| Update Command success、詳細への遷移中 | 離脱まで現在の Form を保持 | false | false |

fieldset は `!canEdit`、保存ボタンは `!canSave` で disable する。invalid Form でも入力を修正できるよう、
fieldset の条件に `canSave` を使わない。`savePlan()` の入口も同じ `canSave` で guard し、
直接 submit された場合や Command pending 中・成功後の遷移中の二重送信も抑止する。dirty は保存条件に含めない。

### Data synchronization / refresh / recovery

Form は初回取得前から常時表示する。SSR / hydration を含む取得 data の観測時は
`watchQueryExecution(...).onDataUpdated(data)` から `fromPlan(data)` で置換する。
同期 callback は data 更新後、status が success になる前に呼ばれ得るため、
callback 内に `isSuccess` / `canSave` の guard を加えない。

Edit Query の再取得は取得失敗時のボタン操作で行い、編集中の自動 refresh は導入していない。
`refreshPlan()` は Query / Command が実行中の間だけ抑止し、`canEdit` / `canSave` や Form validity を
再取得の前提にしない。failure でも Form と error feedback / 再取得導線を保持し、
recovery の data で Form を置換して、最新の lifecycle と validity から操作可否を導出する。

Update success は Global Toast で「保存しました。」を表示し、詳細へ SPA 遷移する synchronization point とする。
Edit Query は refresh せず、Detail が独立した Query で保存済み data を取得する。
その GET failure は保存の取り消しを意味しない。復旧のために Update を再送せず、
Detail の取得失敗の feedback と再取得ボタンから Query だけを refresh する。
保存開始時と再取得開始時に前回の Page-local error feedback を解除する。
成功 Toast は SPA navigation をまたぎ、2500ms の timer または click / Close で終了する。保存中は `isSaving` から導出した
Full-screen Loading Overlay、retained Query data の再取得中は Local Overlay を表示する。
Overlay は既存の `canEdit` / `canSave` / 直接 submit guard を置き換えない。

専用の破棄・復元ボタンと `canDiscard` は現在の UI に設けず、ページ離脱で local Form の lifetime を終える。

### Content validity / date adjustment

公開 API は `TravelPlanContentForm.isValid(form)`。検証の実体は
`presentation/validations/TravelPlanContentFormValidation.ts` に委譲する pure / non-mutating な boolean 判定。
Validation は Form を `import type` だけで参照し、runtime cycle を作らない。

| 項目 | 現在の Presentation-level 条件 |
| --- | --- |
| title | trim 後の長さが 1〜80。判定で Form の値は変更しない |
| destination | 長さ 1 以上。whitespace-only を新たに禁止しない |
| startDate | 必須。固定幅 `YYYY-MM-DD` の実在する日付 |
| endDate | 空文字（帰着日未定）を許可。指定時は固定幅 `YYYY-MM-DD` の実在する日付、かつ `startDate <= endDate`。同日も許可 |
| highlights | `[]` を許可。存在する各要素は長さ 1 以上で、共通 trim はしない |
| description | 空文字・whitespace も許可。空入力の present + undefined への保存変換は既存どおり維持 |

PR #115 の帰着日任意化により、Form の空の帰着日は Application Input の必須キー `endDate: undefined` に変換する。
全体 PUT では Mapper が必須の `end_date: null` に変換し、保存済みの帰着日を消去する。取得した帰着日が未定なら Form は空文字を表示する。

単体の日付の実在性は domain-agnostic な `DateTimes.isValidYmd` が所有する。
default の `YmdFormat.Hyphen` は `YYYY-MM-DD`、第2引数では `YmdFormat.Slash`（`YYYY/MM/DD`）と
`YmdFormat.Compact`（`YYYYMMDD`）も指定できる。年 0001〜9999・月日各 2 桁の Gregorian calendar を
timezone や JavaScript Date の繰り上がりに依存せず検査し、日付間の順序は扱わない。

`TravelPlanContentForm.orderDates(form)` は両日付がそれぞれ有効で逆順のときだけ、交換した新しい Form を返す。
元の Form を mutate せず、他 field の値・参照を保持する。空欄・不正日付・同日・昇順では元の参照を返し、
Form 全体の validity は前提にしない。編集用の入力表現を調整する Form-owned operation とする。

実行 timing は Page が所有し、両 date input の `change` で通常の `v-model` の `input` 更新後に適用する。
`fromPlan` / `isValid` / `toInput` には暗黙の swap を入れない。
取得した日付が逆転していた場合も元の値を表示し、Query success 後は `canEdit=true` / `canSave=false`。
ユーザーが日付の変更を確定したときだけ調整し、確定前の逆順入力からの submit は validity guard で止める。

### Verification and remaining scope

- `tests/ui/createQueryExecution.test.ts`: 実 factory と AsyncData test double による snapshot presence、
  hydration 相当の初期値、retained refresh / failure / recovery / clear、falsy Output。
- `tests/contexts/TravelPlanPresentation.test.ts` / `tests/support/DateTimes.test.ts`: content validity、
  pure な日付交換、実在性・format・閏年・月末等の境界条件。
- `tests/ui/TravelPlanPages.test.ts`: 実 Page / Button と DOM event による操作抑止、直接 submit、
  invalid Form の修正、Query recovery、保存中・詳細への遷移中の二重送信抑止、
  Update success と遷移先 Detail の GET failure / Retry の区別、両日付の input → change。
- `tests/contexts/TravelPlanUpdateFlow.test.ts`: HTTP / JSON を含む既存 Update・Value Semantics・Rename の回帰。

これらは Nuxt AsyncData を test double で代替する unit / page / HTTP flow test。
実 Nuxt browser E2E による SSR / hydration / focus の確認を実施済みとはしない。
UI Feedback の変更では production build を Chrome で手動確認している。
自動 E2E suite の追加とは区別し、具体的な検証範囲は
[UI Feedback の検証](../../implementation-notes.md#ui-feedback-loading--global-toast)を参照する。
dirty / baseline、編集中の自動 refresh による未保存入力の保護、server-side version check、
generic Form / validation framework、Create operation、PageModel / Presenter の追加は今回の scope 外。


## TravelPlan Detail / Edit UXとData lifecycleの設計方針

> Status: **UI / Navigation の方向性は合意済み、取得・Form lifecycle / 競合制御の契約は未決定**（2026-10-26）。\
> UI 構成単位の分類と命名は [UI Composition Units](../10-ui-composition-units.md#7-travelplanner-への適用) を参照する。Detail の Part / Component 配置、PageModel の Query / Command Ownership、`TravelPlanDetailOverview` は実装へ適用した。以下では現行の Detail / Edit 別 Route を維持し、共通 Container / Form 切替と未決定の data lifecycle を後続の判断として区別する。

### 合意した UX の方向性

- Detail は `/travel-plans/:id`、**全項目を Input に切り替える編集**は `/travel-plans/:id/edit` を使う。Browser の document reload ではなく SPA navigation とする。
- 詳細と編集で項目の表示位置・共通の外観をなるべく維持する。表示・編集に共通する Style / 外枠は `TravelPlanDetailContainer`（Component）で所有する方向とする。表示は `TravelPlanDetails`、編集は `TravelPlanEditForm` を基本候補とし、現行の Create / Edit フォーム再利用との整合は実装時に確認する。
- Detail の表示用データは `TravelPlanDetailOverview` ViewModel で、日付・status 等の UI 表示形式と未取得時の空表現を扱う。Query の `data` / `pending` / `error` を ViewModel で二重管理しない。
- 一覧の一項目だけを変更する可能性のある **inline editing は別の UI pattern**。通常は URL を変えない想定だが、その具体的な実装は未確定。

### 未決定：再取得と未保存 Form の扱い

現在の Detail と Edit は異なる Page / Query Key を所有している。SPA 遷移は「フルリロードしない」ことを意味するが、**再取得が起こらないことや Vue instance が保持されることを保証しない**。

- 編集ボタン押下時に再取得するか、Detail の現在値をどう利用するか、直接 Edit URL を開いたときの初回取得をどう扱うかは後続実装で決める。**現時点で再取得不要を確定ルールにしない**。
- Query の再取得中に Form を表示する場合も、Form の存在、入力可否、取得した authoritative data、Loading を分離する。未保存の入力を Query 更新で無条件に置換しない。
- Page / PageModel に Query / Command をどこまでまとめるか、Route 間の state / Query cache を共有するかは、必要な UX を満たす具体的な Vertical Slice で判断する。
- 詳細に戻る操作・リロード・他 Route への離脱で dirty Form をどう守るかは [Form Editing Lifecycle の Dirty state / baseline](#dirty-state-and-baseline未保存変更と基準値) および別途検討中の Modal / navigation flow に接続する。

### 未決定：Server-side concurrency / Save-time conflict

編集開始時の再取得を省略する UX は候補だが、**鮮度の保証と保存時の競合検出は別の問題**。

現行の `TravelPlanRepository.update()` は version 条件のない **全体置換**であり、Server による競合検出を保証しない。したがって「編集開始時に再取得しなくても保存時に変更を検出できる」という振る舞いは**現状では成立していない**。

競合検出を導入するなら、Version / ETag / `If-Match` 等の比較対象を Server の更新契約へ取り込み、**検査と更新を原子的に**扱う必要がある。保存直前の追加 GET だけでは、その後に起こる変更を防げない。

- 競合時に Form の入力を保持し、最新値の確認・差分の説明・再編集・再送をどう提供するか
- Version 情報をどの Domain / Application / Transport 契約に置き、UseCase Error / UiError へどう変換するか
- Visit 追加・削除 Command と Plan 全体置換の競合をどこまで検出対象とするか

は別途設計・実装する。今回の UI composition Refactoring に Server 契約変更や競合処理を含めない。

## Questions to decide（今後決めること）

TravelPlan Edit の optional source、入力・保存 policy、boolean `isValid` は上の検証済み例で確定した。
次は将来の requirement が成立した時点で検討する事項。

- retained Form のまま Save を続ける別 policy が必要になった場合、provenance をどう保持するか。
- field-level feedback が必要になった場合、`validate` と error representation をどう設計するか。
- 自動 refresh / 任意の再読込を導入する場合、未保存入力の置換・保持・確認をどう扱うか。
- dirty / baseline が必要になった時点で Page-local composition を維持できるか、`useAsXxxForm` に昇格すべきか。
- Create Vertical Slice が成立した際、Edit と同じ Form concept / UI component を共有することが本当に自然か。
- server-side version check や実 Nuxt browser E2E を導入する際、server contract と検証範囲をどう拡張するか。
- Detail → Edit の SPA 遷移において、Query の鮮度・Form initialization・data retention・直 URL access の policy をどう組み合わせるか。

## Design order（設計順序）

```text
Concrete Form / Page requirement
→ Form representation
→ operation-specific availability
→ editing lifecycle
→ repeated / reusable lifecycle
→ useAsXxxForm or other abstraction
```

Form framework や lifecycle abstraction を先に設計して concrete UI semantics を後付けしない。

## 2026-11-27 follow-up: Dirty / Save / Leave Confirmation

> Planned — [Application Shell / Branding / UI Feedback](../../plans/michi-application-shell.md) の実装範囲外。既存の検証済み契約を変更するものではない。Modal / Dialog の関連議論は [PR #27](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/27)。

- Create / Edit の編集 baseline（初期入力・取得値・保存成功後の確定値）と current Form の意味的な差から dirty を導出する。元に戻した場合は dirty を解除する。collection / optional 値 / 順序 / 正規化の比較意味は Form ごとに確認する。
- **保存時の dirty 判定**：Edit の保存可否・変更なしの保存要求抑止に dirty を含めるかを検討する。Create の成立条件とは区別し、validity / provenance / pending / operation availability を同一視しない。UI と handler guard を整合させる。現行 Save policy は今回変更しない。
- 保存成功時に何を新しい baseline とするか（Server が確定した値・遷移・必須再取得）、失敗時の入力 / baseline 保持、Query refresh 時の編集中入力の保護と明示的な置換を検証する。
- dirty の未保存 Form から Header navigation、Cancel、ブラウザ Back 等で離れる際に確認 Modal を出し、継続・破棄を選択できるようにする。reload / tab close の native browser 制約は別途検証する。clean なら不要な確認を出さない。
- 保存中は既存の全画面 Loading で Header を含む操作を抑止し、確認 Modal を重ねない。送信済み Command の取消しや reload 後の結果保証とは区別する。保存成功後の意図した遷移を dirty guard が誤って阻害しないことも検証する。
- generic guard / Form framework の先行導入はしない。具体的な Create / Edit の実装と独立 Review から ownership、必要な API、正式契約を決める。
