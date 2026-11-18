# 日本国内の Region / Spot / Destination と Place 検索 — PR #89

> **Status: Initial product specification adopted / implementation design selected (2026-11-18).**
>
> この文書はユーザーが決定した**初期 Product Specification**と、PR #89 で実装する契約を分けて記録する。初期仕様は次の Vertical Slice の基準とするが、現行 Domain / HTTP / UI の正式規則をこの記録だけで変更しない。Spot Seed の「約25件」は目安であり厳密な件数の不変条件ではない。
>
> 現行契約: [Contexts and Domain](../02-contexts-and-domain.md)、[Transport](../05-transport-and-api-boundary.md)、[Presentation](../04-presentation-and-ui.md)。既存の Place / Visit Slice は [PR #44](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44)、Kernel / Capability の境界議論は [PR #43](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/43)。


## 1. 背景と目的

PR #89 着手前の `TravelPlanContent.destination` は自由入力文字列であり、`Place` は `id / name / locality` を持つ訪問可能な場所の共有概念である。`TravelPlanVisit` は TravelPlan Kernel が所有し、PlaceId を参照する。既存の固定 Place Seed は清水寺、伏見稲荷大社、地中美術館の3件。当初の Plan Card は、すべての Plan で共通の `journey-landscape.svg` を表示する。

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
- 選択済みの Region は安定した `RegionId` で扱う。既存の `destination: string` を選択順の `destinationRegionIds` に移行する。

### 複数 Region とプラン名

| 選択した Region | Create Form の初期タイトル |
| --- | --- |
| 関西 | `関西への旅` |
| 関西、中国 | `関西・中国への旅` |

- 初期タイトルは UI / Presentation の Create Form 初期化で生成し、`TravelPlanTitle` に地域表示文字列の生成責務を持たせない。
- ユーザーが入力・編集した後は、Region の変更を理由にタイトルを暗黙に上書きしない。
- 3件以上でも全件を選択順に「・」で連結する。9件を選んだ場合も `TravelPlanTitle` の長さ制約に収まる。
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
- TOP → Create は選択順の `region` query を使う。既知の ID だけを初期化に使用し、重複を取り除く。Create は初期化後の入力を Page ローカル Form が所有する。
- Create / Edit の Form で未保存値を保持し、Query refresh や UI reaction により勝手に上書きしない。
- Plan Card の画像は Plan Domain / HTTP DTO の field には持たせない。既存 `PlaceIllustration` のように **UI / Presentation** に置く。
- 画像割当は Place ID に基づく。登録順の最初の Spot に割当画像がない場合も、後続 Visit の割当済み画像を探す。どれにもなければ default とする。
- `PlaceIllustration.findForPlaceId()` で割当の有無を区別し、Place 一覧は既定画像付きの `forPlaceId()` を使う。画像選択には取得済みの Visit とローカルの割当を使う。
- Designer の SVG 5枚は Spot ID に対応付ける。


## 4. Region / Spot Domain と Destination 保存

Place Kernel が固定9エリアの `Region` と訪問可能な Spot を所有する。Region は安定したコードの `RegionId` を持つ公開 Domain Concept。既存の `Place` と UUID v7 の `PlaceId` は Spot を表し、`Place.regionId` が所在地の広域 Region を指定する。`PlaceId` の利用者である Visit と CostEstimate が Spot の参照を保てるように、Region は別の ID とする。

TravelPlan は1〜9件の重複しない `destinationRegionIds` を選択順に保持する。TravelPlan Kernel は Place Kernel の公開 ID を参照し、Place の取得や保存は既存の Boundary に置く。HTTP の Create / Update と Plan Response は `destination_region_ids`、Place Response は `region_id` を使用する。Client / Server がそれぞれの Zod Schema を所有し、Server は種類・存在・重複を保存前に検証する。

Demo Plan は固定 Seed を直接更新する。直島は四国、京都は関西、北海道・札幌は北海道、金沢は中部、沖縄・那覇は沖縄。既存 Plan / Place の ID と Visit / CostEstimate の関係を維持する。Seed の Highlight と Visit は別々の情報として扱う。

## 5. Region / Spot Seed と Illustration（初期日本限定）

**Region Seed は全国9エリアの固定集合**。将来の細分化を妨げないが、初期機能では階層化しない。

**Spot Seed は既存3件と新規22件の計25件**。関西・中国・四国に14件を配置する。将来の追加を見据え、テストでは全国9エリアのカバレッジ、所属と安定 ID を確認する。

| Region | Spot |
| --- | --- |
| 北海道 | 大通公園、小樽運河 |
| 東北 | 松島・五大堂、弘前城 |
| 関東 | 浅草寺、高徳院（鎌倉大仏） |
| 中部 | 兼六園、河口湖 |
| 関西 | 清水寺、伏見稲荷大社、姫路城、東大寺、大阪城 |
| 中国 | 厳島神社、岡山後楽園、出雲大社、鳥取砂丘、倉敷美観地区 |
| 四国 | 地中美術館、赤かぼちゃ、栗林公園、金刀比羅宮 |
| 九州 | 太宰府天満宮、熊本城 |
| 沖縄 | 首里城 |

- 清水寺、伏見稲荷大社、地中美術館は既存の ID と専用画像を使用する。
- 兼六園、大通公園、首里城、厳島神社、太宰府天満宮はそれぞれ新規の専用画像を使用する。
- 河口湖は `fuji-lake.svg`、赤かぼちゃと松島・五大堂は共通の海辺の風景 `island-sea.svg` を使用する。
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


## 7. PR #89 の受け入れ条件

1. Region の固定カタログ、Spot の所属 Region・Seed、既存 Place List Query の境界を確認する。
2. 複数 Region の Destination と既存5 Demo Plan の移行を、Domain / UseCase / HTTP DTO / Zod / Repository / Store で整合させる。
3. TOP の9 Region 候補から Create Form へ進み、初期タイトルを作り、編集値を保持したまま保存できるようにする。
4. Visit に Spot だけを選べるようにし、Destination 外の Spot も登録できることを確認する。
5. Illustration の割当・Plan Card の自動画像選択・default fallback を実装し、Designer の SVG と連携する。
6. 初期 / 検索 / 空 / 失敗 / 再試行、IME / Keyboard / Focus、SSR / Hydration / SPA Navigation、Budgeting の回帰を検証する。
7. 現行契約は Domain、Transport、Presentation の各 Architecture Specification で参照できる。

Illustration 追加と Domain 実装は作業を分離して並行可能とする。Designer / Developer が同一 Branch を更新する場合は Head SHA、担当ファイル、取り込み順と競合を Coordinator が管理する。**マージはユーザー判断まで行わない。**

## 8. 今回は実装しないもの

- 都道府県・市区町村の階層 Region、Region を Visit にする機能、Spot を Destination にする機能
- Geo polygon / 位置情報 / 地図 API / 外部画像・Place Provider
- Plan 所有の Cover Image field、画像 Upload、ユーザーによる表紙指定
- 機能のためだけに作る汎用 Region/Place Search DSL、Global Store、Migration Framework
- 別テーマの [Module Public Contract Proposal](module-public-contract-and-cross-team-reuse.md) における新しい一般依存規則の採用
