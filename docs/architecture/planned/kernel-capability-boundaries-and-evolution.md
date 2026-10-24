# Kernel / Capability の意味境界と進化パターン — 設計検討記録

> **Status: Proposal / Under Review（未採用の設計検討）**
>
> 本文は、Context 内の Kernel / Capability の意味、依存規則、成長時の責務再配置について、現時点の到達点・根拠・議論の変遷・代替案・未決事項を記録する。
>
> **現在有効な実装規則を変更する文書ではない。** 現行の Source of Truth は [Contexts and Domain](../02-contexts-and-domain.md)、[Structure and Ownership](../01-structure-and-ownership.md)、[Agent Architecture Rules](../../agent/architecture-rules.md)、`AGENTS.md` である。特に現行の「Capability は複数 Kernel の組み合わせが必要なときのみ」「Place / Visit の限定例外を除き `Capability → Kernel` のみ」という制約と、以下の有力案は一致していない。レビュー・決定・正式仕様への反映までは混同しない。
>
> この検討の目標は、**ミニマルな開始から大規模な機能・チーム構成まで、Context / CQ UseCase / Execution / UI の基本思想を維持しながら、意味上の責務を段階的に発見・分割・移動できること**である。どのアプリも単一の「完成形」に必ず収束するという主張ではない。

Place / Visit Slice では、TravelPlan の Visit 契約・Schema・Mapper が Place の公開 ID module を
参照する限定例外を実装した。範囲は [現在の Place / Visit 仕様](../02-contexts-and-domain.md#place--visit)
および Agent Rules に明記し、この Proposal の依存表や Capability 条件の全面採用とは区別する。

**関連検討**: CQ を Filesystem に一対一対応させるか、Application I/O・Domain Rule・認可情報をどこに置くかという下位構造と判定責務の議論は、[UseCase 契約の配置と Frontend Domain Rule の責務](usecase-contracts-and-frontend-domain-rules.md) に独立して記録した。こちらも未採用の Proposal であり、現在の仕様を変更しない。

## 0. 結論を先に：現時点の有力案

**この Architecture の最小の約束**は、**命令的な Query / Command UseCase の実行結果を、それぞれの Execution が Reactive State に適応し、UI が宣言的に扱う**ことである。UseCase の Output は Domain Entity である必要はなく、単純な値や Application 固有の Output でもよい。Command が値を返さない場合も Execution の status / error / completion を利用できる。

```text
QueryUseCase / CommandUseCase
             ↓  execute / result
QueryExecution / CommandExecution
             ↓  Reactive State
        Declarative UI
```

`domain/`、Repository、独立した Input / Output 型、Schema、Infrastructure Adapter といった構造は **Architecture を成立させる必須セットではない**。必要な Domain Meaning、保存・取得、外部 I/O、検証の責務が現れたときに、それぞれを独立して追加できる。**Repository があっても `domain/` がない構成は成立する。** 逆に Domain Concept だけを使い Repository を持たない UseCase も成立する。

これは UI が UseCase を飛ばして通信や状態変更を行ってよいという意味ではない。**実際に HTTP Boundary が必要になった時点では、現行規約に従って Infrastructure 側で Zod による Transport 検証を実装する。** ただし、通信を持たない小さな UseCase を作るために、将来の Schema / DTO / Mapper や配置をすべて先に決める必要はない。**実装を段階的に増やせることと、必要になった境界の規約を守ることは両立する。** Kernel / Capability の分け方や各層の有無によらず、UseCase と Execution の役割は維持する。

### 0.1 二分類は維持し、分類を増やさない

最上位の Domain Boundary は引き続き **Context** とする。Context 内の Domain Module は、当面 **Kernel / Capability** の二分類を維持する。`shared/` は第三の業務 Module 種別ではなく、特定 Module の単独所有では説明しにくい小さな Context 共有契約等の置き場とする。

- **Kernel — Concept-oriented**: Context 内で、個々の業務能力に従属せずに説明できる基本的な Domain Concept、その意味・不変条件・関連する責務を所有する。構造として「このアプリは何を扱っているか」を明示する。
- **Capability — Purpose-oriented**: Context 内で実現したい、意味的にまとまった業務能力・目的と、その能力を成立させる固有の Concept・契約・処理を所有する。構造として「このアプリは何ができるか／どのような業務を扱うか」を明示する。

どちらも Domain Meaning を持つ。`Kernel = 型だけ`、`Capability = UseCase だけ`、`Kernel = Write`、`Capability = Read`、あるいは `Kernel = CRUD` という定義にはしない。

```text
Context
├─ kernel/
│  ├─ TravelPlan/
│  │  └─ domain/                  # 基本 Concept
│  └─ Place/
│     └─ domain/
├─ capabilities/
│  ├─ TravelPlanOperations/      # 作成・編集・検索をひとまずまとめる
│  ├─ PlaceOperations/           # Place に関する業務操作
│  ├─ TravelPlanVisitPlanning/   # Plan と Place の組み合わせに固有の能力
│  └─ TravelPlanRecommendation/  # 推薦という独立目的
└─ shared/
```

これは選択肢をすべて並べた**拡張可能な例**であり、必須 Scaffold ではない。

### 0.2 Kernel / Capability に必須の Layer や UseCase 数は設けない

双方とも、意味上の責務がある場合だけ `domain/`、`usecases/`、`infrastructure/`、`providers/`、`presentation/` を持てる。

- Kernel に UseCase が**存在しなくても**よい。Domain Model のみを所有する Kernel も成立する。
- Kernel 自身が Create / Update / Find 等の UseCase を所有してもよい。
- Capability に QueryUseCase のみ、CommandUseCase のみ、または両方があってよい。
- Capability は独自の Entity、検索条件、Policy、保存対象、Repository Contract、Presentation を所有できる。
- 実装上の型が一つもなくても、Application Operation の意味・契約として独立した能力の Ownership は成立し得る。
- Entity が ID を持つことは Kernel 昇格の必要十分条件ではない。検索条件の保存・編集が可能でも、その概念が検索能力と不可分なら Search Capability に残せる。
- Kernel はファイル数・UseCase 数を無理に最少化しない。**意味的な凝集性を小さな単位に保つ**ことを優先する。

### 0.3 Capability の「複数 Kernel 必須」条件は緩和を検討する

現行規則は複数 Kernel の Concept の組み合わせを Capability の成立条件とする。しかし、複数 Kernel に依存するか、Repository をいくつ呼ぶか、Server API が何回呼ばれるかは、その Operation の意味と一致しない。

有力案では、複数 Kernel を組み合わせる**固有の能力**は Capability の典型例としながらも、**単一 Kernel の Concept を利用する独立した業務能力**も Capability として認める。単純な CRUD から高度な検索へ成長したことだけで、自動的に移設を要求するものではない。

**複数 Kernel の利用は、Capability の必要条件でも十分条件でもないが、有力な切り出し判断材料の一つである。** 複数の独立した基本 Concept を組み合わせること自体に固有の業務目的・判断・調整責務が見いだせるなら、Capability として独立させる価値は高い。一方、ある Kernel の基本操作で他 Kernel の ID / 公開情報を参照するだけ、あるいは Page が複数 Query を組み合わせて表示するだけなら、その事実だけで Capability を新設しない。具体的な判断観点は §5.4、**概念モデルの成立条件と実装上の依存を区別する観点**は §5.5、成長例はパターン F に記録する。

### 0.4 依存は一方向の絶対規則より「公開契約・意味・実行時循環」を見る

有力案（**未確定**）：

| 依存元 → 依存先 | 検討中の扱い | 留意点 |
| --- | --- | --- |
| Capability → Kernel | 許可 | Kernel の公開 Concept / Operation 契約を使用 |
| Capability → Capability | 許可を第一候補 | 別能力の結果・操作を再利用する理由と循環を確認 |
| Kernel → Kernel | 許可を第一候補 | 同一 Context 内の公開 Concept や必要な Application Contract。依存の必要性を審査 |
| Kernel → Capability | 原則禁止を維持する候補 | 基本 Concept が特定能力に従属しない性質を守る。ただし実例で再検証 |

最初から「Kernel 間は ID 型だけ」という例外を規定するのは不自然。Place の名前・住所・公開 Domain Concept を本当に必要とする場合もある。反面、Kernel 間の無制限な実行時循環や内部 Infrastructure の直接 Import まで推奨するものではない。

ここでの「Public Contract」は必ずしも `contracts/index.ts` や巨大 Barrel の導入を意味しない。概念の所有元に定義を残し、他 Module から使える Export と内部専用実装を明示する。公開対象の専用 Path や Lint の導入は、必要性が分かってから判断する。


**PR #44 の具体化（2026-10-25）:** Context は最上位の Domain Boundary であり、Kernel 自体は Bounded Context ではない。`TravelPlan.visits: TravelPlanVisit[]` が他 Kernel 所有の `PlaceId` を利用しても「旅行プランは訪問予定を持つ」という基本 Domain Meaning なので Kernel に残せる。必要なら他 Kernel の Domain Concept に依存でき、可能なら ID 等に狭めて主従・循環を管理するが、ID のみを一律上限とはしない。Create / Edit の Visit 含み一括保存と Detail の独立 Visit Command は同じ Domain Concept に対する異なる Application Operation である。この判断は、本 Proposal の Capability → Capability、単一 Kernel Capability 等の全体採用ではない。

### 0.5 Kernel-first / Capability-first を双方の正当な出発点とする

- **Kernel-first**: 何を扱うアプリか、基本 Concept がはっきりしている場合。最初は Kernel の `domain/` と `usecases/` だけでもよい。
- **Capability-first**: 実現したい業務機能が先に分かっており、基本 Concept の独立した境界がまだ未発見の場合。Capability 内から始め、後に Kernel へ Domain Meaning を「蒸留」できる。
- **Kernel + Capability**: すでに概念・業務機能・チームの役割が明瞭な場合。最初から双方を設けてもよい。

いずれも同じ枠組みの中で責務の再配置を行える。**小さな開始が未完成で、大きなディレクトリツリーが完成品なのではない**。

### 0.6 CQ / Application I/O / Domain / Infrastructure は異なる分類軸である

**Query / Command は Application Operation の意味と Execution lifecycle の分類であり、Kernel / Capability の分類や Filesystem の階層とは別軸**である。どちらの Module にも Query のみ、Command のみ、または両方が存在し得る。CQ の区別は `QueryUseCase` / `CommandUseCase` の契約と、それぞれの Execution にすでに現れている。したがって `usecases/queries/` と `usecases/commands/` は整理の価値が現れた場合にのみ導入し、全 Module や Context 全体を強制的に CQ 別の Directory へ再編しない。

**Application Input / Output は CQ 分類よりも UseCase Boundary の契約である。** Query と Command は双方とも入力・戻り値を持ち、同じ意味の Application Contract を共有することもある。専用の型が必要なら原則 `usecases/inputs/`、`usecases/outputs/`、`usecases/errors/` のように所有できる。多数の Query / Command にそれぞれ固有の契約が生じた場合に限り、`queries/inputs/`、`commands/outputs/` 等へ局所化してもよい。ただし、それほど独立した意味や変更理由を持つなら、Directory の細分化より **Capability への責務切り出し**が自然ではないかも再評価する。これらはいずれも必須 Scaffold ではない。

**Application / UseCase は Domain の Concept を柔軟に利用できるが、Domain は Application 固有の Input / Output に逆依存しない。** UseCase の引数に `TravelPlanId` や `TravelPlanContent` をそのまま使い、意味が一致するなら `TravelPlan` を直接返してもよい。Application 独自の入力表現や Query-specific な Read Projection が必要な場合だけ `TravelPlanInput`、`TravelPlanSearchResult` 等を UseCase 側に定義する。「Query Result だから Domain Model」「Command Input だから HTTP DTO」と機械的に分類しない。Domain Concept と Application Contract の型の形が似ていても、意味・不変条件・変更理由は異なり得る。

```text
Query / Command UseCase + Application Input / Output
                            │ 必要な場合に依存
                            ▼
                    Domain Concept / Rule

Domain -X→ UseCase Input / Output
Domain -X→ HTTP DTO / Presentation Form
```

Query Result は Domain の表現を組み合わせることができる一方、Domain 自身を Query Result の表示・取得目的へ従属させない。Repository / HTTP endpoint / UI ViewModel の形や、通信・Repository 呼び出しの数から Domain Ownership を機械的に逆算しない。

Repository は必須 Abstraction ではない。さらに最小の形を説明するために、UseCase の `execute()` が直接 HTTP を呼び、その場で Response を検証して結果を返す**概念的な例**も考えられる。ただしこれは現行実装規約の変更提案や推奨実装例ではない。実際の HTTP Boundary では、現行規約どおり Context Infrastructure が Transport Schema / DTO / Mapper を所有し、Zod による検証を行う。**Application I/O と HTTP Request / Response DTO は別契約**であり、`presentation/` の Form / ViewModel とも混同しない。目的は、最初から Domain / Repository / Adapter 一式がなければ UseCase を作れないという誤解を避けることである。

具体的な `useXxxUseCase.ts` 一ファイル形、CQ ごとの任意 Directory、Domain に `models/` を常設しない理由、Frontend Domain Rule / UI Validation / Server Authorization の境界は、後続の [UseCase 契約の配置と Frontend Domain Rule の責務](usecase-contracts-and-frontend-domain-rules.md) に詳細を記録する。**両文書とも検討案であり、現行仕様の置換を意味しない。**

### 0.7 当面は実装や規約へ一括反映しない

本記録の結論は **有力な設計方向**であって、合意済みの新ルールではない。次の Place を含む Vertical Slice と独立レビューで分類・依存を検証し、採用したものだけ正式仕様と Agent Rules に昇格させる。

---

## 1. なぜこの整理が必要になったか

既存の枠組み `Context → kernel/ + capabilities/ + shared/` は、最初の一つの Kernel とその UseCase を表すうえで機能していた。しかし、独立した Place を追加し、TravelPlan がその Place を目的地として参照する要件を想定すると、「Kernel 同士は独立、Capability は複数 Kernel に必要なときのみ」という分類だけでは自然な参照を表現しにくくなる。

具体的には、Place が独立して作成・編集・保存可能であり、Plan は目的地 Place を参照し、Place 自体も他の Place と関連を持つ。Plan の詳細画面には、その目的地と関連する Place を表示したい。外部地図 API や AI API がない状態でも、ユーザーが関連を編集し、Server が保存できる。

この要件は、単なる TypeScript Import の許可・禁止だけでなく、次を区別する必要を明らかにした。

1. Domain Concept とその Owner。
2. 別 Concept への参照という Domain 上の関係。
3. その関係を取得・更新する Application Operation の Owner。
4. Query で読み取りたい Projection と UI の構成。
5. HTTP Endpoint が表現する Resource / Collection と Server 内部の処理。
6. Module 境界に課す依存制約。

この六つを常に同じ単位へ押し込むと、Kernel / Capability の配置が HTTP API 設計や画面追加のたびに揺れてしまう。

## 2. DDD との対応範囲：Context と Aggregate と Kernel は別

DDD の Bounded Context は言語・モデル・規則の意味が一貫する境界。同じ Bounded Context 内には複数の Aggregate が存在できる。Aggregate は主に整合性と変更の境界であり、他 Aggregate を参照する際は ID などを用いる設計が多い。

ここでの **Context は最上位 Domain Boundary**。しかし **Kernel は Aggregate そのものではない**。Kernel は必要なら Domain、UseCase、Repository、Infrastructure、Presentation まで所有する Domain-oriented Module である。Capability も Layer や単なる DTO ではない。

したがって、DDD Entity を持つことだけで Kernel と決めない。また「複数 Aggregate の読取を同時に行う UseCase がある」ことだけで Capability を作らない。Server の aggregate 更新・整合性・transaction と、Frontend の表示・Operation の Boundary は役割が異なる。

同じ Context 内で言語を共有するからといって Kernel 間の結合を無制限にするわけではないが、各 Kernel を別々の Bounded Context のように隔離する必要もない。

## 3. 最初の検討：Kernel の直接参照は許されるか

### 3.1 他 Kernel の ID 型だけを特別扱いする案

`TravelPlan.destinationPlaceId: PlaceId` を表すため、`TravelPlan` Kernel から `PlaceId` への `import type` を許可する、という最小例外を考えた。

これは実務上扱いやすいが、ID のみを特別扱いすると、Plan 側が Place の `name`、`address`、Category 等を本当に必要とする場合にまた例外が増える。ID 型だけに閉じることは **意味的な依存の不在**を保証しない。単に String Brand を共有するだけでも Kernel の意味上の関係は存在する。

結論候補は「ID だけ許可」ではなく、**他 Kernel の公開 Contract に必要な範囲で依存できる**というもの。ただし Entity 全体の安易な取り込みを推奨するものではない。

### 3.2 ID を Context shared へ移す案

`kernel/Place/domain/ids/PlaceId.ts` を `shared/ids/` に移すと Import Graph から Kernel 間依存が見えなくなる。しかし PlaceId の意味・生成・検証の Owner が Place であるなら、共有ディレクトリへの移動は ownership の偽装になる可能性がある。

`shared/` を使うのは、特定 Kernel が所有しない **Context 全体の共同契約**が実際に存在する場合。単に複数箇所から利用される、または Import Cycle を避けたい、というだけでは shared 化しない。必要なら独立した Domain Concept が別 Kernel に育つこともあり得るが、小さな Enum ごとに Kernel を乱立させない。

### 3.3 各 Kernel が自分用の外部 ID を定義する案

`DestinationPlaceId` を TravelPlan 内だけに持つ方法は、他 Kernel の型 Import を避けられる。しかし同じ ID の canonical representation / validation が二重になりやすい。異なる意味を持つ「参照用 ID」として独立性を意図する場合を除き、単なる依存隠しのためには採らない。

### 3.4 Public Contract の具体像

Public Contract は「他 Module が依存してよい、Owner が意味・互換性を保つ契約」。

```text
kernel/Place/
├─ domain/
│  ├─ ids/PlaceId.ts
│  ├─ entities/Place.ts
│  └─ enums/PlaceCategory.ts
├─ usecases/
├─ infrastructure/           # 他 Kernel が Concrete 実装へ直結しない
└─ providers/
```

定義を `domain/` に置いたまま、外部利用可能と明示した Path から Import すればよい。公開入口 `contracts/` を設ける設計も候補だが、これを必須 Scaffold や巨大 Barrel にしない。Runtime の `as const` Object を公開する場合は実行時 Import になるので、型 Import と同じ「循環してもよい」とは言えない。

## 4. 循環依存：「双方向の関係」と「実行時循環」は異なる

`TravelPlan` は Place を目的地に参照し、Place の詳細 UI は「この Place を利用する Plan」を表示する。この双方向の**画面要件**から、`Place` Kernel が `TravelPlan` Kernel を Import しなければならないとは限らない。

```text
Place Detail UI
├─ PlaceFindQuery               → Place Kernel
└─ TravelPlanListByPlaceQuery   → TravelPlan Kernel
```

TravelPlan が PlaceId を持ち、TravelPlan 側の Query が ID を条件に検索すれば成立する。Domain の関連が双方向でも、実装依存を一方向に保てるケースがある。

一方、両 Kernel の Domain Type が本当に相手の ID 型を参照する場合は、Module 単位の相互依存が起こり得る。`import type` であれば生成 JavaScript の実行時 Import は消えるので、Runtime Cycle とは区別できる。しかし **Semantic Coupling は残る**。型レベルの相互参照を一律違反にはせず、なぜ必要か・Owner は妥当かを説明できることを求める。

他方、UseCase / Repository / Provider が相互に呼び出し続ける実行時依存は、初期化、Error Semantics、責務、テスト、再帰的呼出しの問題を招きやすい。これを「型だけの循環」と同じ許容にしない。複数 Operation の調整が必要なら主たる Application Meaning を持つ UseCase、Capability、UI Composition、必要な Server Contract などを検討する。

## 5. Capability の定義を依存数から切り離す理由

### 5.1 「複数 Repository を使う UseCase」が Capability とは限らない

TravelPlan を作るとき Place の実在確認が必要でも、Application Meaning は Plan 作成のままである。単純な `TravelPlanCreateUseCase` が二つの Repository を利用したという理由だけで Capability へ移すと、Plan の基本操作が所属を変える。

逆に Server が `GET /api/travel-plans/:id/related-places` のような読み取り用 Resource を用意し、単一 Endpoint で関連情報を返すなら、Frontend からは一回の取得になる。Repository / HTTP Request 数は **Domain Responsibility を測る指標ではない**。

### 5.2 単一 Kernel の機能でも独立能力になり得る

TravelPlan の検索が高度な Criteria、保存済み条件、ランキング、検索結果の意味を持つ場合、それを独立した `TravelPlanSearch` Capability として所有するのは合理的である。`TravelPlanSearchCriteria` はまさしく Search Capability の**意味上のモデル**である。ID を持ち永続化可能になっても、検索の意味と不可分なら必ず新 Kernel に移す必要はない。

ただし、単純な Find / List や検索条件が少し増えただけで、すべて Search Capability に移すこともない。所属は検索という**能力の独立性**、契約・業務方針・変更理由・所有チームの分離などから判断する。

### 5.3 「単体 CRUD = Kernel、それ以外 = Capability」を見送る理由

対象の Confirm / Cancel / Duplicate 等は CRUD ではなくても Concept 自身のライフサイクル操作であり、Kernel に属しても自然である。逆に Search Capability 内の Saved Criteria も Create / Update / Delete を持ち得る。CRUD、Entity の ID の有無、Query/Command のいずれも Kernel / Capability の決定的な境界にならない。

### 5.4 複数 Kernel の利用を、切り出しのシグナルとして評価する

複数 Kernel に依存するという**構造的な事実**は、Capability を検討するよい入口になる。ただし重要なのは、Kernel をいくつ import したかではなく、その組み合わせに **独立した業務上の目的と Ownership** があるかどうか。

判断時には次を確認する。

- **横断固有の意味**：TravelPlan と Place を単に表示・参照するのではなく、「訪問先を旅程へ組み込む」等、組み合わせ自体を説明する業務目的・規則があるか。
- **Orchestration の所有元**：複数 Kernel の操作を組み立てる処理が、特定 Kernel の基本操作として自然か、それとも独立した目的に属するか。複数 Repository / HTTP Call を使用する事実だけでは判定しない。
- **固有の変更理由・契約**：横断的な Input / Output、Policy、エラー意味や一連の変更が、各 Kernel とは異なる理由で発展するか。
- **代替可能性**：個別 Query の Page-level Composition、既存 Kernel の公開 Concept / UseCase、単一 Server Endpoint の Result を使うだけで、Ownership を無理なく説明できないか。

例えば、Plan の作成時に Place の実在を確認するだけなら、Plan Create の Application Meaning を保つことができる。一方、Plan と Place の両方の規則を組み合わせた独立の「訪問先配置」機能が生まれたなら、その機能を Capability として切り出す選択が有力になる。

結論は **「複数 Kernel → Capability 必須」ではなく、「複数 Kernel にまたがる固有の業務能力 → Capability を積極的に検討」** である。この判断は、単一 Kernel を中心とする独立能力にも Capability を認める §5.2 と矛盾しない。

### 5.5 Conceptual Domain Dependency：概念の成立関係から Capability を判断する

Kernel / Capability の分類を判断する際には、コード上の Module Dependency に加えて、**Conceptual Domain Dependency（概念的なドメイン依存）**を評価する。

これは「ある Module が他の Module を何個 import しているか」ではなく、**その Module が所有する Concept の意味・成立条件を説明するために、どの Domain Concept が必要になるか**という観点である。

例えば、複数の独立した Domain Concept を組み合わせることではじめて成立する Concept は、Capability として独立させる有力な候補になる。一方、一つの Kernel から派生した Concept でも、元の Kernel 自体とは異なる業務目的・契約・ライフサイクルを所有するなら Capability として成立し得る。

ここでは次の二つを、Capability を検討するシグナルとする。

- **Composite Concept**: 複数の独立した Domain Concept の組み合わせによって、固有の意味を持つ Concept が成立している。
- **Purpose-derived Concept**: 一つの基本 Domain Concept から派生しているが、元の Concept とは異なる独立した業務目的・契約・ルール・変更理由を持つ。

**どちらも必要条件・十分条件ではない。** 複数の Concept に関係する基本的な所属関係は Kernel に自然に残ることもあり、単一 Kernel から派生した名前付き機能でも独立の Capability を作るほどの意味がない場合はある。

#### Code Dependency / Conceptual Dependency / Ownership は別の判断軸

| 観点 | 判断すること | その観点だけでは決められないこと |
| --- | --- | --- |
| Code Dependency | 実際にどの型・実行時値・Repository / UseCase を参照するか | Capability の意味上の成立条件 |
| Conceptual Dependency | Concept の定義に、どの基本 Concept・関係・目的が必要か | どの Module が最も自然な Owner か |
| Semantic Ownership | 基本 Concept の責務か、独立した業務目的の責務か | ファイル数・Entity の有無・HTTP Call 数 |

- 別 Kernel の ID を一つ import するだけでも意味上の関係は存在し得るが、それだけでは Capability を要しない。
- 複数 Repository を利用する UseCase でも、既存 Kernel の基本操作として自然ならその Kernel に属し得る。
- 単一 HTTP endpoint や一つの Repository Port で提供されていても、その能力が複数の Concept の組み合わせから成立する場合がある。
- **`domain/entities/` に Entity がなくても、UseCase、Repository Contract、Policy、Server-side Contract 等によって Conceptual Model が表現される場合がある。** 独立した Domain Object の宣言を Capability の成立条件にしない。
- Conceptual Model があるからといって、必ずしも `domain/` ディレクトリが必要ではない。独立した Domain Rule / Contract の Ownership が存在する場合にのみ置く。

#### TravelPlanner の仮想的な構成例

以下は**分類を比較するための架空の拡張例**であり、現在の Repository に存在する実装を列挙するものではない。すべての Directory / File を作る指示でもない。`TravelPlanVisit` は今回の Place / Visit Slice の基本関係を示す対照例として含める。

```text
app/contexts/TravelPlanner/
├─ kernel/
│  ├─ TravelPlan/
│  │  ├─ domain/
│  │  │  ├─ entities/
│  │  │  │  ├─ TravelPlan.ts
│  │  │  │  └─ TravelPlanVisit.ts
│  │  │  └─ ids/
│  │  │     └─ TravelPlanId.ts
│  │  └─ usecases/
│  │     └─ useTravelPlanVisitAddUseCase.ts
│  │
│  ├─ Place/
│  │  └─ domain/
│  │     ├─ entities/
│  │     │  └─ Place.ts
│  │     └─ ids/
│  │        └─ PlaceId.ts
│  │
│  └─ Flight/
│     └─ domain/
│        ├─ entities/
│        │  └─ Flight.ts
│        └─ ids/
│           └─ FlightId.ts
│
├─ capabilities/
│  ├─ TravelItinerary/
│  │  └─ usecases/
│  │     └─ useTravelItineraryBuildUseCase.ts
│  │
│  ├─ AirTicketBooking/
│  │  ├─ domain/
│  │  │  └─ entities/
│  │  │     └─ AirTicket.ts
│  │  └─ usecases/
│  │     └─ useAirTicketBookUseCase.ts
│  │
│  └─ PlaceFavorite/
│     ├─ domain/
│     │  └─ repositories/
│     │     └─ PlaceFavoriteRepository.ts
│     ├─ usecases/
│     │  ├─ usePlaceFavoriteAddUseCase.ts
│     │  └─ usePlaceFavoriteListUseCase.ts
│     └─ infrastructure/
│        └─ repositories/
│           └─ PlaceFavoriteHttpApi.ts
│
└─ shared/
```

この例の `Flight`、`TravelItinerary`、`AirTicketBooking`、`PlaceFavorite` は**架空の Domain**。省略した Provider、Schema、Mapper、Error 等は実際の責務が必要になった場合に追加する。HTTP Boundary が存在する場合は現行の Context Infrastructure / Zod 規約に従う。

上記を、実装 import と区別した**概念的な成立関係**として描くと次のようになる。

```text
TravelPlan ─────┬────→ TravelItinerary
Place ──────────┤
Flight ─────────┘

TravelPlan ─────┬────→ AirTicketBooking
Flight ─────────┘

Place ────────────────→ PlaceFavorite

TravelPlan ─────┬────→ TravelPlanVisit
Place ──────────┘       (TravelPlan Kernel が所有)
```

矢印は左側の Concept が右側の Concept の成立に関わることを表す。**Module Import Graph や Runtime の依存方向を示すものではない。**

**TravelItinerary — 複数 Concept により成立する独立した能力**

旅行プラン・訪問場所・必要に応じて航空便の情報を組み合わせ、旅程を構築する業務能力。訪問順序や移動条件などを扱い、TravelPlan や Place 自体の基本的な取得・更新とは異なる Purpose を持つ。`TravelItinerary` Entity がコード上になく、旅程構築 UseCase だけが存在する段階でも、その業務目的に固有の Conceptual Model と Ownership は成立し得る。

**AirTicketBooking — 複合能力が独自の Entity を所有する例**

TravelPlan と Flight の意味を利用して航空券の手配を行う能力。`AirTicket` は Flight そのものではなく、予約・発券・取消等の固有の意味や状態を持ち得る。当初は手配の目的と不可分であるため Capability が `AirTicket` Entity を所有してもよい。一方、航空券が手配以外の複数の独立した業務で利用される基本 Concept に成長したなら、Kernel への再分類を検討できる。

**PlaceFavorite — 単一 Kernel から派生する独立した能力**

Place に「気になる場所を保存・管理する」という業務目的を与える能力。旅行プランへの訪問先登録とは異なる利用目的を持つ。独立した Favorite Entity を宣言せず、`PlaceFavoriteRepository` と Add / List UseCase が Concept の契約を表す構成も成立する。

ただし、単に Place の基本属性を変更するだけ、または Repository の技術的な wrapper でしかないなら Capability を作る理由は弱い。保存・再利用する目的、独自の意味、変更理由があるかを検討する。

**TravelPlanVisit — 複数 Concept に関係しても Kernel に残る例**

TravelPlanVisit は TravelPlan と Place がなければ成立しない関係である。しかし現段階の意味が「TravelPlan がどの Place を訪問予定として含むか」という基本的な所有関係なら、TravelPlan Kernel が責務を持つ方が自然であり、二つの Concept を参照しただけでは Capability を要しない。

将来、日程への配置・訪問順序・滞在時間・移動制約等を調整する**独立した業務目的**が成立した場合に、TravelPlanVisitPlanning 等の Capability を検討する。複数 Concept との関係は、それ自体では Capability の十分条件とならない。


**実装予定の具体例:** 成立済み `TravelPlan` は `visits: readonly TravelPlanVisit[]` を、各 Visit は `travelPlanId / placeId` を所有。Create / Update Input は ID 発行前から使用できる `placeIdsToVisit` を持つ。Detail の Visit 個別保存があることは Visit が別 Aggregate であることを意味しない。現行 `(travelPlanId, placeId)` の重複禁止は複数回訪問を恒久的に否定しない。実装指示は [Place Vertical Slice Brief](../../plans/place-vertical-slice.md)。

#### Ownership を判断するための問い

1. **基本 Concept としての独立性**: 特定の業務能力に従属せず、Context の基本的な概念として成立するか。
2. **概念的な成立条件**: 複数の基本 Concept の組み合わせ自体が、新しい意味を生んでいるか。
3. **派生目的の独立性**: 一つの基本 Concept から派生していても、元の Concept と異なる目的・契約・ルール・変更理由があるか。
4. **自然な Owner**: 既存 Kernel の基本的な関係・操作として所有する方が自然か、それとも独立した業務能力の Ownership が成立するか。
5. **成長時の再評価**: 当初 Capability 固有だった Concept が、特定 Purpose に従属しない基本 Concept として成熟していないか。

結論として、**複数の Domain Concept によって成立する独立した業務上の意味は、Capability を判断する強いシグナルの一つ**である。分類の基準は依存数ではなく、引き続き **基本 Concept と、特定 Purpose によって成立する Concept / Capability の Semantic Ownership** とする。

## 6. Query / Command の分割を検討した結果

CQRS の考え方を導入すると、Place 詳細に関連 Plan を表示するために Place Domain Model へ `TravelPlan[]` を内包させる必要はないと分かる。Query は必要に応じて別 Output を返せる。

```ts
// Canonical representation
interface TravelPlan {
  readonly id: TravelPlanId
  readonly destinationPlaceId: PlaceId
  readonly title: TravelPlanTitle
}

// Query-specific projection: Domain Entity を重複定義するものではない
interface TravelPlanByPlaceSearchResult {
  readonly id: TravelPlanId
  readonly title: string
  readonly startDate: string
}
```

ただし、Domain Model をそのまま返して意味が一致するなら Query-only Model を毎回作らない。Query-specific Output と HTTP DTO、Presentation ViewModel は異なる Owner を持つ。

`usecases/queries/` と `usecases/commands/` は、UseCase 数が増えて整理の価値が現れた場合に導入できる。`domain/` は双方が利用する Canonical Concept の所在として維持する。Query 固有 Output は必要なら `usecases/queries/` に置く。`domain/` を一律 `models/` に改称する必要はない。検索条件等の固有 Domain Meaning は Capability の `domain/` へ置ける。

**Command / Query という操作分類と Kernel / Capability という Meaning / Ownership 分類は別軸**である。Query-only Kernel / Capability、Command-only Kernel / Capability を認める。フル CQRS の別 DB、Event Sourcing、Read/Write Model 全面複製を前提にしない。

### 6.1 UI Composition と複合 Query の線引き

以下の3ケースは同じではない。

| 要件 | まず検討する Owner |
| --- | --- |
| Plan 詳細で Plan と関連 Place を並べる | 既存 Query を Page / PageModel で Composition |
| Plan の Overview を一つの API から取得する | Plan を主とする Query-specific Output / QueryUseCase |
| Plan の日程や条件から訪問候補を選定する独自の業務ルール | TravelPlanRecommendation などの Capability |

一つの API が複合 Read Model を返しても、必ずしもその名称で新 Kernel / Capability を作らない。逆に独立した Relationship、例えば訪問予定・順序・日付・管理操作を所有する Concept が現れた場合は `TravelPlanVisit` 等の独立 Module も検討する。

## 7. Transport、Repository、Schema とミニマル構成

### 7.1 Repository の意味は「戻り値の型」では決まらない

Repository の所有先は、特定の Domain Object を戻すかどうかではなく、**提供する取得・保存能力の意味**で決める。

- `TravelPlanRepository` が Plan 自身の保存・基本取得を契約とするなら TravelPlan Kernel も自然。
- `TravelPlanSearchRepository` が検索という能力固有の Contract を持つなら、戻り値が `TravelPlan[]` であっても Search Capability が自然。
- Repository が Capability 内にあっても、そこにコード上の独自 Entity 型が必須というわけではない。
- Server API の Resource Path は Application の Resource / Collection 形状を示すが、Frontend 内の Domain Ownership を一意に決めない。
- Query が複数 Source の情報を必要とするからといって、Frontend に複数 Repository 呼出しを強制しない。Server が専用 Endpoint を持つ方が自然な場合もある。

### 7.2 必要になった責務だけを追加できるミニマル構成

この Architecture は**ミニマルな開始から大規模な機能・チーム構成まで**を対象とする。Repository は「省略可能な唯一の例」ではない。UseCase と Execution があれば、その時点で Domain Entity / Value Object、Repository、独立した Schema、Mapper、Infrastructure Adapter のすべてを備える必要はない。それぞれの **必要性と Ownership を別々に判断する**。

```text
Minimal（外部 I/O が不要な例）:
QueryUseCase（単純な値や Application Output を返す）
    → QueryExecution（data / error / status）
    → Declarative UI

Domain を追加する例:
UseCase → Domain Concept / Rule
    → Execution → UI

Repository を追加する例（domain/ はまだない）:
UseCase → Repository（Application Output を取得する契約）
    → Execution → UI

Domain / Repository の両方が必要な例:
UseCase → Repository / Domain Concept
    → Execution → UI
```

これらは Domain と Repository の採否を示す例で、必ずしもファイル数や依存数に応じた進化順を意味しない。Repository の返却値が Domain Entity とは限らず、Query 固有の Output 等でもよい。その Repository の Contract を `domain/` に置く必然性がない場合は、実際の Application Meaning に応じて Owner を決める。実装や取得経路を単なる分類都合で `domain/` へ移さない。

**Schema も無条件に先行作成するものではない。** Domain Rule や入力検証のための独立した Schema は必要になったときに導入すればよい。外部通信自体がなければ Transport DTO / Zod Schema / Mapper を用意する理由もない。**HTTP Request / Response Boundary を実装するなら、現行の Transport Specification に従い、Zod による検証と Context Infrastructure による Schema / Mapper の Ownership を守る。** ここは新しい選択肢として緩和しない。一方で、未来の I/O の構造・検証コード・ディレクトリを先回りで確定させるために、UseCase / Execution / UI の実装を止める必要はない。

```text
HTTP I/O が必要な最小例（現行 Transport 規則に沿う）:
UseCase
    → Context Infrastructure の小さな I/O Operation
    → HttpApiClient / $api
    → 必要な Request / Response の検証・変換

Repository Contract が必要な場合:
UseCase
    → Repository
    → Infrastructure
    → HttpApiClient / $api
    → 必要な Request / Response の検証・変換
```

Repository は必須ではなく、専用 Infrastructure 関数も全 UseCase に機械的に一つずつ要求するものではない。**最小構成の説明に限れば**、次のような UseCase 内の HTTP 通信と検証だけでも、命令的な Operation が結果を返し、Execution が UI State に適応するという核を説明できる。

```ts
// 最小の仕組みを示す概念例（現行 Transport 規約に沿った配置例ではない）
async execute(): Promise<Result> {
  const response = await $fetch<unknown>('/api/example')
  return ResultSchema.parse(response)
}
```

この例は「UseCase で直接 HTTP を行う設計への変更提案」ではなく、**UseCase と Execution 以外の Abstraction は成立の前提ではないことを示す例**である。実際の Repository では HTTP Schema / Mapper を Context Infrastructure に置き、Zod による検証を行う現行規約を維持する。UseCase は lower-level Error を Application Meaning に解釈し、Vue / Nuxt Reactive API を持ち込まない。したがって、例としての直接 HTTP と、正式な実装規則を変更して直接 HTTP を許可するかという判断を混同しない。

### 7.3 Nuxt / Vue の UI 境界は維持する

`QueryUseCase → createQueryExecution → Nuxt AsyncData → Reactive State` と、`CommandUseCase → createCommandExecution → Custom CommandExecution → Reactive State` は変えない。

Kernel / Capability 間で UseCase を移動しても、UseCase が Imperative Application Operation であり、Execution が UI 向け State Adapter である境界は維持する。複数 Query の Data/Status/Error を UI で組み立てるときも既存 Execution State の別 Ref への Mirror を前提にしない。

## 8. Capability-first と Kernel-first の再評価

当初は「Kernel を先に発見し、複数 Kernel から Capability が生まれる」という流れを主に想定していた。しかし、実際には **業務上やりたいことの方が先に明瞭**で、実装を通じて独立した基本 Concept が見えてくることがある。

```text
Capability-first:
TravelPlanOperations
  domain / usecases
      ↓ 別能力や共通ルールが明確になる
kernel/TravelPlan
  domain (共有される canonical meaning)
capabilities/
  TravelPlanAuthoring
  TravelPlanSearch

Kernel-first:
kernel/TravelPlan
  domain / usecases
      ↓ 機能が固有の責務へ分化する
kernel/TravelPlan
  domain / basic operations (必要なら)
capabilities/TravelPlanSearch
  own domain / usecases / infrastructure
```

Kernel は「必ず最初に存在する土台」でなくてもよい。Capability の具体的業務を通じて **特定 Capability に従属しない Domain Concept を蒸留した結果**として現れてよい。逆に基本 Concept が既知なら、初めから Kernel に置く方が素直な場合もある。

注意すべきは、**共有されたから Kernel** ではなく、**意味・ルールが個々の能力から独立し、Kernel が Ownership を担う方が自然だから Kernel** ということ。単に利用箇所や Team が増えたための移動は自動化しない。

## 9. 命名と進化の例：Operations / Authoring / Lifecycle / Search

名称はファイルサイズや HTTP method より、所有する Meaning を表す。推奨候補のニュアンスは次のとおり。

| Name | 意味上の焦点 | 注意点 |
| --- | --- | --- |
| `XxxOperations` | 対象の広い基本操作を暫定的に束ねる | 成長したら必ず分割するという手順にはしない。永続的な万能置き場にも注意 |
| `XxxAuthoring` | 内容の作成・編集・構築 | 汎用検索・状態遷移まで含めない |
| `XxxLifecycle` | 確定・取消・公開・終了等の状態遷移 | 全 CRUD を意味する名前ではない |
| `XxxSearch` | 検索条件・探索・検索結果の意味 | 単なる Find 一つを必ず別能力にしない |
| `XxxRecommendation` | 評価・推薦・候補選択 | Read のみでも、業務方針の固有性で成立 |
| `XxxManagement` | 対象の総合管理 | 広範で肥大化しやすい。具体的意味が明らかなら別名を優先 |

`Control` は権限制御・状態制御とも読めるため、一般的な Create / Update / Find の束には第一候補としない。これらの語彙は強制的な一式の Scaffold ではなく、**Responsibility に対する Vocabulary / Naming Pattern** として評価する。

例えば最初は `TravelPlanOperations` に Create / Update / Find をまとめ、後に Authoring / Search / Lifecycle に分けてもよいし、最初から役割が明確なら直接その Capability を作ってもよい。

### 9.1 FindUseCase の自然な帰属は一通りではない

`TravelPlanFindUseCase` がどこにいるべきかは、「Find は Query」という分類だけで決まらない。

| 状況 | 配置候補 | 理由 |
| --- | --- | --- |
| Plan 自身の基本取得。複数の用途が自然に利用 | `kernel/TravelPlan/usecases/` | Concept 自体に凝集する基本 Operation |
| 編集対象のロードという目的に不可分 | `capabilities/TravelPlanAuthoring/usecases/` | Authoring の業務操作として一体 |
| 検索結果の特定 Projection / 詳細表示に固有 | `capabilities/TravelPlanSearch/usecases/` | Search 固有の Read Contract |

こうした分岐は、必ずしも任意選択ではない。**利用目的、返す契約、変更理由、独立した再利用要件**が違えば自然な Owner も違う。すべての Find を Kernel に強制したり、すべてを Search に移動させるのは避ける。

### 9.2 Repository の分割・移動にも決まった一方向はない

`TravelPlanHttpApi` が基本 Find と検索を兼務し、検索責務が独立したら、検索用 Adapter / Repository Contract だけ Capability に分割できる。基本取得まで一括移動する必要はない。

一方、複数 Capability が同じ意味の基本取得契約を必要とし、Kernel がその Contract を所有する方が自然になれば、Repository Contract / Implementation の Ownership を Kernel に整理することも可能。重要なのは当初配置がどこだったかより、**現時点の意味と依存理由**である。

## 10. 成長時に拡張する「枠」と、そこへ至る複数の経路

この設計の目標は、全アプリが以下の全ディレクトリを作ることではない。

```text
Context/
├─ kernel/<Concept>/
│  ├─ domain/
│  ├─ usecases/
│  ├─ infrastructure/
│  ├─ providers/
│  └─ presentation/
├─ capabilities/<Purpose>/
│  ├─ domain/
│  ├─ usecases/
│  ├─ infrastructure/
│  ├─ providers/
│  └─ presentation/
└─ shared/
```

必要になる責務の**配置先を先に定義**しつつ、何をいつ作るかは具体的 Application の要件・理解度・Team 境界・変更圧力によって決める。

まず、**Kernel だけで始める最小構成（A）**を示す。次に **単一 Kernel から Capability を切り出す例（B）**、**Capability-first から基本 Concept を抽出するシンプルな例（C）**を示す。その後、**Capability 内の Domain Concept が新しい Kernel に育つ例（D）**、**Kernel のまま成長する例（E）**、**複数 Kernel の組み合わせから Capability が成立する例（F）**、**初期から Owner が明確な例（G）**、**UI 起点の例（H）**、**Module 内部の整理（I）**を扱う。最後に **横並び Module という代替構造（J）**を示す。これは規模に応じた一本道の進化段階ではなく、発見順序や意味的 Ownership に応じた選択肢である。

複数 Kernel を利用することは Capability の有力な判断材料だが、必要条件でも十分条件でもない。Kernel 間・Capability 間の依存許可は本書では**検討中の案**であり、複数 Kernel を利用する場合も業務目的の独立性を評価する。

### パターン A：小さな Kernel だけで始める

```text
Context/
└─ kernel/
   └─ TravelPlan/
      ├─ domain/
      └─ usecases/
```

最初に独立した基本 Concept が一つだけあるなら、その Kernel が必要な Domain Concept と UseCase を所有すればよい。`capabilities/` はまだ作らない。Query と Command を併せ持っても、そのことだけでは Capability を必要としない。

**Trigger**: 基本 Concept とそれに属する小さな操作だけで、現在の要件を自然に説明できる。

**Alternative**: 別の独立 Concept が明確になれば Kernel を追加する。特定の業務目的が独立した責務になれば Capability を検討する。Kernel 自体の機能が増える場合はパターン E に進める。

### パターン B：単一 Kernel の独立した能力を Capability に切り出す

```text
Start:
kernel/TravelPlan/
  domain/
  usecases/       # Create / Update / Find

Growth:
kernel/TravelPlan/
  domain/
  usecases/       # 基本取得は残す場合

capabilities/TravelPlanSearch/
  domain/         # 少し複雑な Criteria 等
  usecases/       # Search Query
  infrastructure/
```

**Trigger**: 独立した検索条件、専用の契約、固有の変更理由が発見された。

**Alternative**: 検索が Plan に強く凝集し続けるなら Kernel 内で拡張する。

### パターン C：まず業務能力だけが明確（Capability-first）

```text
Start:
capabilities/TravelPlanOperations/
  domain/
  usecases/

Growth:
kernel/TravelPlan/
  domain/          # 独立した基本 Concept を抽出

capabilities/TravelPlanOperations/
  usecases/        # 作成・編集・検索を当面まとめたまま
```

初めから個別 Capability を細分化する必要はない。共通の Domain Meaning が明確になっても、業務目的としてのまとまりが続くなら `TravelPlanOperations` を維持できる。

**Trigger**: Capability の実装から、特定の業務目的に従属しない基本 Domain Concept が発見された。

**Alternative**: 独立 Concept がまだ必要なければ Capability の中で完結させる。

### パターン D：Capability 内の Domain Concept が独立した Kernel に育つ

ここでは Capability 内の Domain Concept が独立した Kernel に育つ例として、パターン B の検索条件（Criteria）を扱う。パターン B では、少し複雑な Criteria とその検索操作を `TravelPlanSearch` Capability に置いた。さらに条件の保存・一覧・編集・削除が必要になり、**Criteria 自体に検索実行とは独立したライフサイクル・意味・所有責務**が成立すると、別 Kernel への抽出を検討できる。

```text
Start:                     # パターン B の Growth
kernel/TravelPlan/
capabilities/TravelPlanSearch/
  domain/
    TravelPlanSearchCriteria.ts
  usecases/                 # Search Query

Growth candidate:
kernel/TravelPlan/
kernel/SearchCriteria/
  domain/
    entities/SearchCriteria.ts
    ids/SearchCriteriaId.ts
    repositories/SearchCriteriaRepository.ts
  usecases/                 # Criteria の Create / Find / Update / Delete
capabilities/TravelPlanSearch/
  usecases/                 # SearchCriteria の公開 Concept を使って検索
```

`TravelPlanSearchCriteria` が検索機能の内部表現に留まる間は Capability の Domain に置ける。独立した `SearchCriteria` Concept が見つかった場合にだけ、新 Kernel に値・Identity・Repository Contract・CRUD UseCase 等の適切な Ownership を移す。検索実行に固有の Query Result や操作は、引き続き `TravelPlanSearch` Capability が所有できる。ファイル名・Directory は例であり必須 Scaffold ではない。

**Trigger**: Criteria の CRUD が必要になったことをきっかけに、検索実行とは独立して Criteria を管理・参照・再利用する意味やライフサイクルが明確になった。保存 ID の存在や CRUD の導入**だけ**では Kernel に昇格させない。

**Alternative**: Criteria の Create / Update / Delete が `TravelPlanSearch` の検索条件設定・保存という一つの業務目的に閉じているなら、Domain と UseCase を Capability 内に残す。別 Kernel を作らず、必要に応じて Capability 内の Directory を整理すればよい。

### パターン E：Kernel のまま業務機能が発展する

```text
Start:
kernel/TravelPlan/
  domain/
    entities/TravelPlan.ts
  usecases/
    useTravelPlanFindUseCase.ts

Growth:
kernel/TravelPlan/
  domain/
    entities/TravelPlan.ts
    value-objects/TravelPlanTitle.ts
    TravelPlanContent.ts
    TravelPlanPeriod.ts       # 必要になった Domain Rule の例
    repositories/TravelPlanRepository.ts
  usecases/
    useTravelPlanFindUseCase.ts
    useTravelPlanListUseCase.ts
    useTravelPlanCreateUseCase.ts
    useTravelPlanUpdateUseCase.ts
    inputs/                   # 専用 Input が必要なら
    errors/
  infrastructure/
  providers/
  presentation/

# 独立した Capability が不要なら capabilities/ 自体を設けない
# Capability がまだなくても Kernel があれば、後から独立した能力を切り出しやすい
```

初期には取得だけだった Kernel に、作成・更新・一覧、Domain の制約や値の表現、I/O、Presentation が加わっても、それぞれの責務が **TravelPlan という基本 Concept の意味に凝集している**なら、Kernel 内で完結した発展でよい。これは単なるファイル数の増加ではなく、**Kernel が所有する業務機能の充実**である。

複数 Kernel がそれぞれ独立して成長する場合も、組み合わせを目的とする独立した業務能力がなければ、Capability の導入は自動的には必要にならない。Kernel に Query と Command の両方が存在してよく、CRUD の外側にある Domain Rule や Lifecycle Operation が追加されても、それだけで Capability への移動を強制しない。上のファイル名や Directory は進化の一例であり、必須 Scaffold ではない。

**Trigger**: 新たな UseCase や Domain Rule、Repository 契約が必要になったが、独立した業務目的・意味的 Owner・変更理由がまだ見つからず、既存 Kernel に自然に帰属する。

**Alternative**: 特定の業務目的が独立した責務として成立するなら Capability への切り出しを再検討する。基本 Concept そのものが別の意味的 Owner を持つなら、別 Kernel の発見も検討する。単に UseCase 数が増えた場合は、パターン I の内部整理だけでよいこともある。

### パターン F：複数 Kernel の組み合わせから、固有の Capability が成立する

```text
Start:
kernel/TravelPlan/
  domain/
  usecases/
kernel/Place/
  domain/
  usecases/

# それぞれの Concept / 基本操作は各 Kernel が所有する

Growth:
kernel/TravelPlan/
kernel/Place/
capabilities/TravelPlanVisitPlanning/
  domain/          # 訪問先配置に固有のルールがあれば
  usecases/        # Plan / Place の意味を組み合わせる Operation
  infrastructure/  # この Capability 固有の接続が必要なら
```

最初は二つの Kernel が個別に存在し、Page の Query Composition や ID 参照だけで足りる。やがて訪問先の選択・配置・日程への組み込みなど、**Plan と Place の組み合わせを目的とする独立した業務能力**が見つかった場合、その能力に固有の責務を Capability に所有させる。

**Trigger**: 複数 Kernel を利用する操作について、既存 Kernel の基本操作や単純な表示 Composition だけでは説明しにくい、固有の業務目的・契約・規則・変更理由が成立した。

**Alternative**: Plan の基本操作に付随して Place を参照するだけなら Plan Kernel に残せる。複数 Query の結果を並べるだけなら Presentation の Composition に留められる。複数 Kernel の利用があっても、独立した Capability を新設しない判断は正当である。

### パターン G：仕様と Owner が初めから確定

```text
Start:
kernel/
  TravelPlan/
  Place/
capabilities/
  TravelPlanOperations/       # 作成・編集・検索をまとめる
  PlaceOperations/            # Place の基本的な操作
  TravelPlanVisitPlanning/    # Plan と Place の組み合わせに固有の能力
  TravelPlanRecommendation/
```

この例では Authoring と Search を最初から別 Capability にせず、`TravelPlanOperations` としてまとめる。一方、Place の基本操作を `PlaceOperations`、Plan と Place の組み合わせに固有の訪問先配置を `TravelPlanVisitPlanning` として表現する。いずれも初期からその意味的 Ownership が説明できる場合の例であり、Module 数を揃えることが目的ではない。

**Trigger**: 初期から独立した Model / Contract / 業務目的が説明でき、Team や変更理由の分離も実益を持つ。

**Alternative**: 抽象を必要以上に先回りで用意しない。

### パターン H：複合的な画面から新能力が発見される

最初は「TravelPlan の詳細画面に、そのプランと関連する Place を一緒に表示したい」という要件だけがある。これは独立した業務能力ではなく、**既存の Query を UI で組み合わせるだけ**で成立する。

```text
Start:                                    # 詳細画面で情報を並べる
UI / TravelPlanDetailPage
  ├─ TravelPlanFindQuery                # Plan の基本情報を読む
  └─ PlaceRelatedListQuery              # Plan に関連する Place を読む
       → UI が表示を組み合わせる

Growth:                                   # Place を旅程に配置・並べ替えしたい
kernel/TravelPlan/                        # Plan の基本 Concept
kernel/Place/                             # Place の基本 Concept
capabilities/TravelPlanVisitPlanning/
  domain/                                 # 訪問順序・日程への配置規則が必要なら
  usecases/
    useTravelPlanVisitArrangeUseCase.ts   # Plan と Place を使う独立した操作の例
```

新たに「訪問先を旅行の日程に組み込む」「訪問順を変更する」といった業務が加わると、画面固有の表示構成から、**複数 Kernel の意味を利用する Visit Planning という目的**が発見され得る。このとき Capability を切り出す判断はパターン F と同じだが、**発見の出発点が UI の要件だった**点が異なる。

**Trigger**: 複数 Query の結果を一緒に表示するだけではなく、独立した業務上の操作・規則・契約が必要になった。

**Alternative**: 関連情報を一緒に表示したいだけなら Query Composition のままでよい。一つの Read Projection が必要なだけなら `TravelPlanOverviewQuery` のような複合 Query も候補になる。また、Visit 自体に独立した Identity やライフサイクルが成立した場合は、新しい Kernel の発見を別途検討する。

### パターン I：責務は変えず、内部の密度だけ増える

Kernel / Capability の **業務的な Owner は変えずに**、増えたファイルを内部で分類する例。

```text
Before:
kernel/TravelPlan/
  usecases/
    useTravelPlanFindUseCase.ts
    useTravelPlanListUseCase.ts
    useTravelPlanCreateUseCase.ts
    useTravelPlanUpdateUseCase.ts
    inputs/TravelPlanInput.ts
    errors/

After:
kernel/TravelPlan/
  usecases/
    queries/                           # 分類が有益になった場合のみ
      useTravelPlanFindUseCase.ts
      useTravelPlanListUseCase.ts
    commands/
      useTravelPlanCreateUseCase.ts
      useTravelPlanUpdateUseCase.ts
    inputs/                            # Query / Command 共通の Input は外に残せる
      TravelPlanInput.ts
    errors/

# Kernel の Owner、個々の UseCase の意味、CQ 契約は変わらない
```

同様に、Transport Schema / Mapper が増えたときは、それらを所有する `infrastructure/` の内部だけ整理してもよい。**Query / Command の契約は File Tree を分割する前から成立しており、分類は必須ではない**。専用 Input / Output が多ければ `queries/inputs/` や `commands/outputs/` のような局所化も考えられる。

**Trigger**: 業務上の Ownership は変わっていないが、同一 Module のファイルが増え、IDE での探索・変更範囲の把握に具体的な負担が生じた。

**Alternative**: 直下のままで十分なら何も分けない。単なる分類では解決しない独立した業務目的・変更理由が現れたなら、新しい Capability の切り出しも検討する。

このパターンは **既存の責務の内部整理**であり、パターン E のように Kernel 自身が新たな業務機能を獲得する成長とは異なる。

### パターン J：Kernel / Capability に分類しない横並び Module

```text
Context/
├─ TravelPlanner/
│  ├─ TravelPlan/
│  ├─ Place/
│  └─ TravelPlanVisitPlanning/
└─ Auth/                         # 別の Context の例
```

図の `TravelPlanner/` は Context 自体の名前であり、`Context/` は複数 Context を収める側の模式的な表記である。**TravelPlanner Context の直下に Domain Module を横並びに配置し**、`kernel/`・`capabilities/`・`modules/` のいずれも分類ディレクトリとして設けない代替案。各 Module は必要に応じて `domain/`、`usecases/`、`infrastructure/`、`presentation/` 等を所有でき、Semantic Ownership や Public Contract、依存制約も設計できる。

**Trigger**: Kernel / Capability の分類コストが、その違いを File Tree に表す利益を上回ると判断した。

**Alternative**: 基本 Concept と独立した業務能力の違いを構造・依存規則として明示したいなら、Kernel / Capability の二分類を維持する。

これはパターン A〜I の延長で必ず到達する構造ではなく、**分類方式そのものの代替**である。メリット・デメリットは後述の **§12「二分類を残す利益、横並び Module との比較」**で扱う。

以上の A〜I は Kernel / Capability を採用する場合の進化例、J は異なる Module 分類の選択肢である。あらゆる経路が単一の完成ツリーへ必ず収束するわけではなく、**Kernel のまま発展することも、横並び Module を選ぶことも正当な設計判断**である。重要なのは、分割する Trigger と、分割しない Alternative を説明できることである。

## 11. 他の Frontend Architecture を参照して得た示唆

Feature-first / Domain-first の一般的な構造も、業務・機能単位の凝集を優先し、技術レイヤーだけを最上位に並べない傾向がある。

Feature-Sliced Design（FSD）は Entity / Feature / Widget / Page 等の分類と依存規則を結び付ける。Entity 同士の関係の例外的な公開 Cross-import が議論されるほど、現実の Domain 参照は単純な一方向分離だけでは扱いにくい。

Nx の Library Design では、Business Scope（何について）と Library Type（feature / data-access / ui 等、どんな役割）を独立して指定し、Project / Library の依存境界を検査できる。ただし本 Architecture も `Context → Kernel/Capability → domain/usecases/infrastructure/presentation` という**所属と Responsibility の別軸**を既に持っている。Nx との主な違いは、独立した Library / Project 境界の粒度と tooling である。

別デザイン・別画面から同じデータが欲しい場合、同じ意味の UseCase / Data-access を共有すればよい。Feature/UI ごとの複製は要求されない。一方、本当に別 Context の異なる意味で同じ API を呼ぶなら、Context ごとの Query Output / Domain Representation を持つ選択肢もある。

複合 Query がどの Scope / Library に属するかという Ownership 問題は Nx でも消えない。どの方法にも「意味・独立性・変更理由」という抽象的な判断が残る。分類の有用性は、判定が完全に機械化できることではなく、**成長時に取れる構造・依存制約・移動判断の語彙が共有されること**にある。

参考（比較対象の概念説明であり、この Repository の採用仕様ではない）：

- [Feature-Sliced Design — Overview](https://feature-sliced.design/docs/get-started/overview)
- [Nx — Monorepo folder structure](https://nx.dev/docs/kb/folder-structure)
- [Nx — Project size](https://nx.dev/docs/kb/project-size)

## 12. 二分類を残す利益、横並び Module との比較

```text
Two types:
Context/
└─ TravelPlanner/
   ├─ kernel/TravelPlan/
   ├─ kernel/Place/
   └─ capabilities/TravelPlanVisitPlanning/

Single category:
Context/
└─ TravelPlanner/
   ├─ TravelPlan/
   ├─ Place/
   └─ TravelPlanVisitPlanning/
```

横並び Module でも、Public API、依存 Graph、意味的な Owner、チーム単位、テスト分離によって十分に大きなシステムを実現できる。Kernel / Capability が性能や大規模化を保証するわけではない。

二分類を残す実益は **Context 内の基本 Concept と、業務能力群を File Tree で即座に見渡せること**、**Kernel → Capability の依存を原則禁止して基本概念を追加機能から保護できること**、**チームが Capability を所有し Kernel の公開 Meaning を共有する進化先を示せること**である。

コストは、分類境界に判断の余地が残り、成長に伴い再配置が発生し得ること。対策は三分類目を安易に増やすことではなく、分類の理由を説明できること、移動の Trigger を記録すること、機械的に守れる依存制約を守ること。

`shared/` はこの二分類と同種の Domain Module ではなく、小さな Context 共有契約の所有形態とする。Workflows、Projections、Features、Integrations、Policies 等の第三・第四のトップレベル分類は、現状では Kernel / Capability 内の Operation や Responsibility で表現できる。固有の Dependency Rule と Ownership が繰り返し必要になった場合のみ増設を検討する。

## 13. 依存とチーム規模の運用上の含意

複数 Team が、それぞれ `TravelPlanAuthoring` / `TravelPlanSearch` / `TravelPlanRecommendation` を所有し、`TravelPlan` / `Place` Kernel を共通 Meaning として利用する構成は有力。各 Team が同じ canonical Model を独自に複製しなくて済む。

ただし共有 Kernel の変更は複数 Team に影響するため、公開 Contract の安定性、変更時の連携、依存検査、必要になったときの CODEOWNERS 等は別途必要になる。Capability 同士が公開 UseCase や取得結果を利用することも認める方向だが、互いの内部実装や UI State を直接使い回すことは区別する。

Runtime の循環や不適切な参照が続くなら、その関係の主語（どちらが主たる Application Meaning を所有するか）、上位での Composition、より適切な Module 再編を検討する。すべての依存違反を新 Shared Module で迂回することは避ける。

## 14. 議論の変遷（判断理由の連鎖）

この節は発言者の区別ではなく、設計仮説がどう変化したかを記録する。

1. **当初の構造**: Context を最上位境界、Kernel を独立した Core Domain、Capability を複数 Kernel が必要な場合のみ導入するとした。`Capability → Kernel` を中心とする強い依存規則を設けた。
2. **第2 Kernel の検討**: Place の独立管理、Plan の Destination としての Place 参照、Place 同士の関連という具体例が、Kernel の厳格な独立性と緊張した。
3. **ID だけの例外**: `PlaceId` の Import のみ認める考えを試したが、Place の名前・住所など Domain Contract 全体への自然な依存を説明できなかった。
4. **Shared への移動**: ID を Context shared に移す方法を考えたが、Concept の Owner が不明瞭になるため、依存を隠すための移動は避ける方向になった。
5. **循環を全面禁止できるか**: 双方向の業務関連と実行時 Import Cycle が同義ではないと分かった。Query で逆引きすれば相互 Module Import が不要な場合もあり、型 Import の循環と実行時呼出しの循環を区別した。
6. **Capability の判定に Repository 数を使えるか**: 一つの UseCase が複数 Repository を利用するだけでは固有能力にならない。Server の単一 Endpoint が複合情報を返す場合もあるため、I/O 数に基づく分類を退けた。
7. **高度な検索・保存検索条件**: SearchCriteria は独立した意味を持ち、Capability 側の Domain Model として成立し得る。CRUD や Entity ID の有無で Kernel へ強制移動する規則は不安定だと分かった。
8. **CQRS / Read Model**: 読み取り表示に必要な複合結果は Query-specific Output で扱え、Domain Model の相互内包を必要としない。全面 Read/Write 分離や DB 分割は導入しない。
9. **Directory CQ 分割**: `usecases/queries` / `commands` は可能だが、共有 `domain/` を維持するなら既存構造との差は小さい。CQ は Kernel / Capability と別軸であると整理した。
10. **必須 Layer を増やさない背景**: ミニマルな機能でも UseCase / Execution / UI の責務は維持し、Domain、Repository、Schema、Mapper 等は必要性に応じて個別に追加する。UseCase が直接 HTTP を呼ぶ極小の説明例は、正式な Transport 規約の緩和を求める設計案とは区別する。実際の HTTP Boundary では現行の Infrastructure / Zod の責務を維持する。
11. **他方式との比較**: Feature-first、FSD、Nx 等を比較した結果、いずれにも意味的 Ownership を判断する場面は残り、分類規則がすべてを機械的に決めないと分かった。また現 Architecture も Domain Scope と Responsibility を分離済みだった。
12. **Team と機能責務**: 一つの能力を一つの Team が所有する場合、Capability と Kernel の共有 Concept という分担が有用であると分かった。Capability 同士の依存を禁止する必然性も薄くなった。
13. **Kernel-first への疑問**: 機能の方が先に発見され、そこから標準 Domain Meaning が Kernel に抽出される流れもあると分かった。Kernel-first / Capability-first の双方向進化を認める方向になった。
14. **Operations からの命名・分割**: 一度広くまとめてから Authoring / Search / Lifecycle に分ける方法を、固定のステップではなく命名と責務の進化パターンとして捉えた。
15. **二分類と三分類目の検討**: Workflows / Projections / Integrations 等を独立の最上位区分にする利益は現時点で小さい。Kernel / Capability + 共有責務の階層を維持する方が分かりやすいという有力な判断に至った。
16. **到達した設計目標**: 固定の大規模 Scaffold を全アプリに強制するのではなく、拡張先の意味ある「枠」と、そこへ至る複数の Evolution Pattern を提示する方が実践的だという整理になった。

## 15. 未決事項・レビューしてほしいこと

**A. 正式な定義**: Kernel の「特定 Capability に依存せず成立する基本 Concept」、Capability の「特定業務目的と固有 Concept」という区別は、実例で安定して判断できるか。Kernel は不可分な Entity 一つではなく「意味的に凝集した最小限の責務単位」とすべきか。

**B. 依存表の厳密さ**: Kernel → Kernel、Capability → Capability の許可範囲、Kernel → Capability の禁止継続、Public Contract の定義、型のみの相互参照と実行時循環の検査方法。Type-only の相互依存を許容しても、運用上どこで警告を出すべきか。

**C. Find / Search の Owner**: 基本 Find を Kernel に残す、Authoring に含める、Search に含める各パターンの Trigger と、重複した取得契約をいつ分離するか。

**D. Kernel / Capability の蒸留・分割**: Kernel-first と Capability-first が、同一 Context の言語・契約の整合性を損なわずに発展できるか。共有の度合いではなく Meaning の独立性を判定する具体的なレビュー項目。**複数 Kernel の利用を切り出しの有力なシグナルとして評価しつつ、必要条件・十分条件へ戻さない区別**が実例で有効か。§5.5 の Composite Concept / Purpose-derived Concept の判断軸が、複数 Kernel を参照しても Kernel に残る関係や、Entity のない Capability にも適用できるか。

**E. 必要な構造と Transport Boundary**: Domain / Repository / Schema / Mapper 等をすべての UseCase に機械的に要求しない一方、実際の HTTP Boundary が存在する場合の Zod 検証と Transport の Ownership は現行規約として維持する。Repository が `domain/` なしで成立する具体例、Context Infrastructure の小さな I/O Operation は具体的 Slice で確認する。UseCase 内で直接 HTTP と検証を行うコードは最小構成を説明する**概念例**であり、現行の Transport 規約を変更する議題にはしない。どの構成でも UI / Execution / UseCase の境界を維持する。

**F. Server/API と Query Projection**: 複合 Query を一つの Endpoint から返す場合でも Capability を不要とする境界、永続化の Relationship をどこへ置くか、SSR/QueryExecution の契約との整合。

**G. Naming / Patterns**: Operations / Authoring / Search / Lifecycle 等の命名語彙を推奨例としてどこまで文書化するか。「名前が広い」ときの分割判断を具体化できるか。

**H. 二分類の実益**: 横並びの Domain Module と比較して、Core Concept と Purpose-oriented Capability を即座に識別でき、依存を制御できるという便益が、分類コストを上回るか。第三分類を追加しないことは妥当か。

**I. 実証順序**: Place の Domain Relationship → Plan からの参照 → 関連 Plan / Place の Query → 業務意味を持つ複合能力、のように小さな Vertical Slice で検証し、合意した Rule のみ [Structure and Ownership](../01-structure-and-ownership.md)、[Contexts and Domain](../02-contexts-and-domain.md)、[Agent Architecture Rules](../../agent/architecture-rules.md) へ反映する。全体再編は前提としない。

## 16. 文書の扱いと判断の記録

本書は、採否を偽装しないための **検討・思考の変遷** の記録である。正式仕様と矛盾する候補は、採用されるまで候補のままとする。新しい Rule が確定したら正式仕様と Coding Agent 規約を同期し、本書には採用・不採用・保留と理由を残す。

判断が変わること自体は問題ではない。問題となるのは、責務を変更する理由が説明できず、同じコードが依存規則を通すためだけに Kernel と Capability を往復すること、または Domain Meaning の Owner が不明なまま shared や UI に逃がされることである。

基本姿勢は、**Semantic Ownership を明示し、ミニマルな開始を許容しつつ、必要なときに同じ Context / Kernel / Capability / CQ Execution の語彙で安全に成長できるようにする**ことである。
