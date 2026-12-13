# Structure and Ownership（構造と責務配置）

この Architecture は 汎用的な layer-first の構造を最上位に置かず、**意味に基づく責務配置** を先に表現する。

目的は ディレクトリ数を増やすことではない。ファイル構造と import graph から「何のためのコードか」「どこへ依存しているか」「変更の影響範囲はどこか」を追える状態を作る。

## Top-level ownership（最上位の責務配置）

```text
app/
├─ contexts/
├─ framework/
├─ support/
├─ stores/
└─ ui/
```

### `contexts/`（コンテキストの配置）

アプリケーション固有の業務・機能上の意味を、**同じボキャブラリと変更理由を共有するまとまり**として配置する最上位の単位。

ここで `Context` という名前を使うのは、単なる機能フォルダや画面単位ではなく、「この範囲では同じ言葉・ルール・UseCase が一貫した意味を持つ」という境界を表したいためである。DDD の Bounded Context と近い考え方を持つが、この Repository ではフロントエンド上の最上位 Domain Boundary を表す名称として `Context` を使う。

```text
contexts/
→ TravelPlanner（TravelPlan / Place / CostEstimate Kernel と Budgeting Capability）
→ Analytics（Tracking Kernel）
→ Auth（将来例）
→ ...
```

この図は代表的な配置例であり、すべての現行Context / Kernel / Capabilityを維持する台帳ではない。実在する構成は `app/contexts/` 以下の現行Codeで確認する。

分割単位はページ数、API endpoint、DB table、技術レイヤーではなく、**業務・機能上の意味のまとまり**を基準にする。

同じ名詞やルール、UseCase、Repository 契約を同じ意味で説明でき、変更理由も強く関連するなら同じ Context に置く。一方、使うボキャブラリやルール、ライフサイクル、外部依存、変更理由が独立して発展するなら、別 Context として分ける候補になる。

Context 内でさらに意味のあるDomain 単位へ分割できる場合は `kernel/`、複数 Kernel の組み合わせが必要な場合は `capabilities/` を使う。したがって、`contexts/` は細かな機能分類ではなく、その内側の Kernel / Capability を束ねる最上位の意味境界である。

複数箇所から利用されること自体は `framework/` へ移す理由にならない。アプリケーション固有の意味を持つなら、Context がその責務を持ち続ける。

### `framework/`（アーキテクチャ機構）

この Repository が意図的に定義する 再利用可能な Architecture 契約 / 仕組み を所有する。

現在の代表例:

```text
app/framework/cq-execution/
app/framework/error/
```

Framework は 具体的な Context を知らない。

```text
framework -X→ contexts
```

Context / UI は Framework を利用できる。

```text
contexts → framework
ui       → framework
ui       → contexts
```

単なる共通化、将来使いそうという予測、重複排除だけを理由に Framework の抽象を作らない。

### `support/`（技術支援）

Architecture を知らなくても意味が成立する Domain に依存しない技術 utility・構造的 Value Contract を所有する。

候補:

```text
String utilities
Date / Time utilities
Object utilities
generic Zod helpers
generic Error guards
HTTP technical mechanism
Logging technical mechanism
```

次の問いで判断する。

> この utility は、この Architecture を知らなくても意味が成立するか？

Architecture 語彙や Context の意味 を `support/` へ逃がさない。

`app/support/` は意味上の分類であり、全 export の cross-runtime 利用を保証する名前ではない。
Nitro から利用する場合も各 module の実際の依存と runtime contract を確認する。
現在の `Loggers` / `TraceId` / `Strings` は Vue instance / DOM に依存せず Server でも利用できる。

#### Envelope（Data と付随情報の構造的 Value Contract）

`support/Envelope/WithMeta.ts` は Data と、その同じ値に対応する Meta を一つの値として関連付ける type-only contract。

```ts
export type WithMeta<Data, Meta> = {
  readonly data: Data
  readonly meta: Meta
}
```

HTTP / Error / CQ / Framework に依存せず、Meta の具体的な意味・型・配置は利用側が所有する。readonly は deep freeze を意味しない。WithMeta 自体に変換 operation や I/O、意味分類を持たせない。HTTP での使用は [Transport and API Boundary](05-transport-and-api-boundary.md) が所有する。

新しい Envelope の形状・別名は実際の利用要件に応じて判断する。将来の pagination 等を理由に未使用の Wrapper や Meta 型を先に作らない。

#### Support extraction criteria（Support への抽出基準）

`support/` への配置は、**利用回数ではなく operation の意味と ownership** で判断する。
次が満たされれば、最初の concrete usage が1か所だけでも抽出してよい。

- Domain / Context / UI purpose / この Architecture の固有 vocabulary を知らなくても、技術的・値レベルの semantics を説明できる。
- 操作と戻り値の contract が小さく明確で、Named Operation にすることで caller の読みやすさ・discoverability が改善する。
- 同じ意味での再利用が自然に見込め、抽象化・依存追加のコストが小さい。

**Support は値の変換・検査など「どう処理するか」を所有する。
その operation をどの入力に適用するか、結果を何と解釈するかは caller が所有する。**

```text
Strings.toUndefinedIfEmpty(value)
→ '' のみを undefined にする string-level operation

TravelPlanContentForm.toInput(form)
→ description の '' を「値なし」と扱う Presentation policy
→ 必要な箇所で上記 Support operation を呼ぶ

DateTimes.isValidYmd(date)
→ 単体の年月日の実在性を検査する technical operation

TravelPlanContentFormValidation.isValid(form)
→ 日付の順序を含む Form content validity を判定する Presentation policy

DateTimes.parseYmdAsUtcDate(value)
→ 検証済みの年月日を UTC 00:00 の Date 表現へ変換する technical operation

DateTimes.differenceInUtcCalendarDays(start, end)
→ UTC 暦日の日数差を返す。同日0、逆順は負数。入力 Date は変更しない

DateTimes.formatYmd(value, formatter)
→ Formatter の暦・数字体系を確認し、指定timezoneでの年月日を YYYY-MM-DD に組み立てる

TravelPlanDetailOverview の startDateLabel / endDateLabel
→ 詳細画面向けに YYYY-MM-DD と帰着日未定の表示を選ぶ責務は Presentation が所有する
```

年月日用の UTC Date は計算・表示のための表現であり、地域における実際の開始時刻を定義しない。
`DateTimes` の1日分の milliseconds 定数は UTC 暦日計算の内部に閉じ、地域の local day が常に24時間であるとは扱わない。
`app/ui/support/` の Formatter は表示対象の Concept を第一階層とし、`date/formatters/` と `currency/formatters/` に配置する。
`UtcMonthDayFormatter` は `ja-JP` の月日表示と UTC を固定する。UTC は UTC 00:00 の Date 表現から元の暦日をずらさず表示するためであり、旅行の時刻基準を定めない。
`TokyoYmdFormatter` は `ja-JP`・Gregorian / latn・`Asia/Tokyo` を固定し、Home・Plan 一覧・詳細の基準日を得るために使う。
`CurrencyFormatter.format(amount: number): string` は UI の通貨表示契約。内部で `JpyCurrencyFormatter` を参照し、現行の JPY 表示方針を適用する。Context の Money と Currency の意味はその Domain が所有する。
表示・地域の方針は UI Support が所有し、`DateTimes.formatYmd` が暦日を組み立てる。汎用の日付計算・形式検証は `app/support/DateTime/` が所有する。

**Support 化を複数箇所での利用まで待つ必要はないが、初回から必ず抽出する義務もない。**
単なる重複削減や予測だけで巨大な Utility Namespace / generic framework を先行構築せず、
特定 field / Context / UI の意味判断を technical utility に吸収しない。
Small Named Operation の抽出と architecture-level mechanism の導入は別の判断とする。

### Prototype Server の所有

`server/api/travel-plans/` / `server/api/places/` は薄い route entrypoint とし、実装は
`server/contexts/TravelPlanner/` の `persistence/`、固定データの `seeds/`、`http/schemas/` と
HTTP helper に分ける。Server の規模に対して不要な Kernel / Layer の並行構造は作らない。
`StoredTravelPlan` は保存表現として維持し、shape が同じだけの Response DTO を重複定義しない。
egress の Zod 検証は HTTP boundary が所有する。Client / Server Schema は別々の boundary contract である。

### `stores/`（アプリ全体の共有状態）

特定 Context に自然に所有されない **application 全体で共有する Reactive State** を所有する。

Store は Pinia / `useState` 等の 実装方式 の名前ではない。application 全体で共有される同一性 / ライフサイクルという意味上の役割 を表す。

SSR サーバー では request / Nuxt app instance ごとに隔離し、クライアント hydration 後は 現在の app instance の lifetime で共有する。process 全体で共有される mutable singleton にはしない。

### `ui/`（UI）

具体的な UI 構成 / 描画 を所有する。

```text
app/ui/
├─ pages/
├─ layouts/
├─ components/
└─ widgets/
```

Context 固有の Presentation 表現 は `contexts/.../presentation/` が所有し、具体的な Page / Widget / Component 構成 は `app/ui/` が所有する。

## Context boundary（コンテキスト境界）

最上位の Domain 境界は Context。

```text
Context
├─ kernel/
├─ capabilities/
└─ shared/
```


### Kernel（中核ドメイン）

Kernel は Context 内で基本的な Domain Concept とその意味・不変条件・操作を所有する。**Kernel 自体は Bounded Context ではない。** その基本 Concept が他 Kernel の Domain Concept を参照または内包しても、それだけで Capability へ移す理由にはならない。

### Capability（複数カーネルを組み合わせる機能）

現行の分類規則では複数 Kernel を組み合わせる**独立した業務目的**が成立する場合にのみ導入する。Kernel 間の import 数や参照先 Entity 数で機械的に判断しない。単一 Kernel 依存 Capability / Capability → Capability 等の一般的条件変更は引き続き Planned Proposal。

```text
Capability → Kernel    # 許可
Kernel → Capability    # 禁止
Kernel → Kernel        # 必要な Domain Concept の意味・所有権・依存方向で判断
```

同一 Context の Kernel 間では、自己の基本 Concept に必要な他 Kernel 所有の Domain Concept を利用し得る。**可能なら ID のような最小の公開 Domain Concept への参照を優先**するが、ID だけを唯一の許可範囲にはしない。依存先の Provider / Infrastructure / 内部実装へ自由に侵入することは許可しない。Semantic Ownership、主従、変更への結合、不要な逆方向依存、実行時循環を検討する。公開専用 Barrel や `shared/` への概念移動を機械的に要求しない。

PR #44 の TravelPlan → PlaceId、関連 Place を含む Find の公開 Domain 型に加え、PR #66 では CostEstimate → Plan / Visit / Place の公開 ID 参照を扱う。いずれも自身の基本概念を表すための依存であり、他 Kernel の Provider / Infrastructure へ依存しない。新たな参照は必要性と境界を別途レビューする。PR #43 の未採用依存表全体の承認ではない。

TravelPlan が `visits: TravelPlanVisit[]` を所有することは Plan の自然な Domain Meaning として採用する（PR #44 の Domain Composition）。Visit の個別追加・削除という Application Operation が別に存在しても、それだけで独立 Capability / Aggregate とはならない。詳細は [Contexts and Domain](02-contexts-and-domain.md#place--visit) を参照する。

`Budgeting` は Plan / Visit / Place / CostEstimate を予算管理という独立した目的に合わせて読み取り、任意上限を保存する具体的な Capability。`CostEstimate` は上限との比較がなくても成立するため Kernel が所有する。中立的な Money は Context の `shared/domain/` が所有する。Application の複合 `BudgetOverview` は Capability に置き、Kernel から逆参照しない。[具体的な契約](02-contexts-and-domain.md#budgeting--costestimatepr-66)を参照する。

### Kernel / Capability are not layers（カーネル / ケイパビリティはレイヤーではない）

Kernel / Capability は Clean Architecture Layer ではない。

必要に応じてそれぞれが次を持てる。

```text
providers/
usecases/
domain/
infrastructure/
presentation/
```

これらを Context より上位へ取り出し、汎用的な最上位 `domain/ application/ infrastructure/ presentation/` へ変更しない。

## Optional abstractions（任意の抽象）

次は Architecture 全体で常に必須となる雛形 ではない。

```text
Domain Object
Repository
Mapper
Presenter
ViewModel / Form
Converter
Presentation State
PageModel
Widget
Capability
```

ただし、**必須ではないことと、最初から構造化してはいけないことは別である。**

Context / Framework / Support / UI といった大枠の Boundary や、責務を置く代表的な場所が十分に整理できているなら、プロジェクト開始時からある程度の構造を用意してよい。毎回配置をゼロから判断せずに済み、一貫性や発見しやすさを保ちやすくなる。

その大枠の中で、個々の機能に Domain Object / Repository / Presenter / ViewModel / PageModel 等をどこまで導入するかは柔軟に選択する。すべての機能へ同じ抽象の組み合わせ を機械的に要求しない。

例えば 読み取り専用 UI が QueryExecution の data を template / computed から直接利用して十分なら、Presenter / ViewModel を追加しなくてよい。一方、責務や配置が十分に明確で、初期構造として用意することが開発上の迷いを減らすなら、実装が複雑化するまで ディレクトリや Named Concept の導入を待つ必要もない。

## Scaling within the same structure（同じ構造の中でのスケール）

規模に応じて Architecture 自体を切り替えるのではなく、同じ 境界 / 責務の所在 の中で 責務 の粒度を変える。

ミニマルな機能では、例えば次で十分な場合がある。

```text
Page
→ QueryExecution / CommandExecution
→ QueryUseCase / CommandUseCase
```

責務が増えれば、同じ分類体系の中で必要な責務の所有者 を追加する。

```text
Page / PageModel
→ Execution
→ UseCase
→ Repository
→ Infrastructure
→ Transport

Application / Domain Data
→ Presenter
→ ViewModel / Form
→ UI
```

ここで重要なのは、上段を「未完成な構成」、下段を「完成形」とみなさないこと。どちらも同じ Architecture の有効な選択であり、必要な責務 の数が異なるだけである。

大枠の分類と依存方向が安定していれば、機能やチームの規模が増えても 配置 の判断基準を変えずに 責務 を分割できる。逆に、小さい機能へ大きな機能と同じファイル / 抽象の組み合わせ を要求する必要もない。

## Structural flexibility and Vertical Slice validation（構造の柔軟性と縦断実装による検証）

Vertical Slice は Architecture を実装で検証する有力な方法だが、常に最初に行うべき唯一の設計手順とはしない。

まず大枠の 境界 / 責務の所在 を明確にし、その中で個々の抽象 の粒度を選択する。Vertical Slice は、その選択が実際の Application の処理の流れで自然か、過剰または不足していないかを確認し、必要に応じて調整するために利用する。

新しい 抽象 を検討するときは、例えば次を確認する。

1. 大枠の 境界 / 責務の所在 は明確か。
2. その責務の自然な責務の所在 はどこか。
3. Named Concept にすることで意味・発見性・一貫性が改善するか。
4. 直接的な実装のままで十分か、分離する価値があるか。
5. Framework 全体の不変条件なのか、Context 固有の意味なのか。
6. 汎用的な utility なら `support/` ではないか。
7. 単なる ファイル数削減 / 重複削減 が目的になっていないか。
8. 必要に応じて Vertical Slice で実際の 依存関係 / ライフサイクルに通して検証できるか。

基本の考え方は次。

```text
Appropriate 境界 / 責務の所在 Structure
→ Local Abstraction Choice
→ Vertical Slice Validation（必要に応じて）
→ Adjustment
→ Repeated / Stable Rule
→ Architecture Specification
```

この順序を 固定的な手順 として強制せず、既に十分に確立した構造・責務については初期状態から適用してよい。

## State mechanism and observable scope（状態管理の仕組みと観測可能なスコープ）

`ref` / `reactive` / Pinia / `useState` / provide-inject 等の具体的な仕組み は 実装詳細 として隠蔽してよい。

一方、次は 外部から観測できる意味規則 なので 契約 / ドキュメント で必要に応じて明示する。

```text
local per invocation
provider-scoped
request-scoped
application-wide shared
```

同じ accessor を複数回呼んだときに同じ状態 identity を返すか、reset / dispose の責務を誰が持つか、SSR request 間で共有されるかは API 契約の一部である。

Module-スコープ の mutable reactive singleton は SSR request 間の 状態漏洩 を起こし得るため作らない。

## Legacy migration（既存構成からの移行）

Architecture docs は目標構成を定義するが、既存コードにはレガシー構成が残り得る。

同一の仕組みについて、旧 / 新 path を並行実装として併存させない。

- 小さな修正で移行が対象外なら、既存 path 内で完結してよい。
- 新しい Architecture 要素を追加する場合は、可能なら一貫した仕組み全体を目標構成へ移してから追加する。
- 移行を開始したら、同一の仕組みのファイル / import を同じ変更でまとめて移す。
- CQ Execution は Query / Command / `shared` / UseCase 契約を含むモジュール全体を1つの移行単位とする。
