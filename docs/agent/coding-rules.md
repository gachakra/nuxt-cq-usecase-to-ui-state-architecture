# Coding Rules for Agents

この文書は、この Repository で TypeScript / Vue / Nuxt Code を生成・変更する Coding Agent 向けの実装規約である。

優先するもの:

```text
Dependency Visibility
Human Readability
Architecture Clarity
IDE Discoverability
Maintainability
```

## 1. Explicit imports

Nuxt Auto Import に依存しない。

Vue / Nuxt / Component / Composable / Store / Project Module を明示 Import する。

ただし `defineProps` / `defineEmits` / `defineExpose` / `withDefaults` 等の Vue `<script setup>` compiler macro は import しない。これらは Nuxt Auto Import ではなく compiler syntax である。

type-only dependency には `import type` を使用する。

Import の多さを理由に dependency を暗黙化しない。

## 2. Do not use `app/composables/`

`app/composables/` を generic code category として使用しない。

これは Vue composable を禁止するルールではない。

例えば次は許可する。

```ts
export function useTravelPlanForm() {
  // ...
}
```

ただし配置は:

```text
contexts/.../presentation/presenters/useAsTravelPlanContentForm.ts
```

のように、その function が持つ architectural responsibility / ownership で決める。

### Why

#### Composable is an implementation form, not a responsibility

`composable` という語が示すのは、主に Vue Composition API を利用して再利用可能な state / logic を構成する function であること。

それだけでは、次のどれが所有者か分からない。

```text
Domain
Application
Presentation
Framework
Application-wide Store
Technical Support
```

この Repository では implementation form より responsibility / ownership を優先して file placement を決める。

#### Reusable function extraction is ordinary module design

処理を function / module として切り出し再利用することは通常の code organization であり、それ自体を独立した Architecture Layer / Directory にしない。

#### Avoid an architectural dumping ground

Generic `composables/` は ownership が判断しにくい code の逃げ場になりやすい。

次のような dependency が無秩序に混在する状態を避ける。

```text
composable → Repository
composable → HTTP
composable → useState
composable → router
composable → Context-specific Presentation
```

Code は本来の owner へ配置する。

#### Keep explicit dependency visibility

Nuxt の `app/composables/` convention は auto-import と組み合わせて使われることが多い。

この Repository は explicit imports を Dependency Graph の documentation として扱うため、generic composables directory / auto-import based discovery に依存しない。

#### Hide state lifetime and sharing strategy

`useXxx` API の consumer は、その内部 state が次のどれかを原則として知る必要がない。

```text
ref / reactive
Nuxt useState
Pinia
provide / inject
other reactive mechanisms
```

`ref` / `reactive` / `useState` / Pinia / provide-inject 等の concrete mechanism は abstraction 内へ隠蔽してよい。

一方、local per invocation / provider-scoped / request-scoped / application-wide といった scope、identity、lifetime は observable semantics なので API contract として明示する。

Module-scope の mutable reactive singleton は SSR request 間で state leak を起こし得るため作らない。

### Placement examples

```text
Context-specific reactive Form adaptation
→ contexts/.../presentation/presenters/useAsXxxForm.ts
  (Presenter として UI 用 reactive state へ適応する)

Independent Context Presentation State
→ contexts/.../presentation/states/useXxxState.ts
  (独立 identity / lifecycle / sharing semantics がある場合のみ)

Application-wide shared reactive state
→ app/stores/useXxxStore.ts

CQ reactive adaptation
→ app/framework/cq-execution/

Architecture-independent technical helper
→ app/support/
```

`ref` / `reactive` を使うこと自体は placement rule ではない。例えば `useAsXxxForm` が reactive lifecycle を持っても、Application / Domain 側の data / state を UI 用 ViewModel へ適応する責務である限り Presenter に置く。

`useXxx` prefix を持つこと自体も placement rule ではない。

## 3. Barrel files

巨大な Barrel File で Dependency Origin を隠さない。

小さく意図的な Public Boundary としての Barrel は、明確な理由がある場合のみ使用してよい。

## 4. Filename

Primary Export の kind と名前を filename に反映する。

### Named concept / type / class / interface / companion object

PascalCase を使用し、Primary Export 名と一致させる。

```text
UserFindUseCase.ts
UserRepository.ts
HttpUserRepository.ts
UserId.ts
UiError.ts
QueryExecution.ts
QueryUseCase.ts
TravelPlanForm.ts
```

### Function-primary module

lower camel case を使用し、Primary Export function 名と一致させる。

```text
createQueryExecution.ts
watchQueryExecution.ts
useAsTravelPlanContentForm.ts
useAppShellStore.ts
useUserFindUseCase.ts
useUserIndexPageModel.ts
useUserDetailPageModel.ts
```

`useXxx` / `useAsXxx` / `createXxx` / `watchXxx` の function-primary module を PascalCase にしない。

`useAsXxxForm` は、別 representation / reactive source を reactive `XxxForm` へ適応する Presenter API の naming として使用できる。Canonical placement は `presentation/presenters/`。Pure conversion 自体は `XxxForm.fromXxx(...)` / `XxxForm.toXxxInput(...)` 等の Form companion、または独立 responsibility が成立する場合の `presentation/converters/` が owner となる。

### PageModel naming

PageModel は configured Nuxt pages directory（この Repository では `app/ui/pages/`）内で、対応する Nuxt page と同じ route directory に colocate する。

`nuxt.config.ts` の `pages.pattern: '**/*.vue'` により、同居する PageModel の `.ts` file を
route entrypoint として自動収集しない。PageModel のために別 URL を生成しないこと。

Resource-oriented area では stable identity を中心に resource / identity first route を default とし、route context と UI purpose の両方を PageModel 名へ反映する。

```text
app/ui/pages/index.vue
→ app/ui/pages/useIndexPageModel.ts
→ useIndexPageModel

app/ui/pages/users/index.vue
→ app/ui/pages/users/useUserIndexPageModel.ts
→ useUserIndexPageModel

app/ui/pages/users/new.vue
→ app/ui/pages/users/useUserNewPageModel.ts
→ useUserNewPageModel

app/ui/pages/users/[id]/index.vue
→ app/ui/pages/users/[id]/useUserDetailPageModel.ts
→ useUserDetailPageModel

app/ui/pages/users/[id]/edit.vue
→ app/ui/pages/users/[id]/useUserEditPageModel.ts
→ useUserEditPageModel

app/ui/pages/users/creation-drafts/[draftId].vue
→ app/ui/pages/users/creation-drafts/useUserCreationDraftPageModel.ts
→ useUserCreationDraftPageModel
```

原則:

- Root / collection の `index.vue` は `Index` を PageModel 名に明示する。
- Identity-bound な `[id]/index.vue` は resource の default/detail representation とみなし、`Detail` のような UI purpose へ semantic normalization してよい。
- Static directory / page segment は名前の context として反映する。
- Dynamic parameter の `[id]` / `[draftId]` 等は機械的に `Id` として名前へ含めない。
- Route segment が plural でも code symbol は Domain concept に合わせて `User` / `TravelPlan` のように singular へ semantic normalization してよい。
- Collection route は plural、singleton resource / singleton application area は singular を default とする。
- `new` 等の static segment と dynamic slug / id が衝突し得る場合は reserved value または衝突しない route design を選ぶ。
- Application 名を PageModel 名へ入れるためだけに不要な route directory を作らない。
- PageModel 専用の `app/ui/page-models/` directory は作らない。
- PageModel は page ごとの必須 abstraction ではない。Page component が Execution / Presentation API を直接 declarative に composition して十分読みやすい場合は作らない。

CQ Execution framework directory は:

```text
app/framework/cq-execution/
```

を使用する。

`command-query-execution` / `CommandQueryExecution` を directory name として新規導入しない。

## 5. Naming

共通のカスタム Component へ `App` prefix を一律要求しない。Component の role を名前に表し、
明示 import で HTML element と区別する。現在の button は `Button.vue` / `ButtonVariant.ts`、
CSS class は `.ui-button` とする。既存 Component の無関係な一括 rename は行わない。

複数の対象・操作を扱う同じ scope では、Execution・状態判定・feedback の名前に Subject と Operation を明示し、単独で読んでも何の状態か分かるようにする。
例えば Visit Add / Remove が並ぶ PageModel では `visitAddCommand` / `visitRemoveCommand`、
`isVisitAddPending` / `isVisitRemovePending` を優先し、`isAdding` のように対象が曖昧な名前を避ける。
Domain-first な関連語順を揃え、UseCase / Query / Command と IDE 検索でも対応を追いやすくする。
複数の Execution を合成した判定は、`isVisitSectionPending` のように合成対象が UI 領域であることを明示する。
ただし意味のない Prefix を全変数へ一律追加しない。単一の対象しかない scope では、短い名前でも誤解がなければよい。

`can...` は操作可否に独自の意味がある場合に使う。既存の `isPending` を単に反転させるだけなら、
統一感や将来の条件追加を理由に `canRefresh...` の別名を必ず作る必要はない。
例えば manual refresh の禁止条件が Pending だけなら、template の `:disabled="isPlanPending"` と
Action の `if (isPlanPending.value) return` が直接対応する形でもよい。
複数条件を組み合わせる、複数箇所で意味を共有する、手動操作と必須同期の Policy を区別する必要がある場合には
`canRefreshPlan` 等の named predicate を設け、違いをコメントで説明する。
単純 Alias のための `computed(() => execution.isPending.value)` を機械的に増やさず、必要なら元の Ref を参照する。

### Dependency reference naming

依存先を受け取る constructor parameter / parameter property / field / local variable は、**依存関係における位置ではなく、依存先が果たす意味・責務**で命名する。具体的な Repository を `dependency` / `dep` と呼ばない。

単一の Repository が対象で、その責務が scope から明確なら `repository` を使用する。複数 Repository を同じ scope で扱う場合は `budgetSettingRepository` / `travelPlanRepository` 等、Subject または用途を明示して区別する。API / Mapper / Client 等も同じ原則で、`api` / `mapper` / `apiClient` 等の実際の role を名前にする。

型名の全要素を変数名へ機械的に反映しない。例えば単一の `HttpApiClient` には `httpApiClient` より `apiClient` を優先し、HTTP であることを区別する必要がある scope でのみ `httpApiClient` 等を用いる。短さ自体ではなく、文脈における意味の明確さを判断基準とする。

```ts
// Avoid
constructor(private readonly dependency: BudgetSettingRepository) {}

// Prefer
constructor(private readonly repository: BudgetSettingRepository) {}

// Multiple repositories
constructor(
    private readonly budgetSettingRepository: BudgetSettingRepository,
    private readonly travelPlanRepository: TravelPlanRepository,
) {}

// Prefer a role name when the scope is unambiguous
constructor(private readonly apiClient: HttpApiClient) {}
```

汎用 DI mechanism 等で依存そのものを抽象的に扱う場合や、複数依存を表す構成 Object の `dependencies` は、実際の意味が一致するなら許容する。Provider / UseCase / Query / Command の既存 Domain-first naming を変更する規則ではない。公開 Named Concept / Filename の親 Concept 名省略とも別の判断とする。

新規・変更対象から適用し、既存の具体的依存参照の rename は独立した整理 Task または関連実装時に行う。名前の変更だけを理由に DI contract / dependency direction / behavior を変更しない。


### UseCase naming

UseCase は `Subject + Operation + UseCase`。

```text
UserFindUseCase
UserSearchUseCase
UserCreateUseCase
UserUpdateUseCase
OrderFindUseCase
```

generic retrieval では `Get` より `Find` を優先する。

`Search` / `List` / `Exists` / `Resolve` 等の方が semantics に合う場合はそちらを使う。

Concrete UseCase 名へ機械的に `Query` / `Command` を追加しない。

### Support utility operation naming

Support utility は、call site だけでも operation と通常の戻り値 shape が判別できる名前を優先する。

値が存在しないことを通常結果として `undefined` で表す utility は、曖昧さが残る場合に `OrUndefined` suffix を使用する。

```text
Strings.trimNonEmptyOrUndefined(...)
```

短さより、呼び出し側で戻り値と fallback の必要性を一目で判断できることを優先する。

### Positional arguments and input aliases

UseCase / Repository の少数の必須入力は、各 operation の位置引数として直接表現する。`CommandUseCase` の型引数にも、必要な tuple を直接記述してよい。

```ts
CommandUseCase<[planId: TravelPlanId, title: string], TravelPlan>

rename(planId: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan>
```

単一 operation の引数を包むだけの `XxxInputs` 型 alias や object Input を機械的に作らない。同じ UseCase の実装・取得関数・test でその型を参照するだけでは、独立した再利用とはみなさない。複数の独立した contract で共有する場合、入力自体に固有の意味・不変条件がある場合、または引数や optional 項目が多く位置引数では読みにくい場合に named Input を検討する。

function / method / constructor の parameter、または呼び出しの argument が3つ以上ある場合は、括弧内を改行し、各 parameter / argument を別の行から記述する。2つ以下でも、式の長さや scanability に応じて改行してよい。
ただし Vue の `watch` は監視対象が一つで短く読めるなら `watch(execution.completion,` のように最初の引数を同行へ置き、callback / options から改行してよい。複数 source の配列や長い getter へ強制しない。

関数の return type が長く、宣言全体を一行で追いにくい場合は、`():` の直後で改行し、戻り値型を追加4 spacesの continuation として記述してよい。この書式は ESLint `@stylistic/indent` の `ignoredNodes` で**許容**する（4 spacesの強制ではない）。4 spacesは IntelliJの整形設定と人手レビューで揃える。これを全ての戻り値型へ機械的に適用しない。型パラメータや tuple 自体の改行は、型の構造・入れ子を判別しやすい位置を優先する。

```ts
export function useCostEstimateCreateUseCase():
    CommandUseCase<[input: CostEstimateInput], CostEstimate> {

  return new CostEstimateCreateUseCase(useCostEstimateRepository())
}
```

### Array / method chains

`map` / `filter` / `find` / `some` 等の chain は、長さと操作のまとまり・リズムを見て改行する。
起点が短い（4文字以内程度）場合は最初の呼び出しを同行に置き、次の操作から `.` / `?.` の前で改行してよい。
4文字は機械的なしきい値ではなく、長い引数や callback があれば最初から改行してよい。
短い単独の property access を一律に改行せず、callback 内も外側と内側の操作を追えるようにする。
`plan.visits` のような短い連続 property access は一つの receiver として保ち、長い chain は `.some` / `.find` 等の操作の直前で改行すると読み取りやすい。receiver を `plan` と `.visits` に機械的に分断しない。

Zod Schema は `z.string()` / `z.object(...)` / `z.iso.date()` 等の型の入口をひとまとまりにする。
`z.string().min(1)` 等の短い定義は一行を基本にし、長い検証や複数の検証は型の入口の次から改行する。
配列要素の短い Schema も `z.array(z.string().min(1))` のように読めるなら一行でよい。
`z` と `.string()` のような型の入口を機械的に分割しない。

```ts
const visitPlaces = computed(() => visitQuery.data.value
    ?.map(visit => placesById.value.get(visit.placeId))
    .filter(place => place !== undefined) ?? [])
```

## 6. File responsibility

Rule は `one export per file` ではない。

Rule は `one coherent architectural responsibility per file`。

`QueryUseCase` と `QueryExecution`、`CommandUseCase` と `CommandExecution` を同一 file にまとめない。

Concrete UseCase では、public acquisition function と module-private class implementation を「Application Operation の取得・構成・実行」という一つの responsibility として `useXxxUseCase.ts` にまとめてよい。Concrete class を別の public module として export しない。

Repository provider では、public runtime config に基づく具象の選択・生成、private `InjectionKey`、Vue app への `registerXxxRepository()`、`useXxxRepository()` を「Repository の composition と Vue DI binding」という一つの responsibility として `providers/<xxxRepository>.ts` にまとめる。`repository-dependencies` Nuxt plugin は `nuxtApp.vueApp` と `useRuntimeConfig().public` を渡して全 Repository registration を列挙し、`app.vue` へ Context dependency を列挙しない。

## 7. Human-readable vertical spacing

minimum line count より scanability を優先する。

異なる conceptual unit の間には空行を入れる。

Named class / interface declaration では、body が複数 member を持つなど一定の大きさになる場合、opening brace と最初の member の間に空行を入れる。

単一 member だけの compact な declaration では省略してよい。line count 自体を機械的なしきい値にはせず、declaration body の scanability を基準にする。

```ts
export class ErrorCode {
  readonly value: string
}

export class TravelPlanRepositoryError extends AppError {

  readonly code: RepositoryErrorCode

  constructor(code: RepositoryErrorCode) {
    // ...
  }
}

export interface TravelPlanRepository {

  findById(id: TravelPlanId): Promise<TravelPlan | null>

  save(travelPlan: TravelPlan): Promise<void>
}
```

Architecture-facing contract の member は原則として member 間を空行で分離する。

```ts
export interface QueryExecution<Data> {

  clear(): void

  readonly data: Ref<Data | undefined>

  readonly error: Ref<Error | undefined>

  execute(): Promise<void>

  readonly isPending: Ref<boolean>

  refresh(): Promise<void>

  readonly status: Ref<ExecutionStatus>
}
```

### Named Companion Object と Named Constant Set の余白

`CostEstimate` / `Money` / `BudgetMapper` のような、**名前付き Concept に属する複数の Operation を持つ Companion Object** は、構文上は object literal でも、操作の集合を宣言している。method の区切りが見える場合は opening brace の直後と method 間に空行を置いてよい。各 method body の空行は後述の Function Body Rule で個別に判断する。複数の Operation を持つ Named Companion Object では、短い単一 return の method（例えば Form の `new()`）でも、宣言と実装の境界や周囲の method との視覚的なまとまりを優先して opening brace の直後に空行を置いてよい。短い単一 Operation や一般の object literal へ余白を強制しない。

一方、`HttpMethod` / `HttpStatus` のような値のみを並べる **Named Constant Set** は、method body の余白ルールを適用しない。先頭 Property の前へ空行を機械的に追加せず、関連する Constant をまとまりとして読む。

```ts
export const Money = {

  create(amount: number): Money {
    return { amount, currency: CurrencyCode.JPY }
  },

  sum(values: readonly Money[]): Money {
    // ...
  },
} as const

export const HttpMethod = {
  Get: 'GET',
  Put: 'PUT',
} as const
```

この区別は Domain / Application の Ownership や Conceptual Namespace に基づくものであり、任意の object literal に opening blank line を追加する一般規則ではない。

## 8. Function body spacing

### `if` / `else if` / `else` の明示的な Block

TypeScript / JavaScript および Vue SFC の `<script>` / `<script setup>` では、`if` / `else if` / `else` の body は **1 statement でも必ず `{}` で囲む**。短い guard / early return / `throw` / 単独の function call も例外にしない。短さのために波括弧を省略するより、条件と処理範囲を明示することを優先する。

```ts
if (!canSave.value) {
  return
}

if (setting.planId !== planId) {
  throw new DomainInvariantError(
      'inconsistent-budget-setting-response',
      'Response belongs to a different plan.'
  )
}

if (isReady) {
  execute()
}
else {
  reset()
}
```

このルールは guard / early return の採用自体を制限しない。`if` 式ではない conditional (`condition ? a : b`)、Vue Template の `v-if`、型レベルの conditional には適用しない。既存の無関係なコードを一括整形する指示でもなく、新規・変更対象から適用する。

**検査・移行:** 現行の `eslint.config.mjs` は Indent 調整を中心としており、この波括弧ルールを ESLint でまだ強制しない。将来 `curly: ['error', 'all']` を採用する場合、`for` / `while` / `do` にも適用される点、既存ソースと未マージ PR への影響を確認してから、対象コードの安全な自動修正・検証と同じ変更で有効化する。Lint のみ先行して既存の `format:indent:check` を失敗させない。

### 条件（三項）演算子の改行

TypeScript / JavaScript / Vue `<script>` では、三項演算子 `condition ? whenTrue : whenFalse` は **全体が十分短く、意味を一目で把握できる場合のみ** 1行を許容する。そうでなければ、原則として **`?` と `:` を各分岐の行頭に置き、条件・true 側・false 側を別行にする**。単純な式であっても長い名前や呼出引数で横に伸びるときは改行を優先する。

```ts
const label = isPending ? '保存中' : '保存'

const associationLabel = estimate.visit === undefined
    ? '旅行全体'
    : `${place.name}への訪問予定`

const message = error !== undefined
    ? formatErrorMessage(error)
    : getDefaultMessage()
```

これは条件演算子の使用そのものを禁止するものではない。多段にネストして条件分岐を読みにくくする場合は、条件を別の named expression に分離するか、`if` / `else` を検討する。1行に収まるかどうかを固定の文字数だけで判定せず、scanability を優先する。既存の `@stylistic/indent` では `ConditionalExpression` の alignment を Formatter に委ねているため、**この改行方針を ESLint で自動強制できているとは扱わない**。対象ファイルでの新規・変更部分から遵守し、無関係な一括改行は要求しない。

### 長い複合条件の改行

`if` / `return` 等の `&&` / `||` が長くなる場合は、左側の条件と演算子から始まる後続条件を分け、**`&&` / `||` を継続行の先頭**へ置くことを基本とする。特に独立した不変条件や Error 分類を並べる場合は、各条件を見つけやすくする。括弧によるグループ・短絡評価・評価順を改行のために変更しない。短い単一行の条件式を一律に展開しない。

```ts
if (typeof name !== 'string'
    || name.trim().length === 0
    || name.trim().length > 120) {
  throw new DomainInvariantError('invalid-name', 'Invalid name.')
}
```

`if` body が一つの `throw` / `return` だけなら、改行した条件の長さだけを理由に opening brace 直後へ空行を追加しない。複数の処理段階がある場合は Function Body Rule に従う。


Function declaration / method / constructor では、body が複数 statement / declaration / processing phase を持つなど一定の大きさになる場合、opening brace と最初の statement の間に空行を入れる。

短い body では statement が複数でも省略してよい。例えば `onSuccess` 内の短い通知と refresh は、opening brace の直後から続けて記述する。
statement 数や line count 自体を機械的なしきい値にはせず、body の scanability と processing structure を基準にする。特に長い method signature や複数行の呼び出しから始まる body では、内部の処理間の空行を増やすことよりも、まず宣言と実装の境界が明瞭かを確認する。

opening brace 直後の空行は、その body の直下で処理がどう並ぶかを見て判断する。`try/catch` が関数本体の唯一の top-level processing unit なら、その内側が長いことだけを理由に `try` の前へ空行を入れない。前処理や後続処理がある場合も固定形式にはせず、body 全体の scanability に合わせる。

関数名・parameter 等の宣言が短く、冒頭で短い guard / early return を行う場合は、
opening brace と `if` の間に空行を入れなくてよい。guard の前後にも機械的な空行を要求しない。
長い宣言や複雑な guard は、読みやすさに応じて空行・条件式の改行を選ぶ。

条件式とその中の処理が文字数的に短く、見た目にもコンパクトに収まる場合は、処理を `if` 内に直接収めると読みやすい。
ここでいう「短い」は、単に operation が一つ・処理が一行という意味ではなく、識別子や引数を含めたコードの文字数・見た目の短さを指す。

```ts
if (import.meta.client) {
  toast.error(error)
}
```

`retryPlan` / `saveTitle` のように操作可否を確認して主処理を実行する Action では、
冒頭の `can...` guard / early return で「操作可否の確認 → 実行」という流れを揃えると読みやすい。
後続が一回の呼び出しだけでも、この形を選んでよい。

```ts
async function retryPlan(): Promise<void> {
  if (!canRetryPlan.value) {
    return
  }
  await findQuery.refresh()
}
```

後続処理が複数・長い場合や、前提を満たさない場合を先に除外すると処理全体を追いやすい場合も、guard / early return を使う。
固定の文字数・行数・statement 数や、Action / callback 等の分類だけで機械的に決めず、見た目のコンパクトさ・ネスト・処理全体の流れから判断する。
これは一般的な control flow の読みやすさの目安であり、`import.meta.client` と `import.meta.server` のどちらかを一律に優先する Rule ではない。

```ts
export function isReady(): boolean {
  return status.value === ExecutionStatus.Ready
}

async function refreshPlans(): Promise<void> {
  if (isPending.value) {
    return
  }
  errorMessage.value = undefined
  await listQuery.refresh()
}

export function createCommandExecution<Inputs extends unknown[], Output>(
  commandUseCase: CommandUseCase<Inputs, Output>,
): CommandExecution<Output, Inputs> {

  const data = shallowRef<Output>()
  const error = shallowRef<Error>()
  const status = shallowRef<ExecutionStatus>(ExecutionStatus.Idle)

  // ...
}
```

Function 内では meaningful processing step の間にも空行を入れる。

特に UseCase / Repository / Mapper / Form の処理では、入力検証・正規化、外部 I/O、Response Mapping、整合性確認、結果返却など、意味の異なる処理の境界を空行で可視化する。例えば ID の `parse()` と Repository 呼び出しは各1 statement でも別 phase として分離できる。HTTP Adapter の `request()` と後続の Mapping も、処理の切れ目が読み取りにくい場合は空行で区切る一方、一連の短い取得・変換として読みやすければ隣接させてよい。特定の呼び出しや処理の組合せに空行を一律に要求せず、宣言と body の境界を含めた全体の視認性から判断する。Decorator と method signature が連続し、その後に複数行の式が続く場合は、処理の意味的な区切りに加え、宣言から body 全体までの視覚的な密度・バランスも考慮して空行を配置する。短い guard や隣接する同一 phase の declaration まで機械的に分割しない。

典型的な phase:

```text
input normalization

dependency / setup

derived state

operations

framework adaptation

return public shape
```

通常の function processing phase は、空行だけで十分に構造が見える場合、section comment を追加しない。

一方、Page / PageModel、また必要に応じて Widget 等で、複数の architecture-level responsibility を同一 scope に composition する UI orchestration code は別とする。

この種の code は記述量が一定以上になりやすく、空行だけでは ownership / responsibility boundary を追いにくくなるため、section comment で区分することを基本とする。

section comment は次の形式に統一する。

```ts
/* ===== Section Name ===== */
```

section boundary を明瞭にするため、section comment の前には空行を2行、comment と最初の declaration / statement の間には空行を1行置く。imports後の最初のsectionも同じspacingとする。

このspacingはUI orchestration scopeのtop-level section boundaryに限定し、通常のfunction / object / class内部へ一般化しない。

section 内では、同じ semantic group に属する短い declaration は隣接させてよいが、
**複数行の computed や独立した条件判定の const は、意味が近くても原則として相互に空行を1行置く**。
論理的に異なる subgroup も空行で区切る。短い Execution Ref の Alias 群など、
一目で同じ group と分かるものまで一律に空行を挟む必要はない。

特に Page / PageModel の View / Derived State は、必要に応じて
「Data Projection → Display Readiness / Error → Activity / Loading → Operation Availability」
等の **意味単位**に分ける。固定分類や汎用 State Object 化を要求しない。
単一の `View / Derived State` section 内でも、group の切れ目に空行を入れ、
State が増えて見通しが悪い場合だけ目的のある短い group comment を添える。
`visits` / `visitPlaces` のような data projection と、
`isVisitSectionPending` / `canEditVisits` のような判定を無区分で連ねない。

同じ `isPending` を複数の判定・Action・template で使う場合は先に定義し、後続で再利用する。
**非自明な State flag / Guard の近くには、その判定が必要な理由**（防ぐべき誤操作、
他の表示状態との区別、SSR / Retry / 必須 refresh などで守る Contract）をコメントに残す。
`// Visit 編集可能かを判定` のような変数名の言い換えは不要。
一つの単純な否定条件なら、説明不要な `can...` を増やさず元の Execution State のまま使ってよい。

`&&` / `||` で3つ以上の条件をつなぐ場合、または式が長い場合は、演算子の前で改行し、
各条件を別行にする。script / template とも同じ方針とする。

基本となるsection候補は次のとおり。

```text
Types
Meta
Inputs
Dependencies
Command / Query Executions
View Model / Derived State
Synchronization / Reactions
Actions
```

これは固定された必須sectionや固定順序ではない。実際に存在するresponsibilityに応じて省略・追加・具体化し、上から読んだときにPage compositionの流れを追える順に並べる。

代表的なownership:

```text
Types
→ Page / PageModel内だけで意味を持つtype / interface

Meta
→ useHead等のpage metadata

Inputs
→ route params / props / parsed Domain ID等、Pageへ与えられるinput / context

Dependencies
→ UseCase / service等、Pageが取得するdependency

Command / Query Executions
→ createQueryExecution / createCommandExecutionで構成するExecution

View Model / Derived State
→ Form、feedback state、Execution Stateから導出するcomputed

Synchronization / Reactions
→ watchQueryExecution / watchCommandExecutionによる同期とreaction

Actions
→ template eventから呼び出すoperationと、そのoperationを支えるlocal function
```

例えば次のように記述する。

```ts


/* ===== Types ===== */

interface PageMessage {
  readonly text: string
}


/* ===== Inputs ===== */

const planId = TravelPlanId.parse(route.params.id)


/* ===== Dependencies ===== */

const findUseCase = useTravelPlanFindUseCase()


/* ===== Command / Query Executions ===== */

const findQuery = createQueryExecution(/* ... */)
```

これらは code の逐語説明や単純な processing phase の label ではなく、UI orchestration に現れる architectural responsibility の境界を可視化するための comment である。

`watchQueryExecution` / `watchCommandExecution` のoption objectでは、短い `onDataUpdated` / `onSuccess` と `onFailure` の間に機械的な空行を入れない。同じobject内の隣接callbackは詰めて記述し、各callback内部に複数のmeaningful processing stepがある場合だけ、そのbody内を空行で分ける。

## 9. Do not add empty lines mechanically

Whitespace を最大化することが目的ではない。

一般的な block 開始直後・終了直前の空行を機械的には要求しない。

ただし、次の body が compact ではなくなった場合は、body の開始を視覚的に分離するため opening brace 直後へ空行を入れる。

- 複数 member を持つ named class / interface declaration
- 複数 statement / declaration / processing phase を持つ function declaration / method / constructor

単一 member / 単一 statement に限らず、短い guard と後続処理や短い callback body でも省略してよい。固定の statement 数・行数 threshold ではなく、scanability を基準に判断する。

Object literal、object type、control-flow block 等へこの Rule を一般化しない。

通常運用で使う Formatter と整形規則を揃える。object literal / 型リテラルの内側は通常のブロックと同じく2スペースとする。

## 10. Return object readability

### Property order

interface / type / object literal の property は、アルファベット順ではなく意味・重要度・関連性で並べる。
ID / status 等の識別・状態情報をまとめ、開始日 / 終了日のような関連項目は隣接させる。
Form の入力項目は画面の表示順を基本とし、対応する Domain / Application Input / DTO / Mapper も
意味が対応する範囲で順序を揃える。既存の無関係な object まで一括で並べ替える必要はない。
副作用を持つ property の評価順序や spread による上書きの意味は変更しない。

### Factory return values

複数 member を返す Architecture Factory では、return object を Public API Shape として読みやすく保つ。

Substantial logic を return object 内へ直接記述しない。

```ts
const execute = async (): Promise<void> => {
  await asyncData.execute()
}

const refresh = async (): Promise<void> => {
  await asyncData.refresh()
}

return {
  clear,
  data,
  error,
  execute,
  isPending,
  refresh,
  status,
}
```

Simple な return object の property 間には機械的に空行を入れない。

単純 alias を必ず local variable 化する必要はない。目的は return expression 内に implementation logic を混在させないことである。

### Public API と internal derived state の判断

PageModel / WidgetModel / Factory の `return` は、その caller に公開する API として扱う。
内部の判定や data projection のためだけに使う値は、原則として内部に留めてよい。
ただし **使用箇所が現時点で一つだけだから非公開、単純 alias だから禁止**とはしない。

公開するか、独立した名前を設けるかは、次の観点のバランスで判断する。

- **Semantic clarity**: caller に公開する名前が、直接の Execution State 以上に意味や Policy を伝えるか。
- **Reusability / evolution**: 複数 caller で必要な安定した契約か、将来の利用を見越す具体的理由があるか。漠然とした拡張可能性だけで API を増やさない。
- **Symmetry / discoverability**: 関連する Query / Command / Action の並びとして意図的に対称な API を提示する価値があるか。対称性のために Semantics を歪めない。
- **Encapsulation / scope**: 内部実装の detail を不用意に公開せず、caller に本当に必要な操作・状態だけを見せられるか。
- **Readability / cost**: alias の追跡や `computed` の追加が、単純な式を直接読むより理解しやすいか。

例えば `planQuery.isSuccess.value` と `placeQuery.isSuccess.value` を同じ内部判定で並べるだけなら、
`isPlanQuerySuccessful` のような単純 alias は不要な場合がある。
`placeQuery` が PageModel 内だけで使われるなら、その Execution の生成・watch は維持して
`return` からは省ける。一方、`canEditVisits` が表示可否とは異なる操作 Policy を表し、
template と handler が共通に利用するなら、公開する named predicate に意味がある。

**公開範囲の最小化と対称的な API の一貫性は、どちらも目的ではなく判断材料**とする。
実際の caller と Application / UI semantics に即して選び、抽象化や機械的な API 削減を先行させない。

## 11. Comment / JSDoc / TSDoc

この Repository では、Comment / JSDoc / TSDoc を比較的厚めに記述する。

当面、**説明文は日本語を default** とする。Identifier、TypeScript / Vue / Nuxt の API 名、Architecture 上定着している technical term は無理に日本語化しなくてよい。

JSDoc / TSDoc は、説明が一文だけの場合も複数行形式で記述する。

```ts
/**
 * Error chain から trace identifier を抽出する。
 */
```

`/** ... */` の一行形式は使用しない。

`@param` / `@returns` は型情報を機械的に言い換えるためには追加しない。受け付ける入力 shape、normalization、fallback、戻り値の sentinel など、signature だけでは分からない semantic information がある場合に記述する。

特に Architecture Boundary に現れる exported abstraction には、短い名前や Type signature だけでは分からない設計意図を JSDoc / TSDoc として残す。

対象例:

```text
Domain Object
Value Object / ID
UseCase
UseCase Input / Output
Repository
Provider
Execution
Execution Watcher
Presenter
ViewModel / Form
Converter / Mapper
Error
Factory Method
important exported type
non-trivial support utility
```

必要に応じて次を説明する。

```text
何を表すか
なぜ存在するか
どの Boundary に属するか
誰が生成し、誰が利用するか
Invariant / normalization rule
入力値・戻り値の semantic meaning
副作用
Error semantics / cause preservation
SSR / Client behavior
Reactive state の identity / scope / lifetime
State transition semantics
Concurrency / stale result handling
禁止される dependency
一般的な convention と意図的に異なる理由
```

Method / Factory / companion operation についても、処理内容だけでなく「どの concept の責務としてこの operation が存在するのか」が非自明なら documentation を付ける。

Implementation 内の Comment は、次のような **code から直接は読み取れない理由** を残すために使う。

```text
なぜこの順序で処理するのか
なぜこの branch / guard が必要なのか
なぜ一般的な実装を採用していないのか
SSR / hydration / concurrency 上の注意
transport / application / presentation boundary を跨ぐ理由
将来の変更時に壊してはいけない semantic constraint
```

次のような Comment は避ける。

```text
コードを日本語で逐語的に言い換えるだけ
変数名・function 名から自明な内容
古くなりやすい implementation detail の重複説明
意味のない section comment の大量追加
```

「Comment を増やすこと」自体を目的にせず、**設計判断と semantic context を将来の開発者へ残すこと**を目的とする。

既存コードを documentation 追加だけのために一括変更する必要はない。ただし既存 abstraction を変更する場合は、その周辺の Comment / JSDoc もこの基準へ可能な範囲で揃える。

## 12. Named constant sets

Named Constant Set は原則として値だけの `as const` Object と、そこから導出する同名の Literal Union Type を使う。

```ts
/**
 * 旅行プランの通常利用と保管を表す状態軸。
 */
export const TravelPlanArchiveStatus = {
  /**
   * 保管へ移されていない状態。予定期間の分類からは決まらない。
   */
  Unarchived: 'unarchived',
  /**
   * 通常利用から保管へ移した状態。Plan の identity は維持する。
   */
  Archived: 'archived',
} as const

export type TravelPlanArchiveStatus =
    typeof TravelPlanArchiveStatus[
        keyof typeof TravelPlanArchiveStatus
        ]
```

Runtime Value と Type は同じ名前を使用してよい。

**Status / Enum / Domain や Application 上の意味を持つ Named Constant Set は、集合全体に加え、個々の値にも複数行 JSDoc / TSDoc を付ける。** 値の意味、成立条件、境界・他の意味軸との差、必要に応じて transition / persistence / UI 契約を説明する。名前や文字列を言い換えるだけの説明にしない。技術的な定数の自明な値へ機械的に冗長な説明を追加することは目的としない。新規作成・変更時から適用し、既存コード全体をコメント追加だけのために一括変更する必要はない。

Named Concept が `from(...)` 等の operation を併せて公開する場合、Literal Union Type に function が混入しないよう、値の集合と operation の型を区別する。複数の独立 Concept を上位 Object から参照可能にする場合も、個々の責務・型・明示的な依存を維持する。

`TravelPlanStatus` はこの構成の試行例であり、`Temporal` と `Archive` をそれぞれの独立した Concept へ直接結び付ける。各値と個別 operation は元の Concept が所有する。他の Status へ同じ Directory や集約 Object を一律に要求しない。

`const enum` は禁止しないが default にしない。

Magic String や意味のある Anonymous Literal Union を必要以上にばらまかない。

### Validation Syntax と Domain Invariant の Ownership

`Uuids.isCanonicalV7(value)` や `Strings.hasTrimmedLengthBetween(value, min, max)` のような **domain-agnostic な判定処理**は Support へ置ける。一方、`TravelPlanId.isValid` / `CostEstimate.parseName` 等の Named Concept は、自分の受理条件、Brand、正規化結果、違反時の Error の意味を引き続き所有する。Support の汎用検証関数に Domain 固有の範囲値や Error Mapping を押し込まない。

### Error Code と HTTP 分類

同じ領域内で同じ Application Meaning を表す Error Code は、`as const` Object + 同名 Literal Union Type の Named Constant Set で共有し、**外部へ公開する Error Code の文字列は大文字の `UPPER_SNAKE_CASE`** に揃える。比較時にも文字列リテラルを散在させず、Named Constant を参照する。UseCase ごとの `from(...)` と userMessage、元の cause / traceId は各 Concrete Error が所有する。内部の Domain invariant kind や HTTP status と Application Error Code を無条件に同一視しない。

`HttpStatus` は普遍的な HTTP status 数値を保持する。複数 Context Port が共有する「400 / 409 / 422 をこの API では入力拒否と見なす」といった**契約固有の分類**は、Support ではなく Context の Infrastructure 側で名前付き predicate として表現する。特に HTTP 409 は常に入力不正とは限らず、他の Repository へ分類を強制しない。


## 13. Concept-owned operations

Operation が自然に Named Concept に属する場合は `Concept.operation()` を優先する。

```text
TravelPlan.create(...)
UserId.from(...)
UserId.parse(...)
SomeError.from(...)
```

目的:

```text
Conceptual Namespace
IDE Discoverability
Readability
Shorter Operation Names
Semantic Cohesion
```

Domain Behavior と UseCase Orchestration を混同しない。

## 14. Tree-shaking and module design

Standalone ESM export が object property より fine-grained tree-shaking に有利な場合があることは理解する。

ただし small internal Domain / Application API では、Tree-shaking のためだけに `TravelPlan.create()` 等を standalone function へ変更しない。

優先順位:

```text
1. Correct semantics
2. Correct dependency direction
3. Responsibility separation
4. Readability
5. IDE discoverability
6. Maintainability
7. Measured bundle/performance impact
8. Hypothetical micro-level tree-shaking
```

Responsibility-focused file separation と explicit imports によって細かな ESM Dependency Graph を維持する。

Import-time side effects は可能な限り避ける。

Large Optional Dependency では次を重視する。

```text
narrow ESM imports
dynamic import
code splitting
lazy loading
module boundary
actual bundle measurement
```

Domain / Application API を hypothetical bundle concern だけで redesign しない。

## 15. Formatting principle

### Indent / continuation / line width

2026-10-29から試行していた object literal / 型リテラル内の4スペースは、現在は2スペースに統一する。

JS / TS / Vue Template / HTML は通常の階層を2 spaces、引数・式等の continuation を
元の行の開始位置から追加4 spacesとする。callback の `{ ... }` 内は通常の Block として
2 spacesずつ深くする。すべての「2行目以降」を continuation とみなさない。
配列、class / interface、destructuring は通常の2-space indent とする。
**複数行の object literal と型リテラルのメンバーは内側へ2スペース下げる。** 入れ子も階層ごとに2スペースずつ下げる。
値側のproperty / shorthand / spread / methodに加え、型側のproperty / method signature / index signatureも含む。
`defineProps<{ ... }>()` の型引数、`TravelPlanContent & { ... }` の交差型、型の中にnestedした `{ ... }` にも適用する。
そのobject内にあるfunction / if等のBlockは、引き続き2 spacesずつ深くする。
閉じ波括弧は囲む式に応じたFormatterの位置に揃える。一行で読めるobjectを機械的に展開しない。
template literal等の文字列内容やVue Template / CSSへこの規則を適用しない。
この規則は今後の新規作成・編集でも適用する。
Objects の `Align on value` を現在の試用設定とし、複数行のobjectでは値の開始位置を揃える。
値の列は、メンバーを2スペース下げたうえで、キーの長さに応じてコロンの後ろに空白を加えて揃える。

長い `super({ ... })` や `return { ... }`、Conditional Spread の内側でも、複数行の object literal のメンバーは、その object の階層から2スペース下げる。複雑な nested object / conditional ternary は外側と内側の境界が読めるように改行する。短い一行の object literal は維持してよい。

対象を示す引数と複数行の設定 object を続けて渡す呼び出しでは、呼び出し名の直後で改行し、対象と object の開始を同じ継続行に置いてよい。特に HTTP の `request(path, options)` で options が複数行になる場合は、短い path であっても次の形式を優先し、呼び出しと対象・設定のまとまりを読み分けられるようにする。短い設定 object だけの場合は引数を別行に置く形や一行で読める形も許容する。一般の呼び出しへ一律に適用せず、Formatter の強制規則にしない。

```ts
const response = await client.request(
    path, {
      method:         HttpMethod.Get,
      responseSchema: responseSchema,
    })
```

通常のindent / spacing等は共有の.editorconfigを参照する。
Repository全体を明示的に整形する場合は `npm run format:indent` を任意で実行してよい。少数の変更対象を補正する場合は、対象ファイルを指定したESLintを優先する。
`npm run format:indent:check` は変更せずに確認する。ファイルを限定する場合は
`npx eslint app/path/to/file.ts --fix` のように指定できる。
毎回の実行、保存時の自動修正、Git hook、CIへの組み込みは要求しない。
IntelliJ CLIは必要なら1ファイルから使ってよい。使用の要否は、実行後のStylisticや個別調整も含む作業コストと品質で判断する。

`eslint.config.mjs` では `@stylistic/indent` 一つだけを有効にする。
基本幅は2スペースとし、`ObjectExpression` の既定値を使う。runtime の object literal と型リテラルの内側は、基本幅と同じ2スペースになる。
引数・チェーンの継続4を保つ補助指定を加え、destructuring、indexed access type、
式body等の既存alignmentは除外指定でIntelliJ / 記述規約に委ねる。
Align on valueのコロン後の空白、改行位置、importの一行表記を変更する規則は追加しない。
VueはScriptを解析するparserだけを設定し、Template / Styleの整形規則は追加しない。
120文字程度は折り返しを検討する目安であり、
一律の上限ではない。意味的にまとまった140〜160文字程度の行や、長い import の一行表記を許容する。
import は `{ name }`、object literal は `{ initial: 'server' }` のように内側へ空白を入れ、
import を長さだけで自動分割しない。

### 自動整形の対象ファイル境界

**自動整形はTaskで対象としたファイルを列挙して実行する方式をDefaultとする。** IntelliJ CLI、ESLint `--fix`、その他のFormatterに共通して適用する。通常は現在のTaskで新規作成・変更するRepositoryの正式なソース・文書・設定ファイルに限定し、探索起点のディレクトリ全体やRepository全体を安易に渡さない。

- 原則としてGitの管理対象で、かつTaskの編集対象に含まれるファイルを選ぶ。登録前でも、**今回正式に新規作成しGitへ登録予定のファイル**は個別に指定してよい。
- GitのIgnore対象、Taskとは無関係な未追跡ファイル、一時作業物、生成物、ローカル専用の控えは整形しない。単にWorktree内に存在することや拡張子が一致することを対象選定の根拠としない。
- ドットで始まるファイル・ディレクトリを**再帰探索で自動追加しない**。一方、正式にTask対象となる管理済み設定や、新規作成する設定等は明示指定して整形してよい。不可視かどうかだけを許可・禁止の唯一の条件にしない。
- Repository全体の整形をユーザーが明示した場合でも、対象候補を確認してから行い、無関係な作業物・Ignore対象を除く。整形後のDiffと対象外への変更の有無を確認し、他Agentの未コミット変更を巻き込まない。

`git ls-files` は管理対象の候補確認に使えるが、一覧全件が今回の整形許可を意味するわけではない。`.gitignore`やFormatterの既定除外だけでは、明示的に指定したパスや別のFormatterでの誤整形を防げない。全体用の`npm run format:indent`（`eslint . --fix`）は明示的な全体整形Taskに限定し、通常はファイル単位のCLI引数を使用する。

### ローカルFormattingにおけるIntelliJ CLIの利用

**IntelliJ IDEAのCLI `format.sh` は、単体ファイルでも少数ファイルでも、必要なら積極的に利用してよい。**
複数ファイルの自動整形だけに利用範囲を限定しない。既存の`.editorconfig`を使い、対象ファイルを明示して実行する。
IntelliJ CLIは自動整形が有効な場合の第一候補だが、**ファイル数を機械的な使用条件にはしない。**

使用するかどうかは、IntelliJ CLIの起動・対象指定・実行後のStylistic適用・個別の手動補正・
差分確認まで含めた**作業全体のコストと品質**で判断する。
たとえば単体ファイルでもIDE整形の方が効率的なら利用し、少数ファイルでStylisticや手動補正だけの方が
速く正確ならCLIを省略してよい。都度の厳密なコスト計測や両方式の試行を求めるものではない。
Agentによる大量の機械的な手動書換えを当然の第一手段にせず、無関係なRepository全体の一括整形もしない。

- 実行前にWorking Treeと対象差分を確認し、他者や他Agentの未コミット変更を保護する。必要なら独立した検証用Cloneやファイルのコピーで試す。
- macOSの既定のインストール例は`/Applications/IntelliJ IDEA.app/Contents/bin/format.sh`。
  実際のインストール先・使用できるClientは確認する。CLIの`-allowDefaults`と、
  必要に応じて`IDEA_PROPERTIES`でconfig / system / plugins / logを隔離した実行例は
  [Formatting検証記録](reports/formatting-intellij-2026-10-29.md)を参照する。
- IntelliJ CLIで整形した後は対象範囲を Stylistic で確認し、必要に応じて補正する。
  少数・個別ファイルでは`npx eslint <file> --fix`のように対象を限定する。`npm run format:indent`は`eslint . --fix`でRepository全体を変更し得るため、全体が明示的な整形対象である場合に限る。
  `npm run format:indent:check`は非変更の検証であり、自動整形の代替ではない。
- `format.sh`もStylisticも、Vue Templateの属性選択・本文Whitespaceや、全てのAlign on value・
  意味的な改行を自動保証しない。出力Diffを確認し、必要な個別調整、再整形時の安定性、
  変更されたUI Text/DOMの意味と必要なテスト・型検証を確かめる。
- IDEがない、SandboxがCLIのSocket利用等を拒否する、または対象範囲では自動整形が不適切な場合は、
  未許可の権限昇格や無理な一括実行を行わず、理由を示して限定的な手動編集など安全な代替を選ぶ。

この手順は**自動整形が適切な場合の道具の選択基準**であり、
IntelliJ CLIの毎回の実行を義務づけるものでも、Stylisticや人による最終判断を置き換えるものでもない。

### Compact bodies / control flow / CSS

- `catch` / `else` / `else if` は直前の `}` と別の行に置く。
- 空の constructor / function / method は `{}` の一行形式を保つ。
- 短い guard / early return の前後や、短い callback の body 冒頭に空行を機械的に追加しない。
- CSS は短い1プロパティの rule / keyframe を `.spinner { animation: none; }` のように一行でよい。長い値・selector・comment がある場合は複数行を選ぶ。
- indexed access type の `typeof` / `keyof` / 閉じ `]` は IntelliJ の整形結果に従う。通常の配列と見え方が異なっても、閉じ `]` の位置だけを手動で補正しない。

### Vue Template attributes

属性順、Directive / Binding / Event の意味、DOM 構造、Text / Interpolation / slot の
意味のある whitespace を保持する。属性を並べ替える操作は Formatting と分ける。

- 0〜1属性、短い通常の2属性は一行を基本にする。長い Component 名や複雑な式なら少数属性でも改行してよい。
- 3属性以上、または複数の Vue 関連属性は複数行を優先する。ただし、非常に短く一行の方が読みやすい例外を認める。
- `ul` / `li` / `div` / `input` / `label` 等、5文字以下のタグは先頭属性を同行に残す形を優先する。複雑な値まで強制しない。
- 長いタグ・Component は先頭属性から改行してよい。タグ名の文字数だけで一律に決めない。
- 複数行では属性を縦に揃える。先頭属性が同行にある場合、その桁への alignment が continuation の幅より優先される。
- 属性選択と先頭属性の位置は人が判断し、IntelliJ はその手動改行を保持する。属性数・Directive・タグ名長による選別を Formatter の保証としない。

開始タグが複数行なら、本文は基本として次の行へ置き、閉じタグも別の行へ置く。
ただし、隣接する inline 要素や slot 内の空白が意味を持つ場合は、機械的に改行しない。
本文改行で Vue の Text node の前後へ空白が加わることがあるため、DOM / 属性 / 式の一致に加え、変更された文字列と表示境界を確認する。

本文を持つタグでは、閉じタグ前への自動改行も Vue の Text node を変え得る。
`.editorconfig` の inline-content 保持対象は今回の代表 SFC で検証したタグを含む。
新しい Component に広げるときは本文の whitespace と再整形2回目の安定性も確認する。

IntelliJ の `ij_*` は Prettier / ESLint の規則ではない。別 Formatter の導入時は
インデント、属性 alignment、手動改行が往復しないことを別途検証する。
実測と制約は [Formatting 検証記録](reports/formatting-intellij-2026-10-29.md) を参照する。

### Vertical whitespace

> Vertical whitespace を使って conceptual boundary を可視化する。

Blank Line を wasted space と扱わない。

同時に、Blank Line を機械的に増やさない。
