# 日本国内の Region / Spot / Destination と Place 検索 — 次期 Vertical Slice 提案

> **Status: Proposal / Design before implementation (2026-11-10).**
>
> この文書はユーザーとの会話で合意した目的・利用体験を、次の Feature Slice に向けて引き継ぐ記録である。現行 Domain / HTTP / UI の実装規則は変更しない。未決のモデリング案や Seed 件数を確定仕様として扱わない。
>
> 現行契約: [Contexts and Domain](../02-contexts-and-domain.md)、[Transport](../05-transport-and-api-boundary.md)、[Presentation](../04-presentation-and-ui.md)。既存の Place / Visit Slice は [PR #44](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44)、Kernel / Capability の境界議論は [PR #43](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/43)。

## 1. 背景と目的

現行の `TravelPlanContent.destination` は自由入力文字列であり、`Place` は `id / name / locality` を持つ訪問可能な場所の共有概念である。`TravelPlanVisit` は TravelPlan Kernel が所有し、PlaceId を参照する。現在の Place Seed は清水寺、伏見稲荷大社、地中美術館の3件。TOP は直接的な Destination 検索を提供していない。

今後は、TOP で地域を検索・選択して旅行プラン作成に進めるようにする。同時に、Visit の候補をスポットだけでなく観光エリア等にも広げる。最初は日本国内に絞り、Seed ベースで Domain / UI / Transport の境界を検証する。

## 2. 合意した Product Semantics

| 概念 | 意味・入力 | 例 |
| --- | --- | --- |
| Plan title | 旅行プラン名。自由入力を維持する | 秋の関西旅行 |
| Main destinations | 主な行き先となる**地域のみ**。複数選択を認める | 京都市、亀岡市 |
| Visits | 個別に訪問する対象。**地域・スポットの両方**を認める | 嵐山、清水寺 |
| Search scope | 初期実装は日本国内 | 都道府県、市区町村、観光エリア、スポット |
| Destination / Visit の関係 | Destination は主な活動範囲・検索の文脈であり、Visit の厳密な地理的制約ではない | Destination が亀岡市でも清水寺を Visit にできる |

- Destination は Visit から自動推定せず、Visit がゼロでも独立して選べる。
- Destination 外の Visit を禁止しない。Visit の選択により Destination を勝手に追加・置換しない。
- 地理的には Region の「嵐山」を、Visit の「訪問対象」として選ぶこともできる。Region / Spot は対象の分類、Destination / Visit は旅行での**役割**であり、同じ軸ではない。
- プラン名を Destination 選択肢へ制限しない。
- 一旦選択した地域は自由入力文字列そのものではなく、安定した識別子によって保存する方向で検討する。ただし ID の所有者・型・配列表現は未決。

## 3. TOP の Entry Flow

```text
Home: 行き先入力欄
  ↓ ユーザーが文字を入力
日本国内の地域候補を表示（Suggestion）
  ↓ 地域を1件以上選択・追加・解除
選択済み地域を確認
  ↓ 「この行き先でプランを作成」
Create Page: 選択した Destination を Form 初期値として受け取る
  ↓ プラン名・日程・Visit 等を編集
TravelPlanCreateCommand / 一つの保存操作
```

- 検索テキストと選択済み候補を別概念として扱う。入力テキスト自体を Destination として保存しない。
- TOP の候補選択では Plan を作成・保存しない。Create Page の未保存 Form の初期化として引き継ぐ。
- TOP の既存 Preview / Navigation と競合させず、既存の Visual Identity を維持する。#77 の Home 改善、#88 の UI 一貫性改善とは別 Scope。
- Query / Command は既存 CQ Execution を通し、検索結果の Pending / Error / 空結果、IME、Keyboard、Focus、候補の識別、SSR / hydration、SPA 遷移を検証する。
- Home → Create 間の選択値の引継ぎ手段（URL / route state / explicit store 等）は未決。Hydration と戻る操作での lifetime を確認して選ぶ。新しい App-wide Store を自動導入しない。
- Destination の選択数上限・最低数、既存 Create Page 単独入場時の初期値、検索候補の絞り込み・並びは後続の設計判断。

## 4. Region と Spot の Model Ownership（未決）

最初の比較候補は次の二つ。

| Option | 方向性 | 利点 | 懸念 |
| --- | --- | --- | --- |
| A: Place に分類を追加 | `PlaceKind.Region / Spot` のような公開概念で Region / Spot を区別する | 既存 `PlaceId`、Visit 関連、候補検索を段階的に利用できる | `Place` の意味を「個別の訪問先」から「地域を含む地理的対象」へ広げる |
| B: Region を独立概念として所有 | Region Domain / Kernel を別に設けるか、意味に合う別の所有先を定める | 地域階層・地名揺れ・境界情報など固有の責務を分離しやすい | ID 参照、Search、Visit、Transport の合成契約が増える |

**Option A は初期実装で優先的に検証する候補であって、採用確定ではない。** Region を別 Kernel にするかどうかは Domain の意味・変更理由・独立ライフサイクルで判断する。既存 Architecture を Layer-first に変更しない。

- 都道府県 / 市区町村 / 町・地域 / 観光エリアのどの粒度まで Region とするか。
- Region の包含関係、階層、表記ゆれ、別名、重名地名の文脈表示をどこまで持つか。
- 観光エリアと施設・公園など、Region / Spot に一意分類しづらい対象をどう扱うか。
- Region と Spot が両方 Visit に選べることと、同一 Plan の同じ Place を重複登録できない現行制約をどう整合させるか。
- Region / Spot の情報を `Place.locality` の文字列だけで判断しない。

## 5. Seed と検索（初期日本限定）

- まず Seed 検索で成立させ、外部 Place Provider / Geocoding / 地図 API を初期実装の必須条件にしない。
- 日本の47都道府県の網羅、代表的な市区町村・観光エリア・スポットの拡充を候補とする。**件数や網羅範囲は未決**であり、既存3件の参照・ID と現行 Seed の振る舞いを壊さない。
- 検証用には、例として京都市・亀岡市・宇治市・嵐山と、既存の清水寺・伏見稲荷等を用い、地域外 Visit と Destination 複数選択を確認する。
- 表示名・候補の地理的文脈・日本語読み・同名候補の区別を考慮。ユーザー入力の部分一致や前方一致などの検索仕様は実際の Seed を見て選択する。
- Stable ID と Seed provenance を明示する。外部データ・画像を将来取り込む場合は利用規約、出典、更新方法、費用を別途評価する。
- 候補の増加により全件 PlaceList の転送量が問題になった場合、Server-side search / pagination を検討する。必要になる前から汎用 Search DSL は作らない。

## 6. 影響範囲と整合性

| Owner | 検証対象 |
| --- | --- |
| Place Kernel / Server Place Store | Region / Spot の公開意味、分類・識別子、検索、Seed |
| TravelPlan Kernel | `destination: string` から複数 Region 参照への変更、既存 Plan / Visit の意味 |
| UseCase / Infrastructure | Create / Update / Find の Input / Output、HTTP DTO / Zod / Mapper、Store / Seed の移行 |
| Presentation | Destination 選択 Form、予測候補、編集状態の保持・再取得 |
| app/ui | TOP の Entry Flow、Create / Edit、List / Detail の選択地域表示 |
| Budgeting | 既存 `CostEstimate` の VisitId / PlaceId 関連と、過去の関連 Place の表示・集計への回帰 |
| Design / Assets | 既存 #77/#88 の視覚・Navigation、Place Illustration との混同を避ける |

現行の Find / PlaceList は取得目的が異なり、登録済み Visit の表示に必要な Place が欠落した場合は Find failure とする。候補検索が失敗しても保存済み Visit を黙って欠落させない。

## 7. 次の PR で設計確認したいこと（Feature Scope）

1. まず Region / Spot の Public Domain Contract と検索対象を1つの Vertical Slice で具体化し、既存 `PlaceId` との整合を検証する。
2. TOP の地域 Suggestion と未保存 Create Form への引継ぎを設計する。Keyboard / IME / SSR の検証も含める。
3. `TravelPlan.destination` の移行、Create / Update / Find の Transport 契約、既存 Seed 更新・回帰テストを分割して実施する。
4. Visit へ Region を追加できるようにし、Budgeting の関連・削除済み Visit の扱いを維持する。
5. 次期 PR の実装 Scope が大きくなりすぎる場合は、契約が安定する小さい Slice に分割する。分割のためだけの余分な PR や Kernel / Capability を作らない。

**今回の記録は計画のみ。Domain / UI / Server / API は未変更であり、正式仕様への昇格は別の判断とする。**
