# 日本国内の Region / Spot / Destination と Place 検索 — 次期 Vertical Slice 提案

> **Status: Initial product specification adopted / domain and implementation design under review (2026-11-18).**
>
> この文書はユーザーが決定した**初期 Product Specification**と、Coordinator / Reviewer が判断する**未決の実装設計**を分けて記録する。初期仕様は次の Vertical Slice の基準とするが、現行 Domain / HTTP / UI の正式規則をこの記録だけで変更しない。Spot Seed の「約25件」は目安であり厳密な件数の不変条件ではない。
>
> 現行契約: [Contexts and Domain](../02-contexts-and-domain.md)、[Transport](../05-transport-and-api-boundary.md)、[Presentation](../04-presentation-and-ui.md)。既存の Place / Visit Slice は [PR #44](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44)、Kernel / Capability の境界議論は [PR #43](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/43)。


## 1. 背景と目的

現行の `TravelPlanContent.destination` は自由入力文字列であり、`Place` は `id / name / locality` を持つ訪問可能な場所の共有概念である。`TravelPlanVisit` は TravelPlan Kernel が所有し、PlaceId を参照する。既存の固定 Place Seed は清水寺、伏見稲荷大社、地中美術館の3件。現在の Plan Card は、すべての Plan で共通の `journey-landscape.svg` を表示する。

今回の目的は、全国9エリアの Region から行き先を選び、Create で初期タイトルを付け、Spot を Visit に登録し、Visit に応じた Illustration を Plan Card に出す、という **TOP → Create → Visit → Plan Card** の Vertical Slice を作ること。外部の地図・Place API は必須としない。

プランの表紙画像を Plan 自体へ直接登録・永続化する仕様ではなく、既存の Place Illustration を UI 側で再利用する。


## 2. 決定済みの初期 Product Specification

| Concept / 機能 | 初期仕様 |
| --- | --- |
| Region / Main destinations | **北海道・東北・関東・中部・関西・中国・四国・九州・沖縄**の全国9エリア。行き先として Region **のみ**選択可能 |
| Region 粒度 | 当初は広域エリアのみ。都道府県・市区町村・観光エリアなどの下位階層は今回導入しない |
| Destination の複数選択 | 1つの Plan に複数 Region を選択可能。同一 Region の重複は認めない |
| Visit | **Spot のみ**選択可能。Region を Visit として登録する機能は今回導入しない |
| Destination / Visit の関係 | 行き先 Region は Visit の地理的制約にはならない。Destination 外の Spot も登録できる |
| Plan title | 選んだ行き先から `〇〇への旅` を Create Form の**初期値**にする。自由編集可能 |
| Spot Seed | 既存3件の ID / 参照を維持しつつ、全国約25件を目標に増やす。関西・中国・四国を重点的に拡充 |
| Spot の画像 | 同じ SVG Illustration を複数 Spot で再利用してよい。画像がない Spot もあり得る |
| Plan Card の画像 | Visit に含まれる Spot の Illustration から導出し、なければ既存の `journey-landscape.svg` を表示 |
| Outside services | 初期実装では外部 Geo / Place / Map API、汎用 Geo Framework を導入しない |

### Region と Spot の役割

- Region / Spot は対象の地理的な種類、Destination / Visit は旅行プラン上の役割。今回の**操作契約**として Destination は Region のみ、Visit は Spot のみとする。
- Destination は Visit から自動推定・自動生成しない。Visit の追加・削除によって Destination を自動変更しない。
- Region 外の Spot を Visit にできる。Region と Spot の所在を厳密に照合して保存拒否しない。
- 同一 Plan の同一 Spot の重複 Visit は既存の禁止規則を維持する。複数回訪問は別の要件とする。
- 将来 Spot を Destination にしたり Region を Visit にしたりする可能性を否定しないが、今回の仕様には含めない。
- 選択済みの Region は自由入力文字列ではなく安定した識別子で扱う方向とし、既存の `destination: string` から移行する。具体的な型・所有者は§4で検討する。

### 複数 Region とプラン名

| 選択した Region | Create Form の初期タイトル |
| --- | --- |
| 関西 | `関西への旅` |
| 関西、中国 | `関西・中国への旅` |

- 初期タイトルは UI / Presentation の Create Form 初期化で生成し、`TravelPlanTitle` に地域表示文字列の生成責務を持たせない。
- ユーザーが入力・編集した後は、Region の変更を理由にタイトルを暗黙に上書きしない。
- 3件以上のタイトル短縮表現や文字数制約との整合は、現行 `TravelPlanTitle` の制約を確認して最小限に決める。タイトル生成に汎用 Naming DSL は不要。
- Destination の保存とフォーム入力は別責務。タイトル文字列を Destination の識別子として利用しない。


## 3. TOP → Create → Visit → Plan Card

```text
TOP「プランを作成」
  ↓ Region 名を入力
9つの Region から候補を絞り込んで表示
  ↓ 一つ以上を選択・必要なら追加／解除
Create Page に未保存の Region 選択を引き継ぐ
  ↓ 「関西への旅」などを title の初期値として表示（編集可）
Create Command で一度にプラン保存
  ↓ Spot のみを Visit として追加・削除
Plan List Card
  ↓ Visit の登録順で、割当済み Illustration を持つ最初の Spot を採用
なければ journey-landscape.svg を表示
```

- 入力文字列そのものではなく候補から選択した Region を引き継ぐ。TOP の選択では Plan を保存しない。
- TOP を経由しない Create 直アクセスでも、Form により Region を選択できるようにする。未選択時の具体的な表示・操作は UI 実装時に確認する。
- Region は9件なので、入力前から候補を表示して絞り込むなど小さい実装でよい。Search API / 汎用補完 Framework を先行導入しない。
- 検索の空結果、IME・Keyboard / Focus、Form の入力保持、SSR / Hydration、SPA Navigation、ブラウザの戻る操作を確認する。
- TOP → Create の引継ぎ手段（URL / Route State / Context Presentation State 等）は**未決**。必要性が確認されないまま App-wide Store を追加しない。
- Create / Edit の Form で未保存値を保持し、Query refresh や UI reaction により勝手に上書きしない。
- Plan Card の画像は Plan Domain / HTTP DTO の field には持たせない。既存 `PlaceIllustration` のように **UI / Presentation** に置く。
- 画像割当は Place ID に基づく。登録順の最初の Spot に割当画像がない場合も、後続 Visit の割当済み画像を探す。どれにもなければ default とする。
- 既存 `PlaceIllustration.forPlaceId()` は unknown ID にも default を返すため、**割当の有無**を区別できる小さな API の検討が必要。画像を取得するための追加 HTTP Request は原則不要。
- 実際の画像データ・5枚の追加 Illustration 制作と Spot への割当は Designer / Developer が同じ PR #89 で調整する。Illustration の完成を Domain 実装の開始条件にはしない。


## 4. Region / Spot Domain と Destination 保存（未決の実装設計）

初期 Product Specification は§2で確定済み。ただし **Region / Spot の Ownership、ID、Domain 型、Transport の保存形式**までは決めていない。

| Option | 方向性 | 利点 | 懸念 |
| --- | --- | --- | --- |
| A: Place の分類を拡張 | `PlaceKind.Region / Spot` のような意味を Place Kernel に導入する | 既存 `PlaceId` と Place Query の契約を段階的に利用しやすい | Place の意味を広域 Region にまで拡大する |
| B: Region 独立 Concept | Region に独立の Domain Ownership を設ける | 地域固有の進化を分離できる | 新しい ID、Query / Transport、Visit との参照契約が増える |

- **A を最初に評価する候補**とするが、採用は Reviewer と意味・責務を確認して決める。実装のためだけに Kernel を追加しない。
- Spot が属する Region は参照用途で必要なら明示する。ただし都道府県階層、Geo polygon、厳密な包含検証は不要。
- `TravelPlanContent.destination: string` から、複数 Region の安定 ID を持つ契約への移行を検討する。Field 名・型と Store / HTTP DTO / Zod / Mapper は一貫させる。
- 既存5件の Demo Plan を維持し、旧 Destination 表現を新 Region に対応させる。移行対応は「直島→四国、京都→関西、北海道／札幌→北海道、金沢→中部、沖縄／那覇→沖縄」を基準とする。
- 既存 Place ID、Visit ID、CostEstimate 関連、Budgeting の Read Snapshot を不必要に変更しない。Demo Seed は Prototype Persistence の契約に沿って更新し、未要求の汎用 Migration Framework は導入しない。
- Visit へ Region を誤登録した入力、Destination へ Spot を誤登録した入力は、今回の Application Operation の契約として Server 側でも検証する。将来の役割変更を永久的な Domain 不変条件と決めつけない。
- Kernel / Capability 間の一般的な依存許可ルールは、この機能から暗黙に拡張しない。


## 5. Region / Spot Seed と Illustration（初期日本限定）

**Region Seed は全国9エリアの固定集合**。将来の細分化を妨げないが、初期機能では階層化しない。

**Spot Seed は既存3件＋追加分で約25件を目標**とする。関西・中国・四国を主軸としながら、全国9エリアに代表的な Spot を少なくとも1件ずつ用意する。件数を厳密なテスト不変条件にせず、存在・所属 Region・安定 ID と実在性を検証する。

| 広域 Region | Spot の検討例 | 位置づけ |
| --- | --- | --- |
| 北海道 | 札幌・大通公園 | 既存の北海道 Demo Plan と対応 |
| 東北 | 代表スポットを1件以上選定 | 最小限の全国カバレッジ |
| 関東 | 代表スポットを1件以上選定 | 最小限の全国カバレッジ |
| 中部 | 兼六園 | 金沢 Demo Plan と対応 |
| 関西 | 清水寺・伏見稲荷大社（既存）、姫路城、東大寺など | 重点拡充 |
| 中国 | 厳島神社、岡山後楽園、出雲大社、鳥取砂丘など | 重点拡充 |
| 四国 | 地中美術館（既存）、栗林公園、金刀比羅宮など | 重点拡充 |
| 九州 | 太宰府天満宮 | 全国カバレッジ |
| 沖縄 | 首里城 | 既存の沖縄 Demo Plan と対応 |

- 上表の新規スポット名は**Seed 選定例**であり、個別の追加がすべて確定しているわけではない。重複や架空のスポットを登録せず、既存3件の ID / 参照を維持する。
- Designer 制作予定の `kenrokuen.svg`、`sapporo-odori-park.svg`、`shuri-castle.svg`、`itsukushima-shrine.svg`、`dazaifu-tenmangu.svg` の5枚は、別作業として PR #89 に直接反映予定。作業が実際に入ったことは PR の Head / Diff で確認する。
- 既存の専用 SVG 3枚と汎用風景 SVG 6枚を再利用できる。**画像の1:1 対応は不要**。特定スポットと異なる名所を描いた画像を専用画像として誤認させない。
- デフォルト画像 `journey-landscape.svg` は Visit がない、または Visit に割当画像がない場合に使用する。
- Place の表示名や所在地の文字列から asset path を推測せず、安定した Place ID を鍵として UI が画像割当を所有する。
- 外部 Provider の課金・ライセンス・画像の利用規約は、外部データを導入する要求ができた時点で別に検討する。初期段階で導入しない。


## 6. 影響範囲と整合性

| Owner | 検証対象 |
| --- | --- |
| Place Kernel / Server Place Store | Region / Spot の意味・ID・所属 Region、固定 Seed と検索候補 |
| TravelPlan Kernel | 複数 Region の Destination、既存 Plan / Visit / ID の整合 |
| UseCase / Infrastructure | Create / Update / Find / List、HTTP DTO / Zod / Mapper、Store / Demo Seed、Server Validation |
| Presentation | Destination Form、title 初期値、未保存編集の保持、Spot 候補の識別 |
| app/ui | TOP → Create、Create / Edit / List / Detail の Destination、Visit、Card 画像選択 |
| Budgeting | `CostEstimate` と VisitId / PlaceId 関連、過去の Visit の表示・集計への回帰 |
| Design / Assets | PR #88 マージ後の UI 一貫性と SVG を維持し、追加 SVG 5枚・既存 SVG 再利用を調整 |

現行の Find / PlaceList は取得目的が異なり、保存済み Visit の Place が欠落したら整合性エラーとする。候補検索の失敗を理由に保存済み Visit を黙って欠落させない。

Server と Client の双方で Destination と Visit の種類・参照先を検証し、未保存 Form と確定済み Plan の state を混同しない。Plan Card の Illustration は Domain へ永続化せず表示時に決定する。


## 7. PR #89 の実装順と受け入れ条件

この PR では採用済みの初期 Product Specification と、設計 Review を要する選択肢を混同しない。

1. Region / Spot の意味・Ownership・ID・所属関係・Seed と公開 Query 契約を決定する。
2. 複数 Region の Destination と既存5 Demo Plan の移行を、Domain / UseCase / HTTP DTO / Zod / Repository / Store で整合させる。
3. TOP の9 Region 候補から Create Form へ進み、初期タイトルを作り、編集値を保持したまま保存できるようにする。
4. Visit に Spot だけを選べるようにし、Destination 外の Spot も登録できることを確認する。
5. Illustration の割当・Plan Card の自動画像選択・default fallback を実装し、Designer の SVG と連携する。
6. 初期 / 検索 / 空 / 失敗 / 再試行、IME / Keyboard / Focus、SSR / Hydration / SPA Navigation、Budgeting の回帰を検証する。
7. 検証と Review の結果、正式採用した設計は実装後の Architecture Specification に反映し、古い Proposal の内容を残さない。

Illustration 追加と Domain 実装は作業を分離して並行可能とする。Designer / Developer が同一 Branch を更新する場合は Head SHA、担当ファイル、取り込み順と競合を Coordinator が管理する。**マージはユーザー判断まで行わない。**

## 8. 今回は実装しないもの

- 都道府県・市区町村の階層 Region、Region を Visit にする機能、Spot を Destination にする機能
- Geo polygon / 位置情報 / 地図 API / 外部画像・Place Provider
- Plan 所有の Cover Image field、画像 Upload、ユーザーによる表紙指定
- 機能のためだけに作る汎用 Region/Place Search DSL、Global Store、Migration Framework
- 別テーマの [Module Public Contract Proposal](module-public-contract-and-cross-team-reuse.md) における新しい一般依存規則の採用

**2026-11-18 時点の初期 Product Specification を記録した。初期仕様は採用済み、内部 Domain / Transport / UI 設計は Review 前であり、文書更新だけでは実装済みにならない。**
