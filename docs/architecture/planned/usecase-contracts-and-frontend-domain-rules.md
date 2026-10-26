# UseCase 契約の配置と Frontend Domain Rule の責務 — 設計検討記録

> **Status: Proposal / Under Review — 現行規約の変更ではない**
>
> この文書は、[Kernel / Capability の意味境界と進化パターン](kernel-capability-boundaries-and-evolution.md) の検討以降に明らかになった、各 Module **内部**の UseCase / Domain 構造、Application Input / Output、Frontend の Domain Rule、Validation と Authorization の責務を整理する。
>
> **まず有力な結論候補を示し、その後で検討の変遷と判断理由を記録する。** 本書は Application Architecture 全体の変更命令ではない。正式な Source of Truth は [Contexts and Domain](../02-contexts-and-domain.md)、[CQ UseCases and Execution](../03-cq-usecases-and-execution.md)、[Presentation and UI](../04-presentation-and-ui.md)、[Transport and API Boundary](../05-transport-and-api-boundary.md)、[Cross-Context Integration](../08-cross-context-integration.md)、[Agent Architecture Rules](../../agent/architecture-rules.md)、`AGENTS.md` である。
>
> 目標は、**ミニマルな開始から大規模な機能・チーム構成まで、同じ Semantic Ownership と CQ Execution の原則で責務を増やせること**。例示するディレクトリは「最大の雛形を全部作る」ためのものではない。

## 0. 結論を先に：現在の有力案

### 0.1 CQ を契約で分離し、Filesystem の CQ 分離は強制しない

Query / Command は **Application Operation の契約と Execution の意味**で分離済みである。

```text
QueryUseCase   → createQueryExecution   → Nuxt AsyncData
CommandUseCase → createCommandExecution → Custom CommandExecution
```

**この契約と Execution / Declarative UI の接続が最小の核**であり、UseCase の結果が Domain Entity である必要はない。Query の Output は単純な値や Application 固有の Result でよく、Command に戻り値がなくても Execution の lifecycle を利用できる。`domain/`、Repository、Schema、Mapper、専用 Input / Output ファイル、複数の Layer は **最初から一式そろえる必須 Scaffold ではない**。Repository のみで `domain/` がない、Domain Rule のみで Repository がない、といった構成も成立する。外部 I/O がなければ Transport Schema 自体が不要だが、HTTP Boundary がある場合の Zod 検証は現行 Transport Specification に従う。

`usecases/queries/` / `usecases/commands/` は、UseCase が増えて分類が有益になったときだけ導入できる。Filesystem 上に別ディレクトリがないからといって CQ 分離が不成立になるわけではない。反対に、ディレクトリだけを分けても CQ Execution の semantics が正しくなければ目的を達しない。

必要な責務が増えた場合の拡張例（初期状態の必須構造ではない）：

```text
Kernel or Capability/
├─ domain/
│  ├─ TravelPlanContent.ts
│  ├─ TravelPlanChanges.ts
│  ├─ entities/                # 必要なら
│  ├─ ids/                     # 必要なら
│  ├─ value-objects/           # 必要なら
│  ├─ enums/                   # 必要なら
│  └─ repositories/            # 必要なら
├─ usecases/
│  ├─ useTravelPlanFindUseCase.ts
│  ├─ useTravelPlanCreateUseCase.ts
│  ├─ useTravelPlanUpdateUseCase.ts
│  ├─ inputs/                 # 必要なら
│  ├─ outputs/                # 必要なら
│  └─ errors/
├─ providers/                 # 必要なら
├─ infrastructure/            # 必要なら
└─ presentation/              # 必要なら
```

これは単一 Kernel / Capability 内の説明用であり、各 Module が必ず TravelPlan 系 UseCase を所有するという主張ではない。**Query/Command という分類軸と、Domain/Application の責務および契約の Ownership を同一視しない。**

### 0.2 Input / Output / Error は Application UseCase の契約として扱う

Application の専用 Input / Output / Error は `usecases/` が所有する。Query / Command のどちらでも、意味の同じ契約を共有し得るため、`inputs/` / `outputs/` / `errors/` を原則 CQ 分割より上位に置く案が自然。

ただし、特定 Query / Command に固有の契約がまとまって増えたなら、`queries/inputs/`、`commands/outputs/` 等も許容する。「分類先が一通りでなければならない」より、**共有範囲・固有性・変更理由がディレクトリに表れるか**を優先する。

Domain Concept をそのまま UseCase Input / Output に利用できる場合は、専用 Input / Output 型を機械的に作らない。特定の Query の投影や、Command の Application 契約が必要なときだけ導入する。Input / Output は HTTP Request / Response DTO と区別する。

### 0.3 公開 UseCase は現在の `useXxxUseCase.ts` 一ファイル形を維持する

現行の `useTravelPlanCreateUseCase.ts` 等では、module-private な `XxxUseCase` class と、Provider / DI を組み立てる公開 `useXxxUseCase()` accessor が **同一ファイル**にある。この単位を基本形として維持する。`XxxUseCase.ts` と `useXxxUseCase.ts` の二ファイルを自動的に増やさない。

`XxxUseCase` の `execute()` は Vue / Nuxt Reactive API を呼ばず、Plain TypeScript の Application Operation とする。一方、同じファイルが `useXxxRepository` 等を import するため、**module 全体が Framework-independent になるとは限らない**。class 単位の非依存と module 単位の非依存を区別する。実行環境の切り離し・単独 import・厳密な依存制約が本当に必要になればファイル分割を検討する。「1 coherent architectural responsibility per file」との整合をこの条件でレビューする。

### 0.4 `domain/` の下に常設 `models/` は設けない方向

`domain/` は Entity / Value Object だけの収納場所ではなく、**Domain Concept の意味、規則、振る舞い、その意味で定義される抽象契約**の所有場所。`models/domain/` / `models/query-results/` の横並び配置は採らず、Query Result は Application Query Output として `usecases/` 側に置く。

`domain/models/` は技術的に可能でも、さらに `entities/` / `ids/` / `value-objects/` へ分ける場合、`domain/` と `models/` の分割によって追加される意味が薄い。**現行の `domain/` 直下 + 必要に応じた具体的 subdirectory** を優先する。

`entities/`、`ids/`、`value-objects/`、`enums/`、`repositories/` は候補であり必須ではない。`services/`、`policies/`、`contracts/`、`constants/` を最大構造の固定メニューとして先行定義しない。必要な Named Concept を発見した後で自然な配置を判断する。

### 0.5 Frontend の Domain は純粋な業務判断も所有し得る

Frontend Domain は Server Domain の鏡像・コピーである必要はない。しかし、Frontend でも意味が成立し、手元の入力値や取得済み Domain Data に基づいて判断する価値がある Rule は `domain/` に所有させ得る。

- Presentation は Domain Rule を入力支援・Form Validation・Preview・選択肢・初期値等へ適応してよい。
- UseCase も同じ Domain Rule を Application Operation の実行前条件等に利用してよい。
- Domain は Form の dirty / focus / loading / Vue Reactivity、HTTP DTO、UseCase Input / Output に依存しない。
- **Domain Rule の存在は、Presentation と UseCase の両方で毎回必ず検証するというルールではない。**
- Client 側の判定は、Server 側の最終的な整合性・権限確認を代替しない。

### 0.6 Role / Permission / Authorization は Server を最終判断元にする

権限判断には情報の鮮度、認証された Identity、対象 Resource の状態、組織や所有者の関係、競合が影響する。UI は Server が公開する `canUpdate` 等の **操作可能情報**を Query で受け取り、Form validity / dirty / Command pending 等と合成できる。ただし、その情報は取得時点の Snapshot であり、Command 受付時に Server が再判定する。

Client の「操作ボタンを出す／隠す」は Security Enforcement ではない。Role 名と個別 Resource に対する Permission を同一視しない。Client 側 Policy が便利でも正式認可の代わりにはしない。

### 0.7 仕様変更・全ディレクトリ移動は実施しない

以上は一貫した有力案であり、正式規約への反映や現在の `TravelPlanInput` 移動、UseCase 移動、Service / Policy の新設、権限 API の実装をこの検討で要求しない。具体的 Vertical Slice と Dev / Reviewer の独立レビューで採用範囲を決める。

---

## 1. どの疑問から始まったか：Model と責務の置き場

Kernel / Capability の意味境界を整理したあと、次は各 Module 内部で Domain Model と Query Result をどう配置するかが問題になった。

初期案：

```text
models/
├─ domain/
└─ query-results/
```

これは Model を種類ごとに横断的に一覧できる利点がある。Query Result も読み取りのための Model / Projection であり、Domain Entity をそのまま返す Query だけとは限らない。

しかし、**共通の親が `models/` でよいのか**が再検討された。Domain は Entity の型定義だけでなく Repository Contract や Domain-owned Operation も持つ。Query Result は Domain に依存し得るが、Domain が Query Result に依存すべきではない。両者は、同じ階層の Model 種別というより、異なる Responsibility と Dependency Direction を持つ。

結論の方向は、Domain を `domain/`、Query-specific Output を `usecases/outputs/` 等へ分けること。これなら Query の投影は Application Contract として所有し、Domain Concept が Query の都合で変更されにくい。

```text
Application Query Output
          │ may depend on
          ▼
    Domain Concept

Domain -X→ Application Query Output
```

また、Application Output は Query Result に限られない。Command の実行結果にも Application Output がある。したがって `query-results` という分類を Domain と並列の広い「Model 枠」に固定する必然性も弱い。

## 2. CQ ディレクトリを切るか、切らないか

途中では次の分類を検討した。

```text
usecases/
├─ queries/
│  ├─ XxxFindUseCase.ts
│  ├─ inputs/
│  └─ results/
└─ commands/
   ├─ XxxCreateUseCase.ts
   └─ inputs/
```

Query と Command を File Tree から一目で見分けられる利点はある。しかし、Input / Output は **いずれも UseCase Layer の契約**であり、形が同じでも意味が異なる場合もあれば、Query と Command で同じ意味の Application Contract を使う場合もある。

`queries/inputs/` と `commands/inputs/` の中で共有元をどちらにするかという不自然な Ownership 問題が生じるなら、分類軸の優先順位を間違えている可能性がある。

そこで、CQ の分類は Operation の Type Contract で表現することを優先し、Filesystem の分類は任意とする方向へ転換した。

```text
usecases/
├─ useXxxFindUseCase.ts
├─ useXxxCreateUseCase.ts
├─ inputs/
├─ outputs/
└─ errors/
```

必要になった場合には：

```text
usecases/
├─ queries/
│  ├─ useXxxFindUseCase.ts
│  ├─ inputs/       # Query 固有が多数なら
│  └─ outputs/
├─ commands/
│  ├─ useXxxCreateUseCase.ts
│  ├─ inputs/       # Command 固有が多数なら
│  └─ outputs/
├─ inputs/          # CQ 横断の所有元が必要なら
├─ outputs/
└─ errors/
```

と展開できる。ただしこれは **全ディレクトリを必ず作る完成形**ではない。Operation 単位で `usecases/queries/XxxSearch/` のように凝集させる案もあり得る。個別 Operation 内にしか利用者がいない Contract を colocate することは自然だが、複数 Operation で同じ意味を持つ Contract を無理に一つの Operation の内部へ閉じ込めない。

ここでのチェックは「UseCase が多数あるからすぐ `queries/` / `commands/` へ分類する」だけではない。Query 群が固有の Domain Meaning・業務目的・変更理由を持つなら、**新しい Capability への切り出し**がより適切でないかも考える。逆に単純な File 数の増加なら CQ 下位分類だけで十分な場合もある。

**Query / Command は分離するが、その分離を Filesystem に一対一で写す義務はない**。これは [前回の検討](kernel-capability-boundaries-and-evolution.md) の「Ownership と局所的な構造選択」の延長である。

## 3. Input / Output / Error と Domain の共有

### 3.1 Application Input は専用 DTO でなければならないのか

UseCase は Domain Concept を直接引数にできる。戻り値も Domain Model と意味が一致するならそれを返せる。

```ts
interface QueryUseCase<Args extends unknown[], Output> {
  execute(...args: Args): Promise<Output>
}
```

上記は **契約の趣旨を示す説明用擬似コード**であり、実際の Framework Interface と完全に一致する実装の引用ではない。特定の Query の結果が Domain 全体で足りるなら、専用 Output を作らなくてよい。2026-10-27 の TravelPlan Find は登録済み Place の情報が必要だが、再検討の結果、今回の Slice では派生 Domain `TravelPlanWithPlaces` を用い、UseCase 契約名 `TravelPlanFindOutput = TravelPlanWithPlaces` の薄いエイリアスだけを置くと決めた（[Contexts and Domain](../02-contexts-and-domain.md)）。

他方、検索結果が Summary・Ranking・複合 Projection なら、Application Output として意味を持つ専用 `TravelPlanSearchResult` を定義できる。同じ Content Shape を持つ Query Result と Command Input は、独立した変更理由があるなら無理に同一型へしない。

### 3.2 共通 I/O の Ownership をどこに置くか

まず **何を表すか**を判断する。

| 例 | 意味の所有元の候補 | 注意 |
| --- | --- | --- |
| `TravelPlanId` | `domain/ids/` | Query と Command の両方が利用しても Domain Identity |
| `TravelPlanContent` | `domain/` | Plan の構成概念。単なる Create Input ではない |
| `TravelPlanSearchResult` | `usecases/outputs/` | Query 固有の Application Projection |
| `TravelPlanInput` | `usecases/inputs/` | Create / Update が共有する Application Input |
| `TravelPlanCreateInput` | `usecases/inputs/` または Operation 近傍 | Create 固有なら独立させる |
| HTTP `TravelPlanCreateRequestDto` | `infrastructure/` の Transport Boundary | Application Input と同じ shape でも所有元が異なる |
| `TravelPlanContentForm` | `presentation/view-models/` | 編集中・未完成の Form Representation |

Query と Command の **利用箇所の数だけ**で Domain 化しない。同じ Property Set であることは同じ契約である証拠ではない。一方、共通する業務意味が確立しているなら、Application I/O より下位の Domain Concept を直接使う方が自然な場合がある。

### 3.3 `dto/` を整理する案の位置付け

現在 `usecases/dto/TravelPlanInput.ts` は存在し、HTTP DTO とは別の Application Input である。しかしこの Repository では HTTP Request / Response DTO も既に明確な意味を持つため、`dto/` という総称は **Transfer の種類を識別しにくい**。

`inputs/` / `outputs/` は Application Operation から見た Direction を表すため、検討上の第一候補とする。`Input` / `Output` を Application 固有の契約が必要な場合の第一候補とする。今回の `TravelPlanFindUseCase` の実装では Domain 派生表現 `TravelPlanWithPlaces` が目的に合うため、`usecases/outputs/TravelPlanFindOutput.ts` に **`export type TravelPlanFindOutput = TravelPlanWithPlaces`** という命名用エイリアスだけを置き、独立のデータ構造は作らない。**これは任意の命名方法の実装例であり、同じ UseCase が `TravelPlanWithPlaces` を直接公開する構成も有効**。専用 Output 型名の有無は、Query Interface を導入するかどうかとは独立して判断する。他の既存型を一律に改名・移動することはまだ決めない。現在の `dto/` を即座に移動させる決定ではない。

## 4. `useXxxUseCase.ts` に class と accessor をまとめる理由と代償

一度、ファイルを `TravelPlanUpdateUseCase.ts` と `useTravelPlanUpdateUseCase.ts` の2つに分ける案を例示した。しかし現在の実装は意図的に、**単一 Application Operation とその Context 側の提供関数を同一ファイルで凝集**している。

```ts
// useTravelPlanUpdateUseCase.ts
class TravelPlanUpdateUseCase implements CommandUseCase<
  [planId: TravelPlanId, input: TravelPlanInput],
  TravelPlan
> {
  constructor(private readonly repository: TravelPlanRepository) {}

  async execute(planId: TravelPlanId, input: TravelPlanInput): Promise<TravelPlan> {
    // Vue / Nuxt Reactive API を使用しない
    // domain rules / repository call / UseCase error interpretation
    throw new Error('illustrative placeholder')
  }
}

export function useTravelPlanUpdateUseCase(): CommandUseCase<
  [planId: TravelPlanId, input: TravelPlanInput],
  TravelPlan
> {
  return new TravelPlanUpdateUseCase(useTravelPlanRepository())
}
```

このコードは構造を説明する擬似例。現行の実装は Repository / Error を適切に扱う本物の `execute()` を持つ。

- クラスは Framework に依存しない Application Operation。
- `useXxxUseCase()` は Provider / DI を解決する UI/Context 寄りの取得境界。
- Public API が `useXxxUseCase()` で足りるなら class は private でよい。
- ファイルを一つにするのは全 UseCase を一ファイルへ集約することではない。**UseCase ごとの coherent architectural responsibility** を維持する。
- 同じ module は Provider を import するため、class の Pure TS 性を module の import 独立性と同一視しない。
- 別 Runtime で class を単独 Import する必要や、厳格な Module Boundary が本当に現れたら二ファイル化を検討する。

File 数を最小化すること自体ではなく、現状の責務と API を明確にすることを優先する。

## 5. `domain/models/` を見送る理由

`domain/` の下に `models/` を導入し、その下へ `entities/` / `ids/` / `value-objects/` / `enums/` を整理する案は一見対称的。しかし：

1. `domain/` 自体が Domain Meaning の Owner である。
2. Domain Model は単に Entity の Data Shape ではなく、価値・識別子・振る舞い・抽象契約を含む広い意味を持つ。
3. `domain/models/` を固定すると、`repositories/`、`policies/`、`contracts/` 等を Model 内／外のどちらに置くかという余計な分類負担が生じる。
4. 何でも無理に `entities/` や `value-objects/` に分類すれば、Domain Model が捉える現実の意味を逆に歪める。

したがって、細分化せず意味が伝わるものは `domain/` 直下、明確な責務と規模を持つものだけ必要に応じて具体的 Directory へ置く方向とする。

`domain/models/` を**絶対禁止**する意図ではない。何を保証する Boundary なのか説明できない限り、標準の入れ子にはしない。

### 5.1 現行 `TravelPlanContent` の意味

現行：

```ts
export interface TravelPlanContent {
  readonly description?: string | undefined
  readonly destination: string
  readonly endDate: string
  readonly highlights: readonly string[]
  readonly startDate: string
  readonly title: TravelPlanTitle
}

export type TravelPlan = TravelPlanContent & {
  readonly id: TravelPlanId
  readonly status: TravelPlanStatus
}
```

`TravelPlanContent` は Plan の Content field を表す **canonical な Domain 部分概念**。ID / Status / Form lifecycle / HTTP DTO を含まない。「Identity がないから必ず Value Object」という機械的分類は行わない。現行 `domain/TravelPlanContent.ts` 直下が自然。

Repository `create(content)` / `update(id, content)` にも現れるからといって単なる Input DTO にはならない。UseCase は独自の Input `TravelPlanInput`（raw title）を Domain Content（validated title）へ適応させ得る。

### 5.2 現行 `TravelPlanChanges` の意味

現行：

```ts
export type TravelPlanChanges = Partial<Omit<TravelPlan, 'id'>>
```

ID を除いた変更候補の field と値型を表す **Domain Change Set / Vocabulary**。`status` を含み、変更適用 operation、許可、実行時検証、省略・`undefined` の変更解釈をこの型が一律に保証するわけではない。HTTP PATCH Input や Repository Content Update に自動的に兼用しない。

「Changes が Partial だから更新は PATCH」という推論はしない。現行 `domain/TravelPlanChanges.ts` 直下が適切。

### 5.3 Repository は Model なのか

Repository の抽象契約は Domain の語彙・保存・取得能力を定義する意味で、**広い Domain Model の構成要素**と呼び得る。ただし Entity / Value Object のような「対象の状態・値を表す Model」とは責務が違う。

- `domain/repositories/TravelPlanRepository.ts`：Domain vocabulary の Repository Contract が実際にある場合の例。
- `infrastructure/`：HTTP 等への具体的な Repository Implementation。
- Capability 固有の検索・保存契約は、返り値が Kernel Entity でもその Capability が意味上の Owner になり得る。

**Repository があることは `domain/` の存在を必須にしない。** 例えば Domain Entity を定義せず、UseCase の Query Output を取得する Repository が必要なら、Application 契約として必要な Interface を UseCase 側で所有し、Implementation を Infrastructure 側で所有できる。独立 Interface が不要なら具体的 Repository のみでもよく、配置は Dependency Boundary と実際の責務によって決める。「Repository は必ず `domain/repositories/`」という File Tree の規則にはしない。

戻り値の型、Infrastructure 技術、Repository 利用数だけで所属を決めない。

## 6. Domain Service / Policy / Contract / Constant はいつ登場するか

### 6.1 Domain Service を予測で用意しない

Frontend でも UI の都合ではない Domain Operation は登場し得る。例：複数概念を用いた日程への訪問先追加可能性、日程の組み立て、ローカル計算・シミュレーション。

しかし、Entity / Value Object の Natural Operation として `TravelPlan.can…` 等で十分なら、独立 `services/` は不要。Repository を2つ呼ぶ、HTTP I/O を調整するなどの **Application Orchestration は原則 UseCase** であって、それだけを理由に Domain Service に分類しない。

独立した Policy の集合が現れたなら `TravelPlanVisitPolicy.canAdd(...)` のような Named Concept が自然な場合はある。最初は `domain/TravelPlanVisitPolicy.ts` 直下でもよい。特別な Framework や Subdirectory を先行導入しない。

### 6.2 Policy と Contract は役割が異なるが Directory では重なり得る

Policy は「どんな条件で許す／どう決める」という**判断規則**。Contract は「呼び出し・戻り値・エラー・不変条件の保証」という**約束事**。Policy 自身にも Contract はあるし、Repository Interface も Contract である。

ゆえに `domain/contracts/` は広すぎる名前になることがあり、`repositories/` と二重の帰属判断を生みやすい。個々の Concept に近い場所を優先し、一般的な `contracts/` の常設は避ける。

### 6.3 Enum / Constant は named concept へ凝集する

`TravelPlanStatus` は現行 `domain/enums/TravelPlanStatus.ts` で `as const` Object + 同名 Union Type として表す。これは TypeScript `enum` syntax の使用を必須にする意味ではない。

Concept の固定値とその検査・解釈を、単純に `enums/` と `constants/` に別々に置く必要はない。`constants/` が独立して必要になるときのみ目的を明確化する。

## 7. Frontend Domain Rule を置く価値

Frontend Domain が占める領域は「HTTP Response を Entity に Mapping すること」だけではない。Frontend でも以下のような業務的意味を持つ判断がある。

- 手元の開始日と終了日の前後関係。
- 既知の Content から算出する日程・費用・プレビュー値。
- 編集中の Draft の組み合わせや相互整合性。
- 一つの UseCase を超えて使われる、ローカルで確定可能な Domain Constraint。
- Offline / Local-first な画面での事前判定。

重要なのは、**画面が存在しなくてもその Rule を業務上の言葉で説明できること**。ただし、Frontend Domain は Server Domain の必須 Mirror ではなく、Server に存在する全 Rule を Client に再実装しなくてよい。

また単純な計算・制約なら概念自身が operation を所有できる：

```ts
export const TravelPlanPeriod = {
  isValid(startDate: string, endDate: string): boolean {
    // 実在する YYYY-MM-DD と前後関係の判定を想定
    return DateTimes.isValidYmd(startDate)
      && DateTimes.isValidYmd(endDate)
      && startDate <= endDate
  },
} as const
```

**上記は抽出先の例であり、既存規約として Domain の日付 Policy が定義済みという意味ではない**。実際に既存 UseCase / Form の Validation と一致するか、同じ Semantics を持つかを個別に確認する。

### 7.1 判定の「Owner」と「呼び出し時点」を混同しない

Domain に Rule を配置することは、必ず Submit の後に実行する意味ではない。Pure Domain Operation は Presentation の `computed` からも、Command UseCase からも利用できる。

```text
Form の入力変更
  → Presentation / computed
  → Domain Rule（必要なら）
  → Field error / canSave / Preview へ適応

Submit event
  → CommandExecution.execute()
  → CommandUseCase.execute()
  → Domain Rule（必要なら）
  → Repository / HTTP boundary
  → Server authoritative evaluation
```

Domain は `ref` / `computed` / `watch` を知らない。Presentation が適切に reactive に適応する。フォーム送信時に Domain Rule を呼ぶなら、それは UseCase を通じた Application の Validation / Precondition の一部になる。**同一 Rule を UI と UseCase で必ず二回呼ぶ必要はない**。UseCase から直接呼べることと、全 UseCase の前段検証を必須とすることは違う。

### 7.2 UI Form と Domain Rule の関係

Domain は未完成の Form 値（空文字、途中入力、Dirty、Touched、Focus）を意識しない。例えば：

- 日付期間の前後関係：Domain Rule 候補。
- テキストが入力途中であること：Presentation。
- 保存ボタンを有効にするか：Presentation が複数 State を合成。
- 既に実行中の Command があるか：CommandExecution。
- Server が伝えた操作可否：QueryExecution の Output として Presentation が利用。

```ts
// Presentation 側の概念例（Framework / Form API の正確な引用ではない）
const isPeriodValid = computed(() =>
  TravelPlanPeriod.isValid(form.startDate, form.endDate),
)

const canSave = computed(() =>
  isPeriodValid.value
  && isDirty.value
  && !updateCommand.isPending.value
  && findQuery.data.value?.permissions.canUpdate === true
)
```

`canSave` は Domain Policy ではなく **UI Availability**。Domain を参照しても、Form 全体の Validity や更新待ち Lifecycle の Owner は Presentation / Execution に残す。

Domain の named constant set を Select Option の選択可能値として参照することもできる。ただし UI Label、翻訳、並び順、Placeholder や「未選択」の表現は Presentation が持つ。Domain が定義する default（たとえば初期 Status）と、UI が便宜上表示する初期入力値は区別する。

## 8. Validation は四つの層で常に同じことを検証するのか

典型的には以下の位置で判定があり得る。

| 位置 | 主な目的 | 標準上の扱い |
| --- | --- | --- |
| Presentation | 入力中の体験、Format、未入力、Feedback、Form Validity | UI に必要なとき実施 |
| Frontend Domain / UseCase | ローカルで意味のある業務規則、Application Precondition | 必要な Rule がある場合のみ |
| Infrastructure / Zod | Request / Response の Transport Contract、Boundary Parse | 既存 HTTP Boundary の要求を守る |
| Server | 認可、最新状態、Server-side Business Rule、Persistence Consistency | 状態変更の Authoritative 判定 |

これは **四段階全部を常に通過させる Pipeline ではない**。Frontend Domain Rule は入力中に先に実行され得るし、Presentation と UseCase から利用されない場合もある。Zod は Refinement 等で業務条件も検証可能だが、「どの Rule の意味をどこが所有するか」と「どこで形式を検査するか」は別問題。

Server 側も HTTP Validation / Application / Domain / Database Constraint 等の複数段階を持ち得る。同じ Rule の Client / Server での再利用は体験改善・保険にはなるが、Client 側が Server の信頼境界を代行するわけではない。

Local Rule の正しさと、操作を許可してよいことは別。Server で判定する場合でも、判定→更新の間に別リクエストが割り込む可能性がある。Transaction、Version Check、Conditional Update 等の Server Contract は必要に応じて別に用意する。

## 9. Authentication / Authorization：新鮮さ・Role・Permission

### 9.1 Server を最終判断元にする理由

「Role = 編集を認める」という単純な規則でさえ、実際の認可は対象リソース、現在の状態、所有者・組織、ユーザー関係、権限変更、失効、競合によって変わり得る。

- **Role**：User の分類・役割（例：Admin / Editor / Viewer）。
- **Permission**：利用を許す操作の条件・能力。
- **Authorization Decision**：その User が、その Resource に、その時点で、その操作を実行してよいかの判定。

Client が保持する User/Plan の Snapshot は変更され得る。Server の情報の方が最終判断に適しているが、Server の JWT Claim / Permission Cache も必ず即時最新とは限らない。そのため認可情報の失効・再評価、Resource 状態との整合性も Server の設計課題になる。

**Frontend の Role / Permission 判定は UI の案内であって、正式な Security Boundary ではない。**

### 9.2 Query Output で操作可能状態を返す例

Server が Plan Detail とそれに関する操作可否を一緒に返し、Frontend の QueryUseCase が Application Output として適応する案：

```ts
export interface TravelPlanFindOutput {
  readonly plan: TravelPlan
  readonly permissions: {
    readonly canUpdate: boolean
    readonly canDelete: boolean
  }
}
```

これは **Permission 拡張が将来必要になった場合の Application Output 案であり、今回の実装仕様ではない**。2026-10-27 の Find Slice は `TravelPlanFindOutput = TravelPlanWithPlaces` のエイリアスを採用するが、ここで例示する `permissions` を持つ専用構造は導入しない。認可情報が必要になればこの例のように Query 固有 Output を改めて検討する。権限情報はその Query の Snapshot であり、`TravelPlan` Domain Entity に User 固有の権限を必須化しない。

```text
Server
  → Plan / current user's available actions を評価
  → HTTP Response（Transport Schema で検証）
  → QueryUseCase の Application Output
  → QueryExecution.data
  → Presentation の computed / template

Mutation Request
  → Server で Identity / Target / Action を再評価
  → 許可なら変更（必要な競合制御を実施）
  → 拒否なら適切な Error Contract
```

Role の文字列だけを受け取り Client の Domain Policy で「この User がこの Plan を必ず編集できる」と断定しない。Server 判断で「編集可能」と表示中でも、その後に権限や状態が変われば Command は拒否され得る。

### 9.3 権限ごとに事前確認 HTTP Request を増やすとは限らない

Edit ページを開くたび Permission API をさらに1件呼ぶのが常に最善とは限らない。Detail Query へ必要な Available Actions を添える、既存 Session / Permission Query を再利用する、必要な操作に限って追加 Query を設ける等の選択肢がある。

その際、**Role の可視性と Resource-specific Authorization の意味は違う**。Admin 用 Navigation の表示は Role Snapshot で十分かもしれないが、個別 Plan の更新受理は Server で再判定する。

もし将来 Auth Context を導入しても、TravelPlan 固有の可否ルールを何でも Auth に集約するとは限らない。Context 間の公開契約と実際の Domain Meaning に沿って Ownership を判断する。

### 9.4 Client Policy の限定的な有用性

Client が既知の Role と State から **操作案内**を素早く決めるだけなら、UI / Presentation の Helper や Domain Policy を利用してよい場合はある。ただし、認可の正確性・秘匿性・操作防止を保証するものではない。Server 判定の推測を増やすより、Server が提供する Permission / Available Actions を Query State として利用する方が自然な場面は多い。

## 10. Architecture 全体との関係

```text
Context
├─ kernel/ または capabilities/
│  ├─ domain/      ← canonical meaning / optional local rules
│  ├─ usecases/    ← CQ contract / Application inputs, outputs, errors
│  ├─ infrastructure/ ← Transport / Persistence implementation
│  └─ presentation/ ← Form / Presenter / UI-specific projections
└─ shared/        ← 第三の Domain Module 種別ではない

UseCase (imperative, Query/Command)
  → Execution (reactive UI-side adapter)
  → Declarative UI

UI / Presentation → Domain Rule（必要なら）
UseCase           → Domain Rule（必要なら）
Domain -X→ UseCase Input / Query Output / UI Form / Transport DTO
```

この Dependency Direction を保つことで、Input と Query Result を Application 側で自由に組み立てられる。CQ を Directory で分けないことは、CQ UseCase 自体の明示性や Query と Command の異なる実行 Lifecycle を弱めない。

Domain Policy と Presentation Validation を共存させるなら、それぞれが**同じ計算結果を所有するか**ではなく、**何について最終的な判断を返しているか**を区別する。UI availability は Presentation。業務上の条件は Domain。Authorization Authority は Server。

## 11. 考え方の変遷（発言者ではなく判断の変化）

1. **Model 分類の構想**：Domain Model と Query Result を `models/domain` / `models/query-results` に並列化する案を出発点とした。
2. **Repository の存在**：Domain は Entity Type 以外に保存・取得 Contract も持つため `models/` 共通親では Responsibility が説明しにくいと分かった。
3. **依存方向の確認**：Query Result は Domain を参照できるが Domain は Query Result に依存しない。両者を同列に分類するより Layer Ownership に沿う方が自然。
4. **CQ ごとの Input / Result 配置**：`usecases/queries/inputs/results` / `commands/inputs` を一旦検討した。
5. **共通 I/O の問題**：Query / Command を横断する Application Contract があるため、全 Contract を CQ 配下へ押し込むと不自然。`usecases/inputs` / `outputs` / `errors` の方が基本として筋が通る。
6. **Filesystem と CQ の区別**：QueryUseCase / CommandUseCase の型契約が CQ を表現し、Execution がその lifecycle semantics を実現している。Directory の CQ 強制を見送った。
7. **詳細分類は任意**：`queries/commands` やその下の `inputs/outputs`、Operation 単位の Directory も規模・凝集性に応じて追加可能。ただし独立業務能力なら Capability 抽出も検討する。
8. **UseCase の提供方式**：`XxxUseCase.ts` と `useXxxUseCase.ts` の分離例から、現在の `useXxxUseCase.ts` 一ファイル形を優先する判断へ戻った。クラスの純粋性と module-level dependency の違いは明示する。
9. **Domain の「最大構造」**：`models/` 以下に Entities / IDs / Value Objects / Enums / Constants 等を置く案を検討したが、全分類が同時に必要なわけではない。
10. **具体的な既存 Concept を照合**：`TravelPlanContent`、`TravelPlanChanges` は「Entity / Value Object / DTO」のいずれかへ無理に当てはめる必要がなく、`domain/` 直下に自然に収まっていた。
11. **Domain Service / Policies を再評価**：Frontend でも UI に依存しない業務判断は存在し得るが、独立 Service / Policy ディレクトリを将来の必須 Scaffold にする理由はなかった。
12. **実行タイミングの誤解を解消**：Domain Rule は Submit 後だけでなく入力中にも使える。Meaning の Ownership と Runtime の呼び出しタイミングは別。
13. **Validation の多重化を検討**：Presentation / Frontend Domain or UseCase / Zod / Server に判定場所があっても、四重実装が目標ではないと整理した。
14. **情報鮮度・認可の再評価**：Role や Permission のように新鮮な情報が必要な判断は Server を権威的な判定元とし、Query Output で必要な操作可否を伝える案が有力となった。
15. **到達点**：Domain を Model の入れ物でなく意味の Owner、UseCase を Application Contract の Owner、Presentation を UI Availability の Owner、Server を Authoritative Authorization の Owner として整理した。必要な構造を増やす余地は残す。

## 12. 代替案と見送った理由

| 選択肢 | 利点 | 見送る／限定する理由 |
| --- | --- | --- |
| `models/domain` + `models/query-results` | Representation の一覧性 | Domain の Repository / Policy を説明しにくい。逆依存の異なる Responsibility が混在 |
| 常設 `domain/models` | Entity / Value の一覧性 | `domain/` と抽象的に重なり、不要な階層が増える |
| 常設 `usecases/queries` + `commands` | CQ が Tree に明示される | Type Contract で区別でき、共有 I/O が不自然な場所へ追いやられることがある |
| CQ 各階層にだけ `inputs/outputs` | 局所的凝集 | CQ 横断 Contract の Owner が曖昧になる。専用が多い場合に限定 |
| UseCase class / `use…` accessor を常に別ファイル | 厳格な module import isolation | 現状は一 Operation の coherent Unit として単一ファイルで足りる。必要時に分離 |
| Domain Service / Policy / Contracts の全サブディレクトリを先行作成 | 大規模構造の見通し | 実要件のない空の分類・曖昧な Ownership を増やす |
| Client が Server の認可規則を完全に再現 | UI の即時性 | stale data、対象 Resource、権限変更、Security Boundary により最終判断を保証できない |
| Form と UseCase と Schema と Server に同一 Rule を必須実装 | 多重防御に見える | 意味の異なる判定を混同し、ズレや不要な重複を増やす |

## 13. 未確定事項とレビュー観点

**A. UseCase 一ファイルの境界**：module-private な class と exported `useXxxUseCase()` を同じファイルに置く現在の方式は、Dependency Isolation / Testability / Deployment の実際の要件に十分か。二ファイルに分ける Trigger を具体化できるか。

**B. I/O Directory と移行方法**：`usecases/dto/TravelPlanInput.ts` を `usecases/inputs/` に移すか。複数 Operation で共有する場合にどの粒度で型を作るか。具体的な TravelPlan Find の Output 命名は確定したが、他の既存型の改名・配置は未決。

**C. CQ 分類の Trigger**：`queries/commands` を導入した方が読みやすい件数・責務はどの程度か。Capability 抽出とどう判断を分けるか。既存 UseCase を移す順序は必要か。

**D. Domain 下位分類**：現在の `domain/` 直下 + `entities/ids/value-objects/enums/repositories` を基本としつつ、Policy / Service / Contract / Constant を置く例外的な条件は何か。

**E. Domain Rule の境界**：現行 [Contexts and Domain](../02-contexts-and-domain.md) の「Frontend の Server-side Rule と同条件での検証は UX / Presentation 責務」と、Domain が Pure Rule を所有して Presentation に提供する案はどのように整合させるか。**UI Validation を使う目的**と **Rule 自体の Ownership** を分ける定義をレビューする必要がある。

**F. Validation Semantics**：UseCase が Domain Rule を実行する条件、UI にいる間の事前判定と Server の最終判定、Zod Refinement の範囲を実際の Vertical Slice に沿って明確化できるか。Client と Server が同一 Rule を実装する場合の Contract Drift の扱いも別途検討する。

**G. Authorization Contract**：Resource-specific Available Actions を Query Output に含めるべき具体的画面はあるか。Permission Snapshot の Freshness、拒否 Error、再取得、Server 競合制御、権限の粒度、Auth Context との Ownership をどう整理するか。現時点ではモデル/API の追加を要求しない。

**H. 既存コードの位置付け**：`TravelPlanContent` / `TravelPlanChanges` / `TravelPlanInput` / `TravelPlanRepository` の意味・配置に不自然さがないか。特に `TravelPlanChanges` を汎用 PATCH と誤認させない Contract コメントと、Create / Update で異なる Validation Policy の扱いに注意する。

**I. 別案の有効性**：UI だけで使う軽量 Validation しか必要ない機能には、Domain Policy を追加せず Presentation で十分という選択を残せているか。すべての Domain Concept に Service / Policy / Repository を義務付けていないか。

## 14. 決定の昇格と文書の維持

本書は **検討履歴を保存するための Proposal** であり、Agent がこれだけを根拠に既存 Directory / Class / Transport Schema を移動してはならない。レビューで合意された変更だけを正式な [Contexts and Domain](../02-contexts-and-domain.md)、[CQ UseCases and Execution](../03-cq-usecases-and-execution.md)、[Presentation and UI](../04-presentation-and-ui.md)、[Transport and API Boundary](../05-transport-and-api-boundary.md)、[Agent Architecture Rules](../../agent/architecture-rules.md) 等へ反映する。

採用しなかった案も結論だけ消すのではなく、何を重視し、どの条件で再検討するかを残す。目標は単なるディレクトリ整理ではない。**Domain Meaning・Application Contract・Execution Lifecycle・UI State・Server Authority の関係が明示され、ミニマルな実装から責務の増えたアプリケーションへ無理なく進化できること**である。
