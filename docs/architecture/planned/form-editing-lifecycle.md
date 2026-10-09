# Form Editing Lifecycle（Form 編集ライフサイクル）

> Status: Planned
>
> この文書は Form の初期化、編集元 data、入力妥当性、保存可否、dirty state 等の関係について、
> concrete Vertical Slice を通して検証する設計方向を整理する。
> ここにある方針は current Architecture Rule ではない。
>
> current rule は [Presentation and UI](../04-presentation-and-ui.md) を Source of Truth とし、
> この文書はその具体化候補として扱う。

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
const form = ref(TravelPlanEditForm.new())
```

`new()` は「編集元 data を取得した」ことを意味せず、入力 UI として必要な shape を構築する operation。

```text
TravelPlanEditForm.new()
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

候補:

```ts
TravelPlanEditForm.new()
TravelPlanEditForm.fromPlan(plan)
```

`new()` は blank Form の明示的生成を表す。

`fromPlan(...)` は TravelPlan source を Form representation へ変換する operation を表す。

### Optional source の扱い

`fromPlan` が optional source を受けるかは、現時点では未確定とする。

候補 A:

```ts
TravelPlanEditForm.fromPlan(
  plan: TravelPlan,
)
```

候補 B:

```ts
TravelPlanEditForm.fromPlan(
  plan: TravelPlan | undefined,
)
```

候補 B では次の contract を持てる。

```text
TravelPlan
→ TravelPlan を反映した Form

undefined
→ TravelPlanEditForm.new()
→ blank Form
```

これは、

```text
optional source
→ always-existing Form representation
```

という Presentation conversion としては成立する。

一方、current TravelPlan Edit の `onDataUpdated` のように「data が存在する場合だけ呼ばれる caller」では
optional source を吸収する必要性がない場合もある。

したがって、型の扱いやすさだけを理由に候補 B を Architecture Rule として固定せず、
concrete caller の意味が成立した時点で選ぶ。

どちらを採る場合も次を invariant とする。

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
`data / error / status / pending` を別 ref へ mirror することとは意味が異なる。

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
TravelPlanEditForm.isValid(form)
```

将来 field-level feedback 等が必要になれば、

```ts
TravelPlanEditForm.validate(form)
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
→ 最新 authoritative state を確認できない間の更新を抑止
```

Server-side version check / optimistic concurrency / idempotency / serialization 等の contract があるかによっても
自然な選択は変わる。

current TravelPlan Edit の concrete requirement と Server contract に基づいて決める。

単に `query.data !== undefined` や current `status` だけを使い、
初回 failure と「一度初期化した後の refresh failure」を無意識に同一化しない。

## Query data → Form replacement（取得 data の反映）

Query data の更新を Form へ反映することは Presentation projection。

```text
Query Data
→ TravelPlanEditForm.fromPlan(...)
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
const editForm = useAsTravelPlanEditForm(source)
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

ただし、将来の reuse だけを理由に current Form / Widget / UseCase を先に一般化しない。

実際に Create Vertical Slice が成立した際に、

- Form shape が本当に同じか
- validation が同じか
- component / Widget の共通化が自然か
- `TravelPlanEditForm` という名前が引き続き目的に合うか
- Create / Edit operation availability の違いをどこが所有するか

を検証する。

例えば Create / Edit の双方で「基本情報入力」という同じ UI purpose が成立した場合、
将来 `TravelPlanBasicInformationForm` のような名前が自然になる可能性はあるが、
anticipated reuse だけで先に rename しない。

## Current TravelPlan verification candidate（現在の検証候補）

TravelPlan Edit の次の変更は、この Planned direction を検証する concrete candidate。

```text
blank Form
→ initial rendering から存在

Query success
→ TravelPlan から Form を構築
→ Form replacement

initial Query failure
→ blank Form を保持
→ failure / retry を表示
→ Update は成立させない

refresh
→ current Form を保持しながら取得 lifecycle を表示

refresh success
→ current policy に従って Form replacement

refresh failure
→ retained Form を保持
→ failure / retry を表示
→ Save 可否は concrete policy として決定
```

current dedicated discard button は Product requirement ではないため、削除候補とする。

この検証のために generic Form framework / generic validation framework / Create operation /
common Widget を先行追加しない。

## Questions to decide（今後決めること）

- `fromPlan` は required source と optional source のどちらを canonical API とするか。
- TravelPlan Edit で Form provenance を明示的に保持する必要があるか。必要なら最小の Page-local representation は何か。
- initial Query failure 後の blank Form は editable-but-not-saveable とするか、入力自体も disabled にするか。
- 一度 Form を authoritative source から初期化した後の refresh failure 中に Save を許可するか。
- Form validation の具体 requirement が出た時点で `isValid` / `validate` のどちらが自然か。
- dirty / baseline が必要になった時点で Page-local composition を維持できるか、`useAsXxxForm` に昇格すべきか。
- Create Vertical Slice が成立した際、Edit と同じ Form concept / UI component を共有することが本当に自然か。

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

## TravelPlan Edit Savability discussion（設計協議・未確定）

> Status: Discussion proposal — **not an approved Architecture Rule or implemented behavior**.
>
> PR #22 で意図的に未実装とした Save availability を、後続の独立した Vertical Slice として検討する。
> Form existence / Query data / Form validity / operation availability を混同しない。
> 本節は Reviewer との議論の出発点であり、実装指示・確定仕様ではない。

### Proposed scope（対象）

- 初回 Query 取得前・取得中・失敗後に blank Form が存在する場合の Save suppression。
- 再取得中および再取得失敗後の Save policy と Form retention。
- Form content の Presentation-level validity と Page-level operation availability の分離。
- Save button と handler の同一 precondition、および画面動作・回帰テスト。
- QueryExecution に data presence helper を追加する必要性の評価。

今回の議論だけを目的として、PageModel、Presenter、generic Form framework、
dirty/baseline、Server-side version check、QueryExecution の共通 API を先行追加しない。

### Candidate policy（レビュー対象の暫定案）

| 状態 | Form | Save |
| --- | --- | --- |
| 初回 Query 未取得・取得中 | blank Form を表示 | 不可 |
| 初回 Query 失敗 | blank Form を保持し retry を表示 | 不可 |
| Query 成功 | source を反映 | Form validity と Command lifecycle に応じる |
| 再取得中 | 現在の Form を保持 | 不可 |
| 再取得成功 | 既存方針どおり Form を置換 | Form validity と Command lifecycle に応じる |
| 再取得失敗 | 現在の Form と retry を保持 | **暫定案: 不可** |
| Update Command 実行中 | 現在の Form を保持 | 不可 |

再取得失敗後の Save 停止は current server contract に optimistic concurrency / version check がない
現状での保守的な候補であり、Architecture 共通規則にはしない。
停止中もフォーム編集を許すか、入力も disable するかは別の UX policy として検討する。

### Candidate responsibility and expression（責務と判定）

- \`TravelPlanEditForm.isValid(form)\` などの Form 固有の pure operation は、
  **実際に必要な Presentation-level input validation** だけを所有する候補。
  Server-side business validation や transport schema validation の代替にはしない。
- \`QueryExecution.hasSucceeded\` は latest Query lifecycle の success 判定。
  \`QueryExecution.data.value !== undefined\` は usable Output の存在判定。
  両者は別 semantics であり、refresh 中は data が残っていても latest lifecycle は pending になり得る。
- \`CommandExecution.pending\` は未完了の Update invocation の存在を表す。
- \`canSave\` は具体 Page の operation availability。Execution state を別 \`ref\` に mirror せず、
  \`computed\` で条件を合成する。UI の disabled と save handler の guard は同じ \`canSave\` を使う。

概念上の候補（確定コードではない）:

\`\`\`ts
const canSave = computed(() => (
  findQuery.hasSucceeded.value
  && findQuery.data.value !== undefined
  && TravelPlanEditForm.isValid(form.value)
  && !updateCommand.pending.value
))
\`\`\`

\`hasSucceeded\` を条件とすることで、refresh 中・refresh failure 後は Save 不可となる。
\`data !== undefined\` は contract に反した undefined Output や clear を含めて guard する意図。
Form が現在値を保持していても Query data は失われ得るため、Form と Query data を同一視しない。

### Query data presence vocabulary（API 追加の判断）

新しい \`dataNotUndefined\` / \`dataUndefined\` は、機械的な値比較を
QueryExecution の公開 API に増やす理由としては弱い。

共通 vocabulary が必要になった場合は、\`hasData\` の方が
「現在利用可能な Output がある」という semantics を表しやすい候補となる。

\`\`\`ts
const hasData = computed(() => data.value !== undefined)
\`\`\`

ただし \`hasData\` は \`hasSucceeded\` と同義ではない。
使用箇所が Savability の1か所だけなら Page-local な判定を優先し、
繰り返し利用や明確な読みやすさの改善が確認できた時点で共通 API 化を検討する。
valid Output として undefined を扱わない current QueryExecution contract は維持する。

### Reviewer に確認したい論点

1. **Save policy:** 初回 failure と refresh failure の両方を Save 不可とする方針は、
   current Query / Server contract と整合するか。retained Form を維持しても provenance の
   別 \`ref\` が不要と言えるか。
2. **Input availability:** Source 未取得・再取得失敗時に Form を表示しつつ
   input も disable すべきか。編集を許すなら retry success による Form replacement が
   未保存入力を破棄することをどう扱うか。
3. **Validation scope:** 今回 \`TravelPlanEditForm.isValid\` を導入する具体的根拠と
   最小のルールは何か。Browser HTML constraint / Domain invariant / Server validation を
   混同していないか。
4. **API vocabulary:** \`hasData\` の共通化に実際の必要性があるか。
   \`dataNotUndefined\` / \`dataUndefined\` より読みやすくても、今は
   \`query.data.value !== undefined\` を維持する方が自然か。
5. **Abstraction boundary:** Page-local \`computed canSave\` と handler guard に留め、
   PageModel / \`useAsTravelPlanEditForm\` / generic state を導入しない判断は適切か。
6. **Tests:** first pending/failure/retry、refresh pending/failure/recovery、
   retained Form、valid/invalid Form、in-flight Update 中の多重送信抑止を
   実ページテストでどこまで検証すべきか。

議論が収束してから実装 PR の範囲と current Architecture Document への反映を判断する。
