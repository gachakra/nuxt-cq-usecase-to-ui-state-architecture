# PR #61 — TravelPlan Find の派生 Domain / Loading・Flags・UI Support 実装ガイド

> **Status: 2026-10-27 設計合意に基づく一時的な実装補助文書。コードは未実装。** PR #61（`docs/ui-composition-units`）に限り、Coord / Developer / Reviewer が同じ契約で作業するための具体例を示す。実装が安定したら Architecture Specification / Test を Source of Truth として、この一時 Brief を履歴として残すか整理するか判断する。
>
> **優先順位:** [Contexts and Domain](../architecture/02-contexts-and-domain.md)（Query Interface vs Domain 拡張の比較・採用方針）、[Transport](../architecture/05-transport-and-api-boundary.md)、[UI Composition](../architecture/10-ui-composition-units.md)、`AGENTS.md`、`docs/agent/` の確定規約。**ここにあるコードは「実装の形を伝える例」で、現行の正確な型・例外・Zod の組み合わせは実コードで検証すること。** 
>
> **経緯:** PR #61 では Detail の PageModel と Loading はすでに部分リファクタ済み（[`7456582`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/745658218f787af946c231bd0456821848433de1)、[`ab54d2c`](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/ab54d2c343a54f56edeafda9b324c50607889c26)）。いったん採用した `TravelPlanFindOutput = { plan, visitPlaces }` は **2026-10-27 の設計再決定で不採用**となり、今回は **`TravelPlanWithPlaces` を既存 Repository から返し、UseCase に `TravelPlanFindOutput = TravelPlanWithPlaces` の型エイリアスを置く**。Query Interface 案は別の有効な選択肢として正式文書に保存した。

## 1. 今回達成することと、やらないこと

**完了目標**：Detail の Loading 範囲・意味の薄い Flag・Error / Empty・Action Guard を最終データ契約に合わせて整理し、必要な API 修正と Edit 回帰を終える。さらに、既存の [UI Support 移動指示](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/issues/61#issuecomment-6418173521) を同じブランチで実施する。

**実施しない**：`TravelPlanQuery`、`TravelPlanFindQuery`、独立した Output shape / wrapper、`TravelPlanFindHttpQuery`、`usecases/queries/commands/inputs/outputs` の一括再編、`TravelPlanWithVisits` を導入する三段階 Domain 再構築、`With<T,U>`、Capability 新設、CQ Execution Framework 改造、Create / Update / Rename の Place 詳細必須化。Query と Domain は独立の設計軸なので、Query 導入の見送りを Query 一般の否定として扱わない。

## 2. 既にできているリファクタを尊重する

現在の `app/ui/pages/travel-plans/[id]/useTravelPlanDetailPageModel.ts` は **2 Query + 2 Command** を同じ PageModel setup で生成し、`planQuery` / `placeQuery` を独立して SSR 初回実行、Visit Add / Remove completion の Toast と**必須 Plan refresh**、UI Action Guard、単一 Detail Container `LoadingOverlay` を持つ。`TravelPlanVisits.vue` は local selection、`index.vue` は `TravelPlanDetails` と `TravelPlanVisits` の兄弟構造、Container 外側の navigation を持つ。

**残すもの**：PageModel / ViewModel / Component の責務分担、二つの Query の独立実行、専用 Query Key、初回 Pending からの mount、Command の各 completion、手動 refresh と必須 refresh の区別、Error の Toast と Inline 表示、Component-local selection、Edit 未保存 Form の lifecycle、Nuxt と Vue の明示 Import。

**置換するもの**：`placesById` から全 PlaceList を引いて登録済み Visit に Join する表現、`hasUnknownPlace`、旧 `canDisplayVisits` の PlaceList 依存、Visit 一覧が PlaceList の失敗で隠れる条件。不要 Flag を新名称へ1:1で置換して増やさない。Loading は依然として Execution Pending からの派生状態で管理する。

## 3. Domain：Visit を拡張する

`TravelPlan`（既存 `visits: TravelPlanVisit[]`）と `TravelPlan.create` は残す。新しく **Visit の対応する Place を必須にした派生型**を作る。配置は既存 Domain Concept の所有に合わせる（例：`domain/TravelPlanVisitWithPlace.ts` と `domain/entities/TravelPlanWithPlaces.ts`）。Place Kernel の公開 Domain `Place` だけに依存し、Place の Provider / Infrastructure を Domain から import しない。

```ts
// TravelPlanVisitWithPlace.ts / TravelPlanWithPlaces.ts（import は省略）
export type TravelPlanVisitWithPlace = TravelPlanVisit & {
  readonly place: Place
}

export type TravelPlanWithPlaces = Omit<TravelPlan, 'visits'> & {
  readonly visits: readonly TravelPlanVisitWithPlace[]
}
```

- `TravelPlanWithPlaces` は `TravelPlan` の構造的な部分型（`visits` の element が拡張される）であり、`TravelPlanContentForm.fromPlan()` は今の `placeId` の取得を継続できる。
- 親 ID：`visit.travelPlanId === plan.id`。重複制約：現モデルの同一 `placeId` 重複禁止。追加する整合：**`visit.placeId === visit.place.id`**。
- `TravelPlan.createWithPlaces(values)` を追加するなら Concept が各 Invariant と nested defensive copy を所有する。`TravelPlan.create(values)` を呼び既存検証を再利用し、新たな Place ID 一致を検証する。例（Error Code と import は実装時に定義）：

```ts
// 例：TravelPlan object に追加するメソッド（既存 create は残す）
createWithPlaces(values: TravelPlanWithPlaces): TravelPlanWithPlaces {
  const plan = TravelPlan.create(values) // 既存の親 ID / 重複チェックを再利用

  for (const visit of values.visits) {
    if (visit.placeId !== visit.place.id) {
      throw new TravelPlanInvariantError(
        TravelPlanInvariantErrorCode.VisitPlaceMismatch,
      )
    }
  }

  return {
    ...plan,
    visits: values.visits.map(visit => ({
      ...visit,
      place: { ...visit.place }, // nested Place を元の参照と共有しない
    })),
  }
}
```

この Factory は **I/O、HTTP DTO 解釈、Place 補完を行わない**。`TravelPlanInvariantErrorCode.VisitPlaceMismatch` を新設するなら診断 Message・RepositoryError の `InvalidResponse` 変換と Error cause を確認する。複雑な汎用 Builder / Abstract Factory は追加しない。

## 4. Server / HTTP DTO：Find だけ登録済み Place を同梱する

変更対象：`server/api/travel-plans/[id].get.ts`、`server/contexts/TravelPlanner/http/schemas/`、`app/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/`、Mapper、HTTP Adapter。

**Find レスポンスの例（要点のみ）**：

```json
{
  "id": "canonical-plan-id",
  "status": "draft",
  "title": "...",
  "destination": "...",
  "start_date": "2026-10-27",
  "end_date": "2026-10-28",
  "highlights": [],
  "visits": [
    {
      "place_id": "canonical-place-id",
      "place": { "id": "canonical-place-id", "name": "博物館", "locality": "横浜" }
    }
  ]
}
```

ID は**形を示す placeholder**であり、実際の Schema では引き続き UUID v7 を検証する。`description` の absent / null / string、status、dates、unknown key rejection 等は既存 Schema の Contract を引き継ぐ。

- Server は `TravelPlanStore.findById(id)` で保存済み Plan を取得し、各 `visit.place_id` について **Server 側 `PlaceStore.findById`** を引いて対応する `place` を追加する。保存レコードの Visit / Place の構造や Client の Query を変更しない。Relation の順序と数を保持する。
- `TravelPlanFindResponseSchema` / Find Visit Schema のような**GET 専用 Server/Client Zod** を追加する。既存 `TravelPlanResponseSchema` は List / Create / PUT / PATCH の基本 DTO 用として維持する。Server egress と Client ingress を個別に検証する。
- **欠落 Place は silently filter しない。** `place` を必須にする以上、参照先がなくなった場合は成功の空配列にせず Find を失敗させ、traceable Error を用いる。Plan 自体の NotFound (404) と「Plan はあるが参照先が壊れている」失敗を同一にしない。**HTTP status / public Error code と既存 Error policy の整合は実装時に決定しテストする**。
- `visit.place_id !== visit.place.id` は Mapper / Domain 構築の整合性違反として失敗させ、`TravelPlanRepositoryError.from` から InvalidResponse として意味変換できるかを検証する。
- Server API Schema の用途ごとの分割は認めるが、保存レコードと shape が同じだけの不要な別 DTO は作らない。

## 5. Client：既存 Repository / HttpApi を利用する

`TravelPlanRepository` は Domain にあるため、**Application の `TravelPlanFindOutput` を戻り値として参照させない**。Repository は Domain 派生の `TravelPlanWithPlaces` を返し、UseCase の公開契約として **`TravelPlanFindOutput = TravelPlanWithPlaces`** という型エイリアスを使う。新しい runtime object / Mapper は作らない。

```ts
// domain/repositories/TravelPlanRepository.ts（関連メソッド抜粋）
export interface TravelPlanRepository {
  find(id: TravelPlanId): Promise<TravelPlanWithPlaces>
  list(): Promise<readonly TravelPlan[]>
  // create / rename / update は現行の意味・戻り値を保つ
}

// usecases/outputs/TravelPlanFindOutput.ts（独立ファイルに記載）
export type TravelPlanFindOutput = TravelPlanWithPlaces

// usecases/useTravelPlanFindUseCase.ts（本体の契約例）
class TravelPlanFindUseCase
  implements QueryUseCase<TravelPlanId, TravelPlanFindOutput> {

  constructor(private readonly repository: TravelPlanRepository) {}

  async execute(id: TravelPlanId): Promise<TravelPlanFindOutput> {
    try {
      return await this.repository.find(id)
    }
    catch (error) {
      throw TravelPlanFindUseCaseError.from(error)
    }
  }
}
```

実際の `useTravelPlanFindUseCase()` の Provider 取得と戻り値も `QueryUseCase<TravelPlanId, TravelPlanFindOutput>` に変更する。Repository の `find()` / Mapper は `TravelPlanWithPlaces` を返し、型エイリアス以外の変換を追加しない。既存 `TravelPlanHttpApi.findById` は `find` へ変更し、GET の **Find 専用 Response Schema** で Parse → Domain mapping。`TravelPlanRepositoryError.from` が元の Error / trace を保持する方針を崩さない。

```ts
// Mapper の考え方（実装例。import / 一部 method 定義を省略）
toWithPlaces(response: TravelPlanFindResponse): TravelPlanWithPlaces {
  const plan = TravelPlanMapper.toDomain(response)
  const visits = response.visits.map(visit => ({
    ...TravelPlanVisitMapper.toDomain(plan.id, visit),
    place: {
      id: PlaceId.parse(visit.place.id),
      name: visit.place.name,
      locality: visit.place.locality,
    },
  }))
  return TravelPlan.createWithPlaces({ ...plan, visits })
}
```

例では既存 Mapper を利用しているが、新しい Adapter / Mapper をむやみに増やす理由にはしない。**他 Kernel の `PlaceMapper` (Infrastructure) への直接依存を増やさず、Place Kernel が公開する Domain ID / 型だけに依存**する方向を優先する。List / Create / Update / Rename の response を Place 必須に変えない。Server `TravelPlanStore.findById` は別責務で、API の `find` 改名に合わせて機械的に rename しない。

## 6. Detail PageModel / Components：表示と操作可否を分ける

変更箇所：`app/ui/pages/travel-plans/[id]/useTravelPlanDetailPageModel.ts`、`index.vue`、`app/ui/components/TravelPlanVisits.vue` と関連テスト。

```ts
// 関係する derived state の説明例。既存 PageModel 全体を置換するコードではない。
const visits = computed(() => planQuery.data.value?.visits ?? [])

// 登録済み Visit の表示は Find 結果だけが Source of Truth。
// 必要なら Component が VisitWithPlace を直接受け取ってもよい。
const visitPlaces = computed(() => visits.value.map(visit => visit.place))

const availablePlaces = computed(() => {
  if (!planQuery.hasData.value || !placeQuery.hasData.value
      || placeQuery.isError.value) {
    return []
  }
  const registered = new Set(visits.value.map(visit => visit.placeId))
  return placeQuery.data.value!.filter(place => !registered.has(place.id))
})

const isTravelPlanDetailPending = computed(() =>
  planQuery.isPending.value
  || placeQuery.isPending.value
  || visitAddCommand.isPending.value
  || visitRemoveCommand.isPending.value
)

// 別ポリシー。削除は全 PlaceList の取得成功を条件にしない。
const canRemoveVisits = computed(() =>
  planQuery.isSuccess.value
  && !isTravelPlanDetailPending.value
)
const canAddVisits = computed(() =>
  canRemoveVisits.value && placeQuery.isSuccess.value
)

function canRemoveVisit(placeId: PlaceId): boolean {
  return canRemoveVisits.value
    && visits.value.some(visit => visit.placeId === placeId)
}
function canAddVisit(placeId: PlaceId | undefined): boolean {
  return canAddVisits.value
    && availablePlaces.value.some(place => place.id === placeId)
}
```

**ここで重要な違い**：PlaceList は「未登録を含む追加候補」なので、失敗時には追加用 Select / Add を無効化すればよい。**Find が成功しているなら登録済み Visit を描画・削除できる**。旧 `canEditVisits` のように両方の Query Success を一つの Guard にすると、削除まで巻き添えになる。表示には `planQuery.hasData / 成功・失敗` を適切に区別し、取得前を本当の0件として見せない。

`TravelPlanVisits.vue` の Props は表示用 Data、追加可否、削除可否、Retry で必要なものだけ再定義する。`hasUnknownPlace` と旧 Join のための `canDisplayVisits` を名前だけ変えて残さない。`placeQuery` failure の Inline Error / Retry は Select 側の問題として扱う。登録済み Place を Find 側で補完できなければ**Find の失敗**であり、PlaceList の Retry で解決したことにしない。

単一 `LoadingOverlay` は Container を覆い、進行中の Operation がある間 `inert` で入力を止める。Container 外のナビゲーションは維持。**Overlay があるから Handler Guard は不要、とはしない**。Command success watcher による各 completion の Plan refresh は残す。Action の結果に応じた選択解除、Toast、SSR / Hydration も維持する。

## 7. Edit Page の影響

`app/ui/pages/travel-plans/[id]/edit.vue` は Find UseCase を共有。`TravelPlanWithPlaces` は `TravelPlan` と構造的互換なので、`TravelPlanContentForm.fromPlan(findQuery.data.value)` が従来どおり `visit.placeId` から未保存 Form を作れる。

Create / Edit の追加候補は Server 由来の `PlaceListUseCase` を引き続き利用する。編集開始時の全項目・全 Visit ID、選択、全体 PUT、保存後 Details への遷移、失敗 Retry による Form 保護を検証し、`QueryExecution.data` を別 ref に複製して表示 State にしない。未保存 Form は例外としてローカル State を持つ。

## 8. UI Support：以前の未実施タスクを今回完了する

[当初の詳細指示](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/issues/61#issuecomment-6418173521) にある **`app/ui/support/` への UI 専用非描画 module 移動**は、前の Detail リファクタでは未実施。今回の同一 PR の範囲へ確実に含める。

```text
app/ui/
├─ parts/                        # 既存。移動しない
├─ components/                   # 既存。移動しない
├─ pages/                        # Nuxt convention。移動しない
├─ layouts/                      # Nuxt convention。移動しない
├─ widgets/                      # 既存。移動しない
└─ support/
   ├─ feedback/
   │  ├─ Toast.ts                # app/ui/feedback から移動
   │  └─ createToastAdapter.ts
   ├─ formatters/
   │  └─ UtcMonthDayFormatter.ts # app/ui/formatters から移動
   └─ navigation/
      └─ RouteName.ts            # app/ui/navigation から移動
```

- `app/support/` は Domain / UI に依存しない技術支援の別スコープ。`app/ui/support/` と混同しない。
- `useTravelPlanDetailPageModel.ts` は Page 所有なので `app/ui/pages/` のまま。`.ts` か `.vue` かだけで機械的に移動しない。`assets/` も対象外。
- Explicit imports を実装・テスト・Architecture docs / Agent docs にわたり修正。Toast の client / SSR Guard、Navigation、Formatter の Public API / 実行時挙動を変えない。巨大 Barrel / `utils` / `services` の新設は不要。
- API 修正と同時にやるか、別 Commit でやるかは変更レビュー容易性で決めてよいが、**PR #61 の完了条件に含める**。

## 9. 作業順・検証 Matrix・Coord / Reviewer への申し送り

1. **Domain / API**：Domain 派生型と必要な Invariant、Find 専用 Server DTO・egress、Client Schema・Mapper・Repository Find の型と実装、UseCase を同じ Vertical Slice として変更。
2. **Page 利用側**：Detail / Edit / Component Props を新型へ移行。現在の部分リファクタを土台に、旧 Join・旧 Flags を除去し Loading / Error / Empty / Actions を整理。
3. **UI Support**：`feedback` / `formatters` / `navigation` の移動と明示 import / tests / docs 修正。
4. **検証・整合**：Domain / mapper / server route / UseCase / Vue Component / PageModel のテストを追加・更新し、テスト、Typecheck、Build、`git diff --check`、可能な範囲で Browser の SSR→Hydration / SPA を確認。最終コードと正式文書の不一致を修正し、独立レビューを受ける。

| 観点 | 最低限検証する内容 |
| --- | --- |
| 0件 | Find Success + `visits: []` のときだけ「訪問予定なし」。Find pending/failure は0件とみなさない |
| Detail 成功・PlaceList 失敗 | 登録済み Visit を表示でき、削除できる。追加だけ無効化し、候補の Retry が利用できる |
| Detail 失敗・PlaceList 成功 | 登録済み数は不明。詳細の Retry は残るが Add / Remove はできない |
| 欠落 / ID 不一致 Place | Server ないし Domain 境界で失敗。対応 Visit を filter しない。Error の cause / trace を検証 |
| Visit Command | 追加・削除、各 success/failure completion の通知と必須 Find refresh、古い選択 ID の抑止 |
| Loading | 2 Query と 2 Command の Pending のいずれかで単一 Overlay、終了時復旧、画面遷移は Container 外 |
| Edit | Visit IDs 保持、未保存 Form の上書き防止、保存 / Retry、Query Key / SSR-Hydration |
| HTTP | Find 専用 DTO と非 Find DTO を分離。日付・description presence・schema strictness・URI encoding |
| UI Support | 移動後の import 全更新、従来 Toast / Formatter / Navigation behavior、PageModel は移動しない |

**Coord への重要な注意**：PR コメントや古い計画に `TravelPlanFindOutput = { plan, visitPlaces }` と書かれていても、**今回採用するのは `TravelPlanFindOutput = TravelPlanWithPlaces` の型エイリアス**であり、同名でもデータ構造は別物である。`TravelPlanQuery` / 独立の Application Projection は正式文書に**比較対象として残す**だけで実装しない。以前の部分リファクタは保持し、Loading / Flag / UI Support まで**同一 PR #61 を完了単位**とする。仕様があいまいな箇所（特に欠落 Place の HTTP status・Schema・Error semantics）については、現行 Error Contract に沿った根拠とテストを揃え、例示コードを無批判に丸写ししない。
