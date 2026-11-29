> **Document role:** この文書は Architecture の検討履歴・将来候補・未確定事項を保持するための Design Notes です。確定済みの current specification は `docs/architecture/` を参照してください。内容が `docs/architecture/` と重複する場合、current specification 側を人間向けの基準とします。Coding Agent の implementation rule は `AGENTS.md` / `docs/agent/` が Source of Truth です。
>
> 再編期間中は、確定済みの記述も migration safety のため一時的に残る場合があります。移行完了後、履歴として必要な部分と planned topic だけへ縮小します。

# Implementation Notes

この文書は実装済み contract と今後の実装候補を残すための作業メモである。

Architecture Specification へ昇格していない項目を含む。実際の Vertical Slice を通して責務と必要性を確認し、確定したものだけを Architecture Rules / Specification へ反映する。

## Query Execution / SSR / SPA Navigation 調査（PR #72）

[Designer の最終調査報告](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72#issuecomment-6451811047) と [前段の SSR 比較](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/72#issuecomment-6449286822) を記録する。**現行契約**は [CQ UseCases and Execution](architecture/03-cq-usecases-and-execution.md#synchronous-factory-and-asynchronous-query同期-factory-と非同期-query) に集約し、この節は **実測条件・試作結果・採否** を残す。

### 実測条件と境界

- Nuxt **4.6.2** / Node.js **24.22.1**。production build の独立環境で、同じ Plan の取得 API に意図的に **3000ms 遅延**を追加して比較。
- API 応答や localhost 環境による単回測定であり、一般的なパフォーマンス benchmark ではない。
- `await` × `lazy` の 4 通りは **`useAsyncData` を直接呼ぶ比較**。`createQueryExecution` の async 化、または await 可能な QueryExecution Factory の検証ではない。
- 初回 SSR の 3 通りは **現行 QueryExecution 経由**で Overview を一時変更して比較。4 通りの直接比較とは別実験。
- 比較用 Page / Middleware 等は製品コードには残していない。採用済みの `initial` / `lazy` / Error・watcher 契約は変更していない。

### `useAsyncData` 直接比較：4 通り

`server: true`、同じ Plan / 3000ms API 遅延での実測。

| `await` | `lazy` | 呼び出し / await 直後 | SPA 遷移中の表示 | 初回 SSR HTML 応答 |
| --- | --- | --- | --- | ---: |
| なし | `false` | `pending` | 遷移先 + Loading | 3021ms |
| なし | `true` | `idle` | 遷移先 + Loading | 3025ms |
| あり | `false` | `success` | 旧画面を保持 | 3017ms |
| あり | `true` | `idle` | 遷移先 + Loading | 3016ms |

4 通りとも Query の最終状態は success。比較中の browser console warning / error は 0 件。独立コピーの型検査・production build も成功した。`lazy: true` は初回 SPA setup 直後は idle、その後に自動取得が始まり pending となった。`await` なし + `lazy: false` でも遷移先 Loading を確認した。これは [Nuxt 4.6.2 公式の await 説明](https://github.com/nuxt/nuxt/blob/v4.6.2/docs/4.api/2.composables/use-async-data.md#usage) と整合する。

### 現行 QueryExecution 経由：初回 SSR

Overview の Query 設定だけを変え、API に 3000ms の遅延を加えた production 比較。

| `QueryExecution` 初回方針 | 最初の HTML 応答 | 初回取得中の Loading |
| --- | ---: | --- |
| `initial: 'server', lazy: false` | 3095ms | 先行表示なし。取得済み HTML |
| `initial: 'server', lazy: true` | 3006ms | 先行表示なし。取得済み HTML |
| `initial: 'client', lazy: true` | 4ms | HTML 到着・hydration 開始後に Spinner。ただし mismatch を観測 |

`server: true` に対応する `initial: 'server'` では、`lazy` にかかわらず SSR が Query を待った。`server: false` に対応する `initial: 'client'` の比較では Loading を確認したが、**Overview で hydration mismatch を再現**したため採用していない。初回 HTML の早さは、取得済みデータの表示完了の早さを保証しない。

また `initial: 'manual'` + `await execute()` を Home に試した際にも、入力・ボタンの hydration 属性不一致を観測したため撤回した。これは当該試作構成の観測であり、全ての明示実行 / await に共通する欠陥と断定しない。

### 採用判断・次の検討単位

現行の `createQueryExecution` は **同期 Factory** とし、`useAsyncData` を await しない。`initial: 'server'` / `lazy: false` を維持し、`lazy: true` や client-only 取得を一律適用しない。SPA Navigation 時の Loading と、HTML 未到着時の初回 SSR Loading は別の UI / 配信課題として扱う。

今後、直接アクセス直後の Loading を要件とする Page ができたら、`server: false` での SSR / hydration 一致、Loading 用 HTML と native dialog mount の境界、payload / Form 初期化、実データが表示されるまでの UX を **その Page の Vertical Slice** で検証する。SSR Streaming は別の配信設計とし、`lazy` オプションの効果として扱わない。

今回の Designer の公開コード検証は `dd8c802` で **39 ファイル・637 テスト成功**、typecheck / production build 成功。調査用の一時差分を含まないコードに対する結果であり、実験ケースの成功と混ぜない。実測比較の詳細は上記 PR コメントを参照する。

## Refresh / Feedback の整理（PR #45）

PR #44 の事後レビューで、Visit の成功後同期が手動 refresh の pending guard により欠落することが
判明した。Add / Remove 成功後は関連 `planQuery.refresh()` を直接呼び、Nuxt の default dedupe
`cancel` が旧 GET の result を新しい state へ確定しないことを unit と production browser で確認した。
HTTP の強制停止、Server の競合制御、汎用 Queue / revision は追加しない。

P2 の初回 browser 検証は、常設更新 UI を除去する前の最小修正で Add / Remove の両方を実行した。
mutation を Server 到達前、旧 snapshot GET を応答前で独立して保留し、mutation 成功後の
新 GET を表示してから旧 GET を解放しても表示が巻き戻らないことを確認した。回帰テストも
同じ順序を制御する。mock は最新 request の
state 所有だけを再現し、実際の HTTP abort / hydration を再現するものではない。

当初は常設更新ボタンを除去したが、最新の Architect 追補 `ffa096b` に合わせ、Plan 一覧・Place 一覧・詳細に右上の共通更新アイコンを戻した。
同じアイコンを平常時の手動更新と失敗時の再試行に使い、詳細は Content と Visit[] を一度の Plan GET で更新する。
Detail Widget の常設更新と Visit Input の refresh props / emit は追加しない。失敗時の取得 Retry と
保存の再送は保持し、Place Retry は Place Query のみ、Visit 成功後の同期は Plan Query のみとする。
旅行プラン一覧・詳細の desktop 配置、詳細の390px幅での配置、取得中の操作抑止を
production browser で確認した。詳細の手動更新は Plan GET 一回で、Place Query を再実行しない。
最新追補に合わせた Place 一覧でも、Tab によるフォーカス表示、Enter による一回の再取得、
取得中の操作抑止と完了後の復帰を production browser で確認した。
Query / Command の failure は watcher から安全な Error Toast、取得不能状態は state から Inline に
表示する。単なる Error 文言の ref、事前 clear、外部 refresh 想定の `onDataUpdated` 消去は不要になった。
SSR は Inline を描画し、Toast の browser-only guard を維持する。`errorMessage` API は未採用。

production browser で Create / Visit の失敗後の入力保持と再送、保存成功後の Plan GET 失敗を
Query だけの Retry で復旧すること、Edit の Place Retry で未保存 Form が保持されることを確認した。
Edit の PUT を一度失敗させても基本情報と訪問予定は保持され、再送成功後は SPA 遷移した
Detail に最新の内容が表示された。保存は失敗と成功の計二回で、遷移による document 再取得はなかった。
直接 URL の取得失敗では SSR HTML に Inline が含まれ、hydration 後の Error Toast は一件、
余分な Plan GET と hydration warning はなかった。SSR の Toast 抑止は各 Page / Widget のテストでも検証する。

採用済みの方針は [Presentation and UI](architecture/04-presentation-and-ui.md#travelplanner-の再取得-ui)
と `docs/agent/presentation-rules.md` に記載する。以下の PR #44 の節は変更前の履歴である。

## Error Feedback の再試行 lifecycle（PR #44・履歴）

Architect の Error hierarchy 整理 `71d9206` を取り込み、レビュー訂正に従い watcher の
`onFailure → UiError.userMessage → ref` は維持した。Create / Edit の Place 再取得は Page の
`refreshPlaces()` に集約し、対応する feedback を通信開始直前に解除する。
表示を消すための Query.clear() は使用せず、Execution の error / data / status は変更しない。

`onDataUpdated` による同じ Query の feedback 解除は、Nuxt の `app:data:refresh` 等が
Page action を経由せず回復させる場合のために残す。Page action 外の Query 更新による回復もテストする。
Edit の Find / Update 共通表示は最後の failure を表し、次の Find / Update 開始で解除する。
Place の再試行・回復で保存 failure や未保存 Form を消さない。

31 files / 532 tests、型チェック、production build、diff check が通過。
追加した8ケースで Query / Command の再試行中の文言解除、Query.clear 不使用、
Page action 外の Query 回復、別操作の feedback 保持を確認した。
production build の実ブラウザでは Create / Edit の Place 取得へ503を注入し、Retry Request を
保留して前回の文言だけが消えることと未保存入力の保持を確認。Create の失敗・再送から
Detail への移動、Edit の回復後の一括保存と最新 Detail・Toast も確認した。
これらの操作は初回 Document GET 一回の SPA navigation で、Hydration warning はなかった。
503は検証用 proxy による意図的な失敗で、解除後の実サーバーへの再送は成功した。

## TravelPlan / Visit の一括保存（PR #44）

2026-10-25 の設計合意に従い、成立済み `TravelPlan` が `visits` を所有する。
6基本項目の `TravelPlanContent` は維持し、Application `TravelPlanInput` と未保存 Form に
`placeIdsToVisit` を追加した。Create 前は Plan ID を要求しない。Domain factory は全 Visit の親一致と
現行の `(travelPlanId, placeId)` identity による重複禁止を検査し、配列・各 Visit object をコピーする。
Context 共通の実験的 `DomainInvariantError` を継承した `TravelPlanInvariantError` が固有 code と固定診断 message を所有し、重複入力と内部の親不一致を区別する。Repository Error は Context shared の `RepositoryError` 基底型で original cause / trace を共有し、個別の分類は各 Concrete RepositoryError に残す。
不正 response の invariant failure は Repository の InvalidResponse を経由し、入力不備へ誤分類しない。

Create / Edit は一 Command・一 POST / PUT で基本情報と全 Place ID を保存する。
必須 `place_ids_to_visit` は全値置換で、`[]` は全削除。Edit の即時 Visit Command を除去し、
通信しない `TravelPlanVisitInput` が Form へ選択を返す。保存せず離れれば Content / Visit とも Server は不変。
Place Query の失敗・未取得・不明な選択 ID がある間は保存を抑止し、Place の再取得で未保存 Form を破棄しない。
保存成功後は Toast と Detail 遷移。遷移中の再保存は Command の success state で抑止する。

Server は `TravelPlanStore` の同じレコードに Content と Visit を保存し、
全検証と保存用・返却用 clone の完了後、一回の Map.set で確定する。
独立した Relation Map は廃止し、`TravelPlanVisitStore` は同じレコードへの facade とした。
故障注入では返却用 clone の失敗まで含め、Create / Update が保存値を残さないことを確認する。
DB / 汎用 transaction abstraction は追加しない。同一 process の同期保存保証に限定される。

Detail は個別 POST / DELETE と成功 Toast を維持し、Plan Query を refresh する。
`TravelPlan.visits` 以外の Visit Query を表示元として並行保持しない。関係のみを返す既存
`TravelPlanVisitListUseCase` / GET visits は射影用 port として残し、現在の Page では使用しない。
HTTP response は `{ visits: { place_id }[] }` と外側の Plan ID から Domain Visit を構築する。
Find / List / Create / Update / Rename は同じ関係を返す。

古い Edit Form の全体 PUT は他画面の Detail 操作も上書きし得る。現在は version / precondition を
導入しておらず後勝ちで置換する。未保存離脱の確認・DB・複数回訪問の VisitId / 日時も別 scope とする。

実ブラウザでは production build と検証用透過 proxy で次を確認した。

- 複数 Place を選んだ Create は POST 一回。作成前に個別 Visit POST / DELETE はない。
- Edit の追加・削除・未保存離脱では書込なし。再訪しても元の基本情報と Visit を表示する。
- 個別 POST / DELETE を遅延対象にした Edit でも個別 Request は発生しない。全体 PUT を遅延すると
  保存 overlay を表示し、完了まで遷移しない。一回の PUT 完了後に新しい title / Visit の Detail と成功 Toast を表示する。
- 上記 SPA 操作と Detail の個別追加・削除まで Document GET は初回の一回だけ。
  個別操作は201 / 204で、直後に Plan Query を再取得する。独立 Visit GET は発生しない。
- Create / Detail / Edit の直接 URL の SSR HTML に Place / Visit を含む。
  Detail / Edit は直接アクセスでも最新値を表示し、Hydration 後に重複した browser API Request はない。
  browser warning / error log はなかった。

最終検証は `npm test`（30 files / 520 tests）、`npm run typecheck`、`npm run build`、
`git diff --check` が通過。遅延した個別 Add / Remove が Edit から開始されない回帰ケース、
保存成功後の再送抑止、保存失敗時の未保存 Visit 保持と再試行、Place 取得 failure / Retry もテストした。

## TravelPlan Edit 保存後の詳細遷移（PR #44）

2026-10-24 の UX 変更で、Edit の保存成功後は Global Toast を表示して同じ Plan の Detail へ
named route で SPA 遷移する。離脱する Edit Query は refresh せず、Detail が独立した Query で
保存済み data を取得する。Command の success state から遷移中の編集・保存・Visit 操作を抑止する。
Update failure は Edit に留まり、入力と error feedback を保持して再保存できる。
Detail の GET failure は保存成功と区別し、Update を再送せず Detail の Retry で復旧する。

以下の旧実装・検証記録にある「保存後も Edit に留まり refresh」「保存後の GET failure で Form を保持」は
当時の仕様であり、この変更で置き換わった。現在の動作は
[UI Feedback](architecture/04-presentation-and-ui.md) と
[TravelPlan Edit の実装例](architecture/planned/form-editing-lifecycle.md#current-travelplan-verified-example検証済みの実装例) を参照する。

検証は `npm test`（27 files / 478 tests）、`npm run typecheck`、`npm run build`、
`git diff --check` を実行した。Page test では遷移中の二重保存・Visit 操作の抑止、
Update failure 後の再保存、遷移先 Detail の GET failure / Retry を確認した。
production build の実ブラウザでは Detail → Edit → 保存 → Detail の再訪で新しい title / description が
表示され、成功 Toast も遷移先へ継続した。検証用透過 proxy の記録は初回の Document GET 1 回、
Edit の GET、PUT、Detail の GET であり、保存後の Edit refresh と full reload は発生していない。
browser warning / error log はなかった。

## TravelPlan UseCase Error の共通定義（PR #44）

Create / Update / Rename / Find / List の code / message / userMessage を
`TravelPlanUseCaseErrorDefinitions` へ集約した。各 operation の Error class / `from()` は保持し、
原因の分類と instance ごとの cause / traceId を所有する。`XxxUseCaseErrorCode` は各操作が公開する
category の subset として残し、値は共通定義から参照する。
作成・保存・名前変更・詳細取得・一覧取得の failure 文言は区別し、Create の不正 Response は Update / Rename と同じ
`Unexpected` へ分類する。元の Repository / transport failure は cause chain に保持する。
Find / List の不正 Response は既存の `InvalidData` 分類を維持する。

`tests/contexts/TravelPlanWriteErrors.test.ts` の13テストで、不正 Response の分類、
操作別の安全な文言、title validation / 404 / 409 / 503 と cause / trace の保持を確認した。
`tests/contexts/TravelPlanReadErrors.test.ts` の7テストでは、取得系の分類・文言・cause / trace と、
JSON serialization を介して安全な情報だけを UI へ渡すことを確認する。
`npm test` は29 files / 498 tests、`npm run typecheck`、`npm run build`、`git diff --check` は通過した。

## TravelPlanner / ContentForm / HTTP operation（PR #41）

#39 を含む main を取り込み、Context を `TravelPlanner`、Kernel を `TravelPlan` として整理した。
Server は `server/contexts/TravelPlanner/{persistence,seeds,http}/` に移設し、route は薄く維持する。
Schema の Server suffix を除去し、Client / Server の ingress / egress validation は独立させた。
`StoredTravelPlan`、固定5 Seed、process-local Map、defensive copy、trace / cause を維持する。
Support 全体を cross-runtime とみなさず、現在利用する Loggers / TraceId / Strings の runtime contract を明示した。

Domain は `TravelPlanContent` と必須 ID / status の `TravelPlan` に整理した。
`create` は値構築と highlights の配列コピーを所有する。本番用途のない Domain の汎用部分更新 helper は削除した。
`TravelPlanChanges = Partial<Omit<TravelPlan, 'id'>>` は ID 以外の変更候補 field を表す独立した型として残す。
この型は適用 operation・変更権限・runtime validation・省略 / undefined の適用方法を定義しない。
status を含むため、Repository の Content 更新や将来の HTTP Content patch へ直接流用しない。

Create / Edit は `TravelPlanContentForm` / `TravelPlanInput` を共有するが、Page-local instance と CQ lifecycle は共有しない。
Domain Content / Input の description は optional。全 Content 更新は省略 / undefined をいずれも説明なしとし、
Mapper は必ず PUT の description を出力し、値なしを null に写す。値なし専用の追加型や own-property 必須 guard は不要になった。
fake Repository も Content から全値を構成し、ID / status だけを保持して旧説明を残さない。
Form の blank は従来どおり明示 undefined を生成する。Create の内容検証と、Update の title 検証 +
transport Schema の内容検証という役割は維持した。
Rename Form は `copy(source, title)` で元 Form を変更せず新しい Form を返す。raw string を trim / validation しない。

- POST: description omission / null / string を引き続き許可。生成 ID / Draft を201で返す。
- PUT: existing ID の全 Content 置換。description を含む全6項目必須、null / [] は有効。unknown404 / no upsert。
- PATCH: strict title-only Rename。旧 Full Edit body は422。PUT 不正値 / 省略も422で Store 不変。
- Edit は保存後も Edit に留まり Toast / Query refresh。raw URL / SSR guard と legacy302を維持する。

全体置換に version 条件はなく、他操作の変更を上書きする可能性は残る。ETag / If-Match 等は後続課題であり、
DB / auth / dirty guard / shared layout / generic validation framework は追加していない。

追加議題の採用方針は [Architect の判断](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/41#issuecomment-6348645431) と
[Reviewer の返信](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/41#issuecomment-6347862178)、
[Rename Form の訂正後の返信](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/41#issuecomment-6348456074) を参照。
正式な現行仕様は `docs/architecture/`、実装規約は `AGENTS.md` / `docs/agent/` に反映し、一時 handoff は削除した。

後続の検証単位:

- Repository の create / update は今回は分離を維持する。将来の inline edit 等で Content patch object を検討するが、
  現在の strict Rename-only PATCH を先行して一般化しない。
- H3 2 系への移行は対応する Nuxt / Nitro / H3 の組合せを選んだ別 PR で行う。
  現 guard のまま回帰を通した後、API raw-path guard と SSR URL 補正を個別に削除検証する。
  UUID grammar / single-segment / unknown ID の入力契約は維持する。

2026-10-23 の初回公開 head `d0b7cbf` のローカル検証（追加議題適用前、Node 24.12.0）:

- 配置変更 A 単独: 既存337 tests / typecheck passed。
- 最終: `npm test` 25 files / 382 tests、`npm run typecheck`、変更した通常テストの追加 vue-tsc、
  `npm run build`、Python helper 23 tests、`git diff --check` はすべて passed。
- 実 H3 tests: POST omission / null / string、PUT 全6 field presence / null / [] / 日付 / unknown404 / no-upsert / ID保護、
  PATCH 旧 Full Edit 拒否、invalid request の Map 不変、trace / cause / Context log label を確認。
- production Nitro HTTP 43ケース: 上記 operation 契約、直接 SSR、無効 ID / unknown UUID、encoded raw path、legacy302 を確認。
- production browser: SSR List → Create503（入力保持）→ Retry201 → 新 ID の Detail → Edit。
  PUT503（入力保持）→ Retry200 → Toast / GET refresh、description の空入力保存と null 消去、
  Detail / List の再訪と新しい GET、browser back / forward、Top の title-only Rename、legacy直接アクセスを確認。
  proxy 通信記録に SPA flow 中の document reload はなく、SSR hydration の重複 client GET もなかった。
  検証用 proxy 以外に失敗注入コードを追加していない。

2026-10-23 の追加議題適用後のローカル検証（追加議題を反映した差分、Node 24.12.0）:

- `npm test`: 25 files / 378 tests passed。不要になった merge / presence 拒否テストを削除し、
  optional Input の Create、説明ありからの省略 / 明示 undefined / 具体値による全値更新を確認した。
  Repository → Mapper → JSON → 実 H3 → Store → GET の経路で、旧説明が残らないことを検証した。
- `npm run typecheck`、変更した通常テストの追加 `vue-tsc`、`npm run build`、
  `git diff --check` が passed。Python helper は変更対象外のため、この追加差分では再実行していない。
- production Nitro HTTP 10ケース: 説明なしの保存結果、直接 Detail / Edit SSR、HTTP PUT の description
  省略422 / Store 不変、明示 null、title-only PATCH、POST omission / 新 ID / Draft / GET、legacy302を確認した。
- production browser: Top の Rename 入力の前後空白保持と保存時の正規化、成功 Toast、
  Detail → Edit → 説明追加保存 → Detail 再訪 → Edit → 空欄保存 → Detail 再訪を確認した。
  保存後は Edit に留まり、再訪した Detail に新しい説明と消去結果が表示された。警告 / Error log はなかった。
  今回は失敗注入や SPA 通信記録の再収集は行っておらず、上の初回公開時の記録と区別する。

以下の #39 / #37 および旧 Value Semantics の記録は導入時点の履歴で、
現在の HTTP operation / optional description の全値更新はこの節と現行 Architecture を基準とする。
過去の説明中の symbol / import path は現在の名称へ追従させている。

## TravelPlan UUID v7 / Create / List（PR #39）

`TravelPlanId` は branded string を維持し、小文字の canonical UUID v7（version / variant を含む）だけを
受け入れる。`parse` は trim / case normalization を行わず、`demo` 等の alias も受け入れない。
Domain は `uuid` の validation API、server ingress は独立した Zod Schema で同じ契約を検証する。
UUID の発行は server の `TravelPlanStore.create` だけが `uuid.v7()` で行い、読取・mapping・起動時には発行しない。

5件の固定 seed は `shared/demo/TravelPlanDemoIds.ts` の immutable な ID metadata を参照する。
ここには Domain brand / transport schema / mutable state を置かず、server から client Context の schema も import しない。
prototype の module-scope Map と defensive copy を維持するため、作成済みデータは server 再起動で消える。
DB / auth / pagination は今回の対象外である。

### List / Create の boundary

- `TravelPlanRepository.list` → List Query UseCase → `travel-plan:list` QueryExecution → `/travel-plans`。
  `GET /api/travel-plans` は `start_date` 昇順、同日は ID 昇順で返す。UUID の時刻順を表示順には使わない。
- `TravelPlanRepository.create` → Create Command UseCase → CommandExecution → `/travel-plans/new`。
  server は専用の strict request schema で検証してから ID を発行し、`Draft` として保存して201を返す。
  caller の ID / status は拒否する。description の未指定 / 明示 null / 文字列という既存契約を維持する。
- Create Form は ID / status を持たない専用 ViewModel とし、Edit Form と
  `TravelPlanContentFormValidation` の純粋な入力 validation policy を共有する。
  pending / success は Execution から導出し、二重送信防止用の別 flag や Command result の mirror は作らない。
  失敗時は入力を維持して Retry でき、成功時は completion callback が受け取った当該 invocation の ID で Detail へ移動する。

Top の既存 Widget / Rename と Detail / Edit の Query key 分離・保存後の Toast / refresh を維持した。
Top → List、List → Create / Detail、Detail → List の最小限の導線を追加する。
UI は named route params を使い、HTTP path の encoding は `TravelPlanHttpApi.pathFor` に集約する。
旧 `/travel-plan/edit` は固定 Naoshima ID の Edit へ302 redirect する。旧 Page と新 Edit の route name が
衝突しないよう、旧 Page には `travel-plan-legacy-edit` を明示した。

### Route / SSR と検証

不正な Page ID（大文字・旧 `demo` 等）は route validation で404、正しい形式の unknown ID は
従来どおり in-page NotFound / Retry とする。API は不正 ID が400、unknown ID が404。
PR #37 の raw pathname 検証・一度だけの decode・SSR URL 補正は維持し、UUID validation をその後に追加した。
collection endpoint も raw path を検証し、H3 の早期 decode による `%3F` 等の別 URL への alias を拒否する。
CQ Execution 全体の cache / lifecycle semantics は変更していない。

- `npm test`: 23 files / 337 tests。Domain / server / client の ID 契約、実 H3 の List / Create / 同時作成、
  invalid request 時の Map 不変、description presence、DTO validation、Form / Page / Query 分離を含む。
- `npm run typecheck`、変更した通常テストの追加 `vue-tsc`、`npm run build`、`git diff --check` を実行。
- `python3 -B -m unittest discover -s tests/scripts -p 'test_*.py'`: 23 tests。
- production browser: SSR List、Create 失敗時の入力保持と Retry、発行 ID の Detail、List への反映、
  Detail → Edit → 保存 → Detail と browser back / forward を確認した。
  一時 proxy の通信記録で SPA navigation、Edit refresh、再訪時の新しい GET を確認した。
  Application server に失敗注入処理は追加していない。
- production HTTP: List / Create / Detail / Edit の直接 URL、無効 ID・予約文字・unknown ID、旧 URL の302を確認した。

実行環境は Node 24.12.0。依存は `uuid@14.0.3` を固定して追加し、既存依存の一括更新は行っていない。
未保存 Form の破棄確認や共通 Router / Form Lifecycle Framework は保留する。

## TravelPlan Detail / SPA Navigation（PR #37）

以下は PR #37 完了時点の記録。現行の ID grammar / seed / Create・List は上記 PR #39 の項目を参照する。

既存の Detail Widget / ID-based Detail・Edit Page を継続し、最新 main の Toast API と整合させた。
旧 `/travel-plan/edit` は `/travel-plans/demo/edit` への302 redirect として残す。
保存成功は Edit に留まり、setup で取得した `Toast.use()` の API と Edit Query refresh を使う。
Detail / Edit の Query key はそれぞれ `travel-plan:detail:<id>` / `travel-plan:edit:<id>`。
Page key も role / route ID ごとに分け、ID 変更時は別 Page instance として構築する。

### Freshness と URL boundary

インストール済み Nuxt 4.5.2 の AsyncData は、最後の scope subscriber の破棄で entry を
deactivate し、既定の `purgeCachedData=true` により次 tick に data / error を解放する。
通常の SPA 再訪では新しい entry が初回取得を行う。production browser の通信記録でも
Detail → Edit → 保存（PATCH と Edit GET）→ Detail（新しい GET）を確認したため、
Page の強制 clear / 二重 refresh や CQ Execution 全体の semantics 変更は追加していない。
これは現在の Nuxt 設定での検証であり、将来 KeepAlive / cache 設定を変更する際は再検証する。

任意の route ID を受けるようになったため、HTTP / RouterLink の URL segment は encode する。
Nuxt 4.5.2 / H3 1.x ではさらに、decoded path 中の `%3F` が query 区切りとして扱われ、
`demo?other` が `demo` を参照する問題を実 HTTP で確認した。

- `travel-plan-route.server.ts`: router の初期化前に、対象 Page の SSR URL / payload path を
  original encoded request URL に揃える。current request のみに作用する互換性対策。
- `getTravelPlanRouteId`: original raw pathname が単一 ID segment の endpoint に完全一致することを
  確認し、一度だけ decode する。GET / PATCH で同じ処理を使い、複数 segment や不正 encoding を拒否する。
- Domain の ID grammar は狭めない。unknown ID は API 404 → safe な UiError / Retry とし、
  Page 自体は Error UI を含む通常の200応答を返す。空白だけの route ID は Page validation で404になる。

### 検証と残課題

- `npm test`: 21 files / 274 tests。Detail の読み取り専用表示、Query / error 分離、別 ID、Retry、
  reserved ID の実 H3 GET / PATCH での404と demo 不変、不正 raw path の400/404を含む。
- `npm run typecheck`、変更した通常テストの追加 `vue-tsc`、`npm run build`、`git diff --check` を実行。
- `python3 -B -m unittest discover -s tests/scripts -p 'test_*.py'`: 23 tests。
  Bot の main 取込みで exact main / target head / resolved tree と二親履歴を検証する。
- 実 browser: Detail → Edit → 保存 → Detail、成功 Toast、Edit Query refresh、SPA の document reload 不在、
  同じ Query key の取得失敗後の再訪、Retry 復旧、unknown ID から demo への遷移、直接 URL の SSR / hydration、
  旧 URL redirect、予約文字を含む ID の NotFound を確認した。初回 hydration の重複 client GET もなかった。
  一時 proxy で通信を観測・503を注入し、Application server にテスト用失敗処理は加えていない。

独立レビューで URL boundary の問題を発見・修正した。main 取込みの公開は既存 dev Bot の
development operation に限定オプションを追加し、二親 merge commit / 通常 push で行う。
既存の credential boundary / Bot identity / 通常 publication の ancestry guard は維持する。
この経路は差分を伴う main merge を対象とし、空 tree diff の ancestry-only merge は対象外とする。

未保存 Form の確認・Navigation Guard、Server-generated ID / 複数プラン作成、DB / Persistence は
別 Vertical Slice として保留。URL 補正は上流の Nuxt / H3 修正時に削除を検討する。

## CQ Execution Public API（PR #35）

architect の合意に基づき、Execution の `.watch(callbacks)`、Command の `pendingCount`、
`isIdle` / `isPending` / `isSuccess` / `isError` を実装した。検討経緯と不採用案Bは
[CQ Execution Public API](architecture/planned/execution-public-api.md)、現在の契約は
[CQ UseCases and Execution](architecture/03-cq-usecases-and-execution.md) を参照する。

Method は Standalone Watcher への同期委譲とし、UiError / Logger / flush policy を共有する。
Command の件数は data / error / status と単一 snapshot で所有し、旧件数変数は廃止した。
Query の実行中判定は AsyncData.pending をそのまま公開し、更新順序や SSR policy を変えない。

既存を含む250テストで、両入口の通知・stop・scope dispose、SSR Form 同期と hydration 相当の
初期観測、異順・混在 completion、count watcher からの再入を確認した。型専用テストも
`npm run typecheck` から実行し、旧API、Query件数、引数なしwatch、件数の外部書換えを拒否する。
production build の実ブラウザでは、Form validation、保存中の modal Overlay と Tab / Escape
抑止、保存成功後の再取得失敗からの Retry、同文Toastの独立表示とSPA遷移後の維持を確認した。
実際の SSR HTML に Form 入力値が含まれることも確認した。

## HTTP Communication

Infrastructure から Nuxt / ofetch 固有の `$fetch` を直接扱わなくてよいように、HTTP Communication Boundary を用意する。

単なる `$fetch` wrapper ではなく、HTTP 通信前後の transport validation と communication-specific Error normalization を担当する。

```text
Domain / Application Value
→ TravelPlanHttpApi implements TravelPlanRepository
   → TravelPlanMapper
   → endpoint / method / schema selection
→ HttpApiClient
   → Request Schema Validation
   → $fetch
   → Response Schema Validation
→ TravelPlanMapper
→ Domain / Application Value
```

### HttpApiClient

generic な HTTP communication mechanism の Named Abstraction として `HttpApiClient` を実装した。

```text
HttpApiClient
→ $fetch の隠蔽
→ Request validation
→ HTTP request
→ Response validation
→ HTTP / Schema Error normalization
```

候補配置:

```text
app/support/Http/
├─ HttpApiClient.ts
├─ HttpErrors.ts
├─ HttpMethod.ts
├─ HttpStatus.ts
├─ createHttpApiClient.ts
└─ errors/
   ├─ ApiError.ts
   ├─ HttpApiError.ts
   ├─ ApiRequestSchemaContractError.ts
   └─ ApiResponseSchemaContractError.ts
```

`HttpApiClient` 自体は Domain / Application Meaning を持たない technical mechanism とする。

HTTP communication と密接に利用するため `app/support/Http/` が ownership を持つ。`HttpStatus` は意味を持って参照する status の Named Constant Set であり、外部 response の exhaustive type ではない。`HttpApiError.status` は未知の status も保持する `number | undefined` とする。

ただし `ApiError` / API contract validation 等の責務が HTTP 以外にも広がり、独立した API technical boundary が成立した場合は、将来的に `app/support/Api/` を分離することを検討する。

### Configured API Clients

現在は `createHttpApiClient()` が Nuxt の `$fetch` を generic client の transport に適応し、Context Provider がその client で `TravelPlanHttpApi` を構成する。次の configured connection は将来の候補である。

`createHttpApiClient()` は引数を取らず、呼び出すたびに標準 transport を使う新しい `HttpApiClient` instance を構築する。ここでの `create` は dependency を引数として受け取ることではなく、**instance construction** を表す。現在の Factory は current Nuxt app / request から session や cookie を取得して client を構成しない。

接続先ごとの base URL、cookie / session、authentication header、trace header、共通 error contract 等を構成した **configured connection** を別 Concept として表す。

候補:

```text
HttpApiClient
    generic HTTP + Zod + Error normalization mechanism

BackendApiClient
    Backend API 向けに構成された connection

NuxtServerApiClient
    Nuxt / Nitro Server API 向けに構成された connection
```

configured client が current Nuxt / Vue / request scope の情報を使う場合、その Concept への accessor / composition に `useXxx` naming を利用できる。

```ts
const backendApiClient = useBackendApiClient()
const nuxtServerApiClient = useNuxtServerApiClient()
```

概念上は次のように分ける。

```text
HttpApiClient
= generic communication abstraction

createHttpApiClient()
= 現在の application 標準である `$fetch` transport を使った instance construction

useBackendApiClient()
= current Nuxt app / request scope に対応した BackendApiClient の acquisition

useNuxtServerApiClient()
= current Nuxt app / request scope に対応した NuxtServerApiClient の acquisition
```

この区別は instance を新しく作るか再利用するかではなく、operation が current runtime / provider / request scope に適応するかにある。`useXxx()` は同一 instance の返却を保証しない。例えばこの Repository の `useXxxUseCase()` も provider-scoped dependency を取得した後、UseCase instance を新しく構築する。将来の `useBackendApiClient()` / `useNuxtServerApiClient()` も、必要な scope の情報を使って毎回 client を構築してよい。

認証の有無だけを理由に `AuthenticatedHttpApiClient` のような別 Client を作ることは default にしない。

認証情報が Backend API connection の contract の一部であるなら、`BackendApiClient` の composition で扱う。

一方で public / authenticated API が base URL、credential policy、CSRF、error envelope、retry policy 等まで異なる独立した boundary である場合は、別 connection concept を検討する。

### SSR / credential forwarding

現在の `createHttpApiClient()` は `$fetch` へ body / method を渡すだけで、SSR 中に browser から受け取った cookie を引き継がない。backend API や Nuxt Server API で session が必要になった場合は、接続先と実行場所に応じた configured transport / accessor を設計する。その時点で必要な configuration interface を追加し、現在の Factory へ先回りして引数を増やさない。

Nuxt 内部 API へ SSR 中に request context を引き継ぐ場合は `useRequestFetch()` 等を候補とする。外部 backend API へは incoming headers を一括転送せず、その接続先へ渡してよい cookie / session / authorization / trace metadata のみを明示的に選ぶ。browser から外部 backend API へ直接 cookie を送る設計なら、`credentials`、backend 側の CORS、cookie 属性も合わせて決める。SSR の API 応答で session cookie を更新するなら、`Set-Cookie` を browser へどう返すかも別途設計する。

configured client は current request / Nuxt app に対応する scope で構成し、request ごとの credential を module-scope の共有 instance に保持しない。

```text
Nuxt / request-aware composition
→ 必要な cookie / session / auth / trace information を取得
→ explicit policy に従って HttpApiClient を configure
→ HttpApiClient は与えられた HTTP configuration を利用
```

credential の取得や session の意味解釈は `HttpApiClient` 自体の責務にしない。

参考: [Nuxt Data Fetching](https://nuxt.com/docs/4.x/getting-started/data-fetching)（SSR の cookie / header 転送と `Set-Cookie`）、[MDN Request.credentials](https://developer.mozilla.org/en-US/docs/Web/API/Request/credentials)（browser の credential 送信）。

### Request / Response Schema

Request / Response Schema は `HttpApiClient` が所有しない。

各 Context Infrastructure が transport contract として Schema を定義し、通信時に必要な Schema を API Client へ渡す。

```text
何を validation するか
→ Context Infrastructure / Transport Schema

いつ validation するか
→ HttpApiClient
```

例:

```ts
const response = await httpClient.request(
  `/api/travel-plans/${id}`,
  {
    method: HttpMethod.Patch,
    body: request,
    requestSchema: TravelPlanRenameRequestSchema,
    responseSchema: TravelPlanResponseSchema,
  },
)
```

`requestSchema` は現在 request body を対象とする。Request validation は HTTP request より前に行い、Schema violation 時には request を送信しない。Zod transform / coercion の output を実際の body として送信する。

Response は external value として受け取り、Response Schema が指定されている場合は transport boundary で parse する。

現在の Request / Response Schema は同期 schema なので、両方の validation に `.parse()` を使用する。将来 async refinement / async transform を採用する場合は、該当する validation を `await schema.parseAsync(...)` に変更する必要がある。schema の性質が変わった時点で validation execution strategy を見直し、現在は async 対応を先行実装しない。[Zod の公式説明](https://zod.dev/basics)も参照。

その場合も Request validation は送信前、Response validation は値を返す前に完了させる。失敗時は現在と同じく `ZodError` のみを対応する technical Error へ変換し、それ以外の throw / rejection は元の値を保持する。

Schema が指定されていない場合に Domain / Application type を Client が推測しない。

Sort / Pagination 等の実装を通して必要になった場合は、body だけでなく query / path parameter の validation ownership も具体的な usage から検討する。
headers / query を渡す必要が生じた場合は `HttpApiRequestOptions` に公開し、`HttpApiTransport` と provider の transport 実装まで同時に通す。現在は利用する operation がないため追加しない。

### API Schema DSL / null・undefined Boundary

Zod の上に API Contract 用の薄い DSL / vocabulary を設けることを検討する。独自 Validation Framework や Zod の置き換えを目的にせず、Transport Boundary で繰り返す contract semantics に名前を与える。

初期検討では `undefined = property absent / unspecified` も候補にしていたが、現在の Planned Value Semantics では property presence と value を別の軸として扱う。

```text
property absence
→ 項目自体が存在しない

present + undefined
→ UI / Presentation / Application / Domain 内部の explicit no value

present + null
→ Transport の explicit no value

[]
→ explicit empty collection

''
→ 主に UI Form input の空入力 representation
```

JSON が `undefined` を値として表現できないことを理由に、内部の `present + undefined` と property absence を同一視しない。Request Mapper が presence を保ったまま `present + null` 等の Transport representation へ変換する。

`undefined` / `null` / empty value の変換は Boundary と Contract の意味に基づいて行い、validation と normalization / conversion の responsibility は概念上分ける。

候補となる vocabulary:

```text
Required
├─ requiredValue
├─ requiredArray
└─ requiredObject

Optional
├─ optionalValue
├─ optionalArray
└─ optionalObject

Boolean
├─ booleanValue
└─ ternaryBoolean

Normalization
├─ null → undefined
├─ undefined → null
├─ empty string → undefined
└─ empty string → null
```

`nullableValue` / `optionalNullableValue`、non-empty collection、PATCH / Update semantics 等は concrete API Contract が必要になった時点で追加を検討する。

過去の partial PATCH / Update 検証では、`property absence = unchanged`、内部の `present + undefined = no value を適用する意図`、Transport の `present + null = explicit no value` と整理している。`null` 自体を clear command と定義せず、既存値へ explicit no value を適用した結果として clear になると考える。

Request / Response がほぼ同じ shape で Response にだけ field が追加される場合の `response-only`、Request にだけ存在する `request-only` も検討対象とする。ただしこれは value presence ではなく Contract Role なので、Zod の `.extend()` 等の composition で十分かを先に確認する。

DSL の public API を先に網羅的に設計しない。

```text
Concrete Transport Schema
→ 繰り返す Contract Pattern
→ Named Concept
→ Reusable Vocabulary
```

の順で、TravelPlan を含む実際の Vertical Slice から抽出する。

大規模な Client / Server evolution も考慮し、Contract の意味を厳密にすることと、Contract の進化に対して許容範囲を持たせることを分けて設計する。たとえば known field の semantics は厳密に保ちつつ、Response への additive field をどこまで許容するかは compatibility policy として別途策定する。

### TravelPlan 基本情報編集による Value Semantics の検証

この節は当初の PATCH-based Full Edit の検証記録である。現在の PUT 全値置換と optional description は
[PR #41 の記録](#travelplanner--contentform--http-operationpr-41) を参照する。

`/travel-plan/edit` は既存 `/` の Rename とは別の編集ページ。`TravelPlanUpdateUseCase` は
「編集可能な基本情報を保存する」操作として title / destination / startDate / endDate /
highlights を必須とし、id は対象指定として別に受け取り、status は編集しない。
`TravelPlanInput`、Domain の `TravelPlanContent`、`TravelPlanContentForm`、
Transport Schema はそれぞれの boundary が所有する。title は既存 `TravelPlanTitle`
invariant に従うが、description / destination / highlights へ共通 trim は行わない。

description は「旅程の補足説明」。Application / Domain は `description?: string | undefined`
として、absence / present + undefined / concrete string を区別する。Mapper は own property
が存在する場合だけ description を作り、Request の undefined を null に、Response の
null を undefined に変換する。Response absence は Domain でも absence のまま保持する。
Form はどちらの未入力状態でも `description: ''` を構築する。画面の保存は全編集項目を
対象にするため、空入力は必ず present + undefined に写す。highlights の全削除は [] を保存する。

```text
FindUseCase → QueryExecution.data → watchQueryExecution.onDataUpdated(data)
→ TravelPlanContentForm.fromPlan(data) → reactive Form
→ TravelPlanContentForm.toInput → CommandExecution → UpdateUseCase
→ Repository.update → Request Mapper → HttpApiClient（Request Schema parse）
→ JSON / HTTP → Server ingress Schema → property presence に基づく保存
→ Response Schema parse → Response Mapper
→ watchCommandExecution.onSuccess → findQuery.refresh()
```

Page は `ref(TravelPlanContentForm.fromPlan(findQuery.data.value))` で local な Form を生成し、
初回取得前から常時表示する。Form の存在は編集元 data の取得成功を意味しない。SSR / hydration を含む
取得 data の反映は `onDataUpdated(data)` で行う。`fromPlan(plan: TravelPlan | undefined)` は
optional source を Form representation へ正規化し、`undefined` なら `new()` に委譲して blank Form を
返す。blank Form の生成は編集元 data の取得成功や Save availability を意味しない。
取得失敗時に保持中の Form を blank へ戻す用途には使わない。
このページでの再取得は保存後とボタン操作に限り、
取得 data の更新を観測して Form を置き換える。編集中の自動再取得は導入しない。
Command 成功時に Global Toast で「保存しました。」を表示して
`refreshPlan()` から Query を refresh し、Query watcher が受け取った data から Form を
構築し直す。保存から再取得が終わるまで入力を disable し、再取得失敗時は Form を保持する。
初回取得失敗時も blank Form を表示したまま failure feedback / 再取得導線を維持し、
次の再取得成功時に取得 data で Form を置き換える。専用の破棄操作と `canDiscard` は設けず、
ページ離脱で local Form の lifecycle を終える。保存開始時と再取得開始時に前回の Page-local
error feedback を解除する。成功 Toast は利用者が閉じるまで SPA navigation を含めて保持する。

PR #25 では、初回取得前・取得失敗中・refresh pending / failure 中の入力と保存も停止する
TravelPlan Edit 固有の UX policy を実装した。`QueryExecution.hasData` は `data !== undefined` による
current snapshot の存在であり、`isSuccess`（最新 lifecycle の success）とは別の意味を持つ。
retained data がある refresh pending では `hasData=true` / `isSuccess=false`、failure / clear により
data が undefined になれば `hasData=false`。null / false / 0 / 空文字も存在する Output として扱う。

Page は `formDataReady = isSuccess && hasData`、`canEdit = formDataReady && !isSaving`、
`canSave = canEdit && TravelPlanContentForm.isValid(form)` を computed で導出する。
fieldset は `!canEdit`、保存ボタンと handler の入口は同じ `canSave` を使い、
invalid Form は取得成功後に修正できる。再取得は `isBusy` だけで抑止し、Form validity に連動させない。
Update success 後の GET failure では保存成功 feedback と retained Form を保持し、
取得失敗の feedback / 再取得導線で Query だけを復旧する。これは lost update / 競合防止の保証ではない。

content validity の公開 API は `TravelPlanContentForm.isValid(form)`、複数 field の検証の実体は
`TravelPlanContentFormValidation` に薄く委譲する。Validation は Create / Edit に共通する入力 field の構造だけを受け取り、
runtime cycle を作らない。実在する年月日の検査は `DateTimes.isValidYmd`、日付順序と他 field の規則は
Presentation Validation、non-mutating な日付交換は `TravelPlanContentForm.orderDates`、
両 date input の `change` で適用する timing は Page が所有する。
取得・判定・保存変換には暗黙の swap を入れず、逆転した取得値もそのまま表示する。

Query watcher は data が success status より先に更新される場合があるため、
`onDataUpdated` の Form 反映に `isSuccess` / `canSave` guard を加えない。
pure conversion / input adjustment は Form companion が所有し、この slice に reactive Presenter は追加しない。
dirty / baseline / provenance の別 state、未保存入力の自動 refresh 保護、server-side version check も追加しない。
具体条件と今後の設計候補は [Form Editing Lifecycle](architecture/planned/form-editing-lifecycle.md) に整理する。

overview は `travel-plan:overview:<id>`、edit は `travel-plan:edit:<id>` を Query key とする。
同じ resource を取得しても、overview の failure / pending 等を edit の Form 初期化へ
持ち込まない。edit のページ入場時には独立した取得 lifecycle で現在値を読み込む。

以下は PUT 導入前の履歴。現在は上記 #41 の PUT / Rename-only PATCH に分離済み。
旧共有 `PATCH /api/travel-plans/:id` の Server Schema は title 必須、他項目 optional として
既存 `{ plan_title }` only request を受理する。省略項目は保存値を維持し、description の null
と highlights の [] は own property の存在を見て適用する。Server Schema は Client Schema
を import しない。保存先は従来の in-memory store で、process restart によりリセットされる。
ingress validation failure は endpoint 全体の `INVALID_TRAVEL_PLAN_PATCH_REQUEST` を返す。
title-only Rename 以外の不正な destination / dates / description / highlights も同じ契約で扱う。
この slice は Planned Value Semantics の検証であり、Schema DSL を共通規約として確定しない。

実行可能な検証:

```bash
npm test
npm run typecheck
npm run build
./node_modules/.bin/tsc --ignoreConfig --strict --exactOptionalPropertyTypes --noEmit --skipLibCheck tests/types/TravelPlanInput.typecheck.ts
```

`tests/contexts/TravelPlanUpdateFlow.test.ts` は localhost の一時 H3 HTTP server と実際の JSON
serialization を使い、Response absence、description の維持 / 値なし / whitespace を含む文字列、
空 highlights、既存 Rename、保存後の再取得まで検証する。Nuxt AsyncData 部分だけは test double
とし、Execution / Form / watcher / UseCase / Repository / Mapper / HttpApiClient と実際の
Server handler を接続する。422 の response error code と、拒否後の保存値維持も確認する。
`tests/ui/TravelPlanPages.test.ts` は Vue Test Utils と happy-dom で実際の overview / edit page
および Button を操作する。Nuxt AsyncData の test double は key ごとに state を保持し、
same key では data / error / status を共有する。初期 Query data の undefined から blank Form を
構築・表示し、取得中の表示と入力の disable、成功 data による Form 置換を検証する。
初回取得失敗でも Form と復旧導線を保持し、再取得成功で Form を置き換えることを確認する。
保存成功後の再取得失敗 → Form 保持・failure feedback / 再取得導線の維持 → 再取得 attempt
開始時の feedback 解除 → Form 置換も検証する。専用の破棄ボタンが存在しないこと、
overview failure の分離、Rename 後の edit 入場時の取得も確認する。
Repository は test double とし、HTTP 自体は上記 HTTP Vertical Slice test が検証する。
PR #25 では、初回 idle / pending / failure と refresh pending / failure の入力・保存停止、
直接 submit の guard、invalid Form の修正、Command pending 中の二重送信抑止、Command failure 後の再保存、
保存成功と GET failure の区別、両日付の input → change による pure swap も検証した。
`tests/ui/createQueryExecution.test.ts` は実 factory と AsyncData test double で `hasData` の状態遷移と
hydration 相当の初期 snapshot / falsy Output を確認し、Form / DateTimes の境界条件は
`tests/contexts/TravelPlanPresentation.test.ts` / `tests/support/DateTimes.test.ts` が検証する。
実 Nuxt browser E2E による SSR / hydration / focus の検証は未実施で、これらの自動テストとは区別する。

### HTTP Errors

HTTP / API Boundary の technical failure は、native `Error` を基底とする `ApiError` hierarchy で扱う。

```text
Error
└─ ApiError
   ├─ HttpApiError
   ├─ ApiRequestSchemaContractError
   └─ ApiResponseSchemaContractError
```

`ApiError` は Application-defined Error ではなく、API Boundary 由来の domain-agnostic technical failure をまとめて識別するための abstraction とする。

したがって `ApiError` 自体は `AppError` を継承しない。Context Infrastructure が technical failure を解釈した時点で、Concrete Infrastructure Error へ意味変換し、Application-defined Error として `AppError` hierarchy に入る。

`HttpApiError` は HTTP / `$fetch` execution 自体の failure を表す。現実装は `status` と `cause` を保持する。

ofetch の concrete `FetchError` を Context Infrastructure へ直接露出させず、original Error は `cause` として保持する。

`ApiRequestSchemaContractError` は送信予定の transport data が API Request Schema contract に違反したことを表し、request は実行されていない。

`ApiResponseSchemaContractError` は取得した response が API Response Schema contract に違反したことを表す。HTTP request 自体は成功している可能性があるため `HttpApiError` と区別する。

Schema violation の本質は HTTP failure ではなく API contract violation であるため、Schema Error 名には `Http` ではなく `Api` を用いる。

どちらも original `ZodError` を `cause` として保持する。

HTTP Client は Domain / Application Meaning を判断しない。

TravelPlan Infrastructure では例えば次のように解釈する。

```text
HttpApiError(status = HttpStatus.NotFound)
→ TravelPlanRepositoryError.NotFound

HttpApiError(status = HttpStatus.Conflict)
→ TravelPlanRepositoryError.Conflict

ApiResponseSchemaContractError
→ TravelPlanRepositoryError.InvalidResponse

ApiRequestSchemaContractError
→ TravelPlanRepositoryError.InvalidRequest

HttpApiError(status = HttpStatus.UnprocessableEntity)
→ TravelPlanRepositoryError.InvalidRequest
```

全体は既存 Error Architecture に従う。

```text
HTTP Error
→ Repository / Infrastructure Error
→ UseCase Error
→ UiError
```

UiError 直前までは original cause chain を維持する。

## Context-specific APIs

TravelPlan Vertical Slice では、Context Infrastructure の API Concept が Repository port を直接実装する。

TravelPlan の候補:

```text
TravelPlanHttpApi implements TravelPlanRepository
TravelPlanNuxtServerApi（将来候補）
```

Domain-first naming を維持し、`HttpTravelPlanApi` のように technical keyword を先頭へ置かない。

IDE で `TravelPlan` を検索したときに関連 declaration を発見しやすくする。

```text
TravelPlanRepository
TravelPlanHttpApi
TravelPlanNuxtServerApi
TravelPlanMapper
TravelPlanResponseSchema
TravelPlanFindUseCase
```

### TravelPlanHttpApi

`TravelPlanHttpApi` は `TravelPlanRepository` を直接実装する。余分な `TravelPlanHttpRepository` 層は作らない。

```text
TravelPlanHttpApi
→ endpoint
→ HTTP method
→ Request / Response Schema
→ Repository semantics
→ Transport DTO / Domain mapping
→ Repository Error interpretation
→ HttpApiClient の利用
```

`TravelPlanMapper` は検証済み DTO と Domain value の mapping を所有する。Request / Response Schema の parse は `HttpApiClient` に一元化する。

### TravelPlanNuxtServerApi

Nuxt Server API を使う実装サンプルを追加する場合、`TravelPlanNuxtServerApi` を候補とする。

```text
TravelPlanNuxtServerApi
→ Nuxt / Nitro Server endpoint

NuxtServerApiClient
→ Nuxt Server API 向け configured connection

HttpApiClient
→ generic HTTP mechanism
```

`TravelPlanHttpApi` / `TravelPlanNuxtServerApi` を両方導入するのは、それぞれが実際に異なる communication boundary を表す場合に限る。

## Sample Application Expansion

Page / Feature を増やし、実際の Vertical Slice を通して Architecture を検証する。

候補:

```text
List
Detail
Edit
Create

Sort
Pagination
Search / Filter

Modal
Dialog

複数 Query の composition
Command 後の related Query refresh

Form editing lifecycle
loading / error / empty state
```

特に Sort / Pagination / Modal 等を追加し、CQ Execution と Presentation responsibility が複雑になった場合でも Architecture が自然に維持できるか確認する。

Architecture Framework を先に大量実装せず、具体的な UI / Application Operation から必要な mechanism を抽出する。

## Query / Command Execution Identity

QueryExecution の key は Query State の identity として扱う。

```text
same key
→ same logical Query contract
→ same Query State / cache identity
→ State sharing の意図を持つ
```

同じ key を共有する caller 間では、Query の意味、返す data contract、query execution function、および `deep` 等の shared state に影響する設定が整合している必要がある。別の input による独立した結果や、異なる Query semantics / data contract を扱う場合は別 key とする。

UseCase と input が同じでも、Page / UI scope が異なれば同じ Reactive State を共有したいとは限らない。したがって、UseCase identity や input から key を暗黙生成せず、`createQueryExecution` の caller が毎回 explicit に指定する。

```text
UseCase
→ Query key を知らない

createQueryExecution caller
→ State sharing の意図と logical Query contract を key として明示する

QueryExecution
→ 実際に使用している key を identity として保持する
```

`QueryExecution.key` は readonly の public contract として現在の resolved key を公開する。debugging / inspection では Execution 自身から参照し、watcher callback へ key metadata を追加すること自体は目的にしない。

CommandExecution には Query と同じ意味の key を導入しない。Command の各 invocation は独立した Application Operation であり、Query のような cache / State sharing identity を持たない。

複数 invocation を内部で識別する必要がある場合は、monotonic な `invocationSequence` / `invocationId` 等を利用する。

```text
CommandExecution
├─ invocation 1
├─ invocation 2
└─ invocation 3
```

これは debugging / completion correlation のための identity であり、旧来の `revision` のような latest-only control として扱わない。

```text
invocation identity
→ completion の識別

× 先行 invocation の無効化
× latest-only 判定
× completion suppression
```

内部 identity は concrete な DevTools / Observability requirement が出るまでは public API に追加しない。

## Execution Logging / Error Trace Design

> Draft: architecture discussion を通して現時点の初回実装方針を整理したもの。実装を通して必要性が確認できた場合のみ追加の public contract / mechanism を導入する。

Logging は Error semantics の変換とは分離し、**Error をその場で別の State / Response / result へ受け止める terminal boundary** を主な Error observation point とする。

```text
Repository catch
→ technical failure を Repository Error へ意味変換
→ original cause を保持
→ 原則 log しない

UseCase catch
→ lower-level Error を UseCase Error へ意味変換
→ original cause を保持
→ 原則 log しない

CQ Execution
→ UseCase failure を Reactive Execution State へ受け止める
→ terminal boundary として Error を観測する

UseCase direct caller
→ caller 自身が try / catch
→ caller が Error を処理して伝播を終える場合は terminal boundary として Error を観測する

watchQueryExecution / watchCommandExecution
→ imperative UI reaction の発火を debug log
→ Error trace 自体は重複出力しない
```

Repository / UseCase の catch は Logging point ではなく Error meaning conversion point として扱う。同じ failure を layer ごとに繰り返し出力せず、cause chain を保持したまま terminal boundary で観測できる形を優先する。

terminal boundary は **どこが observation ownership を持つか**を表し、必ず `error` level / full trace で出力することを意味しない。Expected failure と Contract violation / Unexpected failure では severity / trace detail を分ける余地がある。現時点では generic な Error severity classifier を先行実装しない。

### ExecutionLogger

CQ Execution 固有の logging policy / vocabulary は Architecture 側の `ExecutionLogger` が所有する案を第一候補とする。

```text
createQueryExecution
createCommandExecution
watchQueryExecution
watchCommandExecution
        ↓
framework/.../ExecutionLogger
        ↓
support/Loggers
```

責務は次のように分ける。

```text
ExecutionLogger
→ Query / Command Execution の何を logging event とするか
→ debug / error 等の level
→ key / internal invocationId / UseCase 等の Execution identity
→ event title / metadata vocabulary

support/Loggers
→ 実際の出力 mechanism
→ server / client ごとの sink / enablement
→ Error / stack / cause chain の formatting
```

`createQueryExecution` / `createCommandExecution` が generic な `Loggers.error(...)` の message / metadata policy を直接組み立てるのではなく、次の concept-owned API を利用する。初回は少数の必須入力を位置引数で受け取り、logging の引数を包むだけの named failure interface は導入しない。

```ts
ExecutionLogger.queryFailed(
  error,
  useCase,
  key,
)

ExecutionLogger.commandFailed(
  error,
  useCase,
  invocationId,
)
```

`ExecutionLogger` の public operation は **best-effort / no-throw** とする。Logging failure によって original Error が置き換わったり、Command completion / pending semantics が壊れたりしてはならない。

```text
Logging failure
× original Error replacement
× completion suppression
× pending lifecycle change
× Query / Command result change
```

現時点では Logger interface / DI mechanism を先に一般化しない。まず concrete な Execution logging vocabulary を Vertical Slice で検証する。

### Terminal Boundary

CQ Execution を利用する場合、UseCase が throw した Error を Execution State へ吸収する地点を terminal boundary とみなす。

Query と Command では Error identity の扱いが異なる。

```text
QueryUseCase throws original Error
→ createQueryExecution catches
→ createExecutionError(original Error)
→ Nuxt / H3 Execution Error を生成
   cause → original Error
→ 生成した wrapper Error を log
→ 同じ wrapper Error を throw
→ Nuxt AsyncData.error

CommandUseCase throws Error
→ createCommandExecution catches
→ Error instance を log
→ 同じ Error instance を failure completion / error snapshot へ保持

CommandUseCase throws non-Error
→ native Error で wrap
   cause → original thrown value
→ wrapper Error を log
→ 同じ wrapper Error を failure completion / error snapshot へ保持
```

Query の trusted full trace に Nuxt / H3 wrapper も含めるため、original Error を先に log せず、`createExecutionError(error)` で wrapper を生成してから、その wrapper を log して同じ instance を throw する。

Query は SSR で実行される場合もあるため、Execution failure logging は client-only にしない。runtime-specific な sink / enablement や `runtime: server | client` 等の共通 metadata は、可能な限り低レベル Logging mechanism 側で扱う。

UseCase は Execution を経由せず直接呼び出してもよい。その場合は caller が `try / catch` を所有し、そこで Error を別の result / response / UI reaction へ受け止めて伝播を終えるなら、その caller が terminal boundary となる。

```ts
try {
  return await planUpdateUseCase.execute(input)
} catch (error) {
  // terminal boundary として同じ Error trace format で出力する
  // caller-specific な failure handling
}
```

したがって Error trace format は CQ Execution 専用にせず、direct UseCase call でも再利用できる generic Logging mechanism とする。

### Error Trace

Error は message / stack を抽出した別 object に変換せず、**Error instance 自体を Logger へ渡す**。

```text
Nuxt / H3 Execution Error
  cause → UseCaseError
    cause → RepositoryError
      cause → ApiError
        cause → native / transport Error
```

trusted full trace では wrapper を含む実際の cause chain を最後まで追えることを優先する。Application Error だけへ整形して Execution boundary を隠さない。

`support/Loggers` は Error の `cause` chain を辿り、各 Error を人間が追いやすい形式で出力する。非 Error の cause、stack 不在、深すぎる chain、循環参照等を安全に扱う必要がある。

1 failure の trace は1つの formatted text / payload にまとめ、**1 sink call** で出力する。concurrent execution 中に複数 Error block が別 failure と混ざらないようにする。

現時点では専用の `ErrorTraceFormatter` abstraction は作らず、formatting が独立 responsibility として十分に育った場合に抽出を検討する。

Error block の display name は debugging 用途として `error.constructor.name` / `Error.name` を利用する。取得できない場合は generic な fallback display name を使用する。これは永続的な machine-readable Error identity としては扱わず、将来 stable Error code 等が必要になった場合は別 concept として検討する。

`Error.message` は trusted diagnostic / logging 向けの Error summary として利用する。User-facing message は Presentation で `UiError` へ変換する責務と分離する。

production client 向けの Error ごとの diagnostic summary として `safeMessage` 相当を共通 Error contract へ追加する案は、初回実装では見送る。具体的な consumer が現れた時点で、値の ownership、安全性保証、`UiError.userMessage` との差を含めて改めて設計する。

想定 format（development client の full trace 例）:

```text
Command execution failed
boundary: CommandExecution
useCase: TravelPlanUpdateUseCase
invocationId: 7
runtime: client

[TravelPlanUpdateUseCaseError]
Failed to update travel plan
    at TravelPlanUpdateUseCase.execute (...)
    at async executeCommand (...)

[TravelPlanRepositoryError]
Failed to persist travel plan
    at TravelPlanHttpApi.update (...)
    at async TravelPlanUpdateUseCase.execute (...)

[HttpApiError]
PATCH /api/travel-plans/123 failed with status 409
    at HttpApiClient.request (...)
    at async TravelPlanHttpApi.update (...)
```

各 Error block 内では message と最初の stack frame の間に空行を入れず、Error block 同士を1行空ける。native `error.stack` に含まれる先頭の `ErrorName: message` と title / message が重複する場合は、stack frame 部分だけを利用する等の整形を検討する。

Query の trusted full trace では Nuxt / H3 wrapper も表示対象に含める。

```text
Query execution failed
boundary: QueryExecution
useCase: TravelPlanFindUseCase
key: travel-plan:detail:123
runtime: server

[H3Error]
Query execution failed
    at createExecutionError (...)
    at executeQuery (...)

[TravelPlanFindUseCaseError]
Failed to find travel plan
    at TravelPlanFindUseCase.execute (...)
    at async executeQuery (...)
```

Execution を通さない direct call でも Error block 以下は同じ format とする。

```text
UseCase execution failed
boundary: SomeServerHandler
useCase: TravelPlanUpdateUseCase
runtime: server

[TravelPlanUpdateUseCaseError]
Failed to update travel plan
    at TravelPlanUpdateUseCase.execute (...)
    at async SomeServerHandler (...)
```

### Disclosure / Sink Policy

full trace の formatting と、どの runtime / sink にどこまで開示するかは別 responsibility とする。

初回実装の enablement policy は次とする。

```text
server（development / production）
→ error / debug とも初回から既定で有効
→ trusted server console / sink
→ terminal failure は full trace、watcher reaction は debug event を出力する

development client
→ 初回から既定で有効
→ browser console
→ debugging 用 full trace を出力する

production client
→ この設計の Logger による browser console logging は初回から無効
```

server の既定有効には、production SSR で発火する `query.watch.dataUpdated` / `query.watch.failure` 等の watcher reaction も含む。初回は `Loggers.error()` / `Loggers.debug()` に同じ runtime enablement policy を適用し、production server の debug だけを無効にする level 別 policy は導入しない。watcher reaction は event / metadata のみであり、Error trace を再出力しない。

初回実装では、この enablement を切り替える generic configuration mechanism は先行して追加しない。必要性が確認された場合に sink / environment ごとの configuration を導入する。

production build でも client の `console.*` は自動的に安全化されるとは限らず、browser console に出力した内容は利用者の DevTools から参照できる。したがって production client では、**この設計で導入する Logger による browser console 出力**を無効とする。Nuxt や third-party code を含む application 全体の `console.*` を抑止する意味ではない。

`safe metadata` は **production client / external sink へ出力する場合の disclosure upper bound** を意味し、production client で常に出力する情報を意味しない。

Execution identity や Error metadata も、存在するだけで browser-safe とはみなさない。raw Query key は任意の ID 等を含み得るため、native `message` / `cause` / `stack` と同様に無条件で production client / external sink へ渡さない。

将来 production client observability が concrete requirement になった場合は、browser console へ直接出力するのではなく、Sentry 等の dedicated telemetry / Observability integration を別 Vertical Slice として設計する。その sink に送る metadata は explicit whitelist とする。

その telemetry を導入するまでは、production client のみで発生して server boundary へ到達しない failure は運用側へ自動収集されない。この制約は初回実装の scope として受け入れる。

### Execution Identity / Watcher Logging

Query failure では `QueryExecution.key` を debugging / correlation の識別情報として利用できる。ただし Query key 自体の disclosure safety は保証しない。

Command では Query のような State-sharing key は導入せず、concurrent invocation の correlation が必要な internal logging point では monotonic な `invocationId` / `invocationSequence` を利用する。

```text
Query key
→ Query State / cache / sharing identity

Command invocationId
→ one invocation の internal correlation identity
→ latest-only control ではない
```

初回実装では `invocationId` を public CommandExecution contract へ追加しない。public completion / watcher callback / `execute()` return に露出させるのは、UI / caller が個別 invocation identity を直接必要とする concrete requirement が出た時点で、scope / uniqueness / delivery path と合わせて再設計する。

per-Execution の連番である場合、異なる CommandExecution instance 間では同じ `invocationId` が存在し得る。system-wide unique identity とは扱わない。

Watcher logging は Error observation point ではなく、Presentation reaction が実際に発火したことを確認する debug event とする。

```text
query.watch.dataUpdated
query.watch.failure

command.watch.success
command.watch.failure
```

Watcher では同じ full stack trace を再出力しない。初回実装では public completion contract を logging のために広げず、Command watcher と individual invocation の厳密な correlation は concrete requirement が出るまで要求しない。

### Additional Candidates

実装を進めながら、必要性が確認できたものから次を検討する。

```text
Execution start / success debug log
durationMs

HTTP request / response / failure
traceId / errorId correlation

structured logging
production client telemetry
Observability provider integration
```

Input / Output / HTTP body 等は credential や personal data を含む可能性があるため、debug convenience のために無条件で logging metadata へ載せない。

### Remaining Questions

初回実装を通して次を確認する。

1. Application Operation の識別 metadata は `useCase` が適切か、それともより generic な `operation` がよいか。
2. terminal boundary の metadata 名は `boundary` が適切か。値は `CommandExecution` / `QueryExecution` / direct caller 名で十分か。
3. Expected failure / Unexpected failure の severity policy を Named Concept として抽出する必要があるか。
4. Error ごとの disclosure-safe diagnostic summary が具体的に必要になった場合、`safeMessage` 相当をどの Error hierarchy が所有するか。
5. UI / caller が individual Command invocation identity を直接必要とする場合、`invocationId` の scope / uniqueness / public delivery path をどう設計するか。

### Initial Implementation

初回実装では `app/framework/cq-execution/shared/ExecutionLogger.ts` が CQ vocabulary、既存の `app/support/Logging/Loggers.ts` が出力と汎用 formatting を所有する。

terminal failure は `error`、watcher callback 呼び出し直前の dispatch は `debug` とする。Expected failure の分類は追加せず、callback dispatch log は callback の成功完了を保証しない。Command watcher は event と boundary だけを記録し、individual invocation との厳密な相関情報は加えない。内部 invocation 連番は `clear()` でも reset しない。

server（development / production）と development client は error / debug とも既定で有効、production client は formatting 前に終了する。production SSR の watcher reaction も debug event として記録する。Nuxt の compile-time runtime / development flags を優先し、plain runtime では browser の存在で判断する。client の development 判定ができない場合は出力を無効にする。generic configuration / Logger DI は導入しない。

cause chain は再帰せずに辿り、循環を検出する。64 entries を超える場合は打ち切りを明記する。non-Error cause、stack 不在、取得できない diagnostic property は fallback で扱う。Error block 間は1行空け、標準的な stack header の name / message 重複を除去する。

direct caller は CQ Logger を介さず、同じ Error trace format を利用できる。

```ts
Loggers.error(error, {
  title: 'UseCase execution failed',
  metadata: { boundary: 'SomeServerHandler', useCase: 'TravelPlanRenameUseCase' },
})
```

既存の `Loggers.error(error)` 呼び出しも対応し、server terminal log は同じ format で出力する。Query では log と throw に同じ wrapper を使用し、Command では Error identity、non-Error cause preservation、重複実行の各 completion を保持する。

## UI Feedback (Loading / Global Toast)

### Implementation and ownership

- `app/ui/components/Button.vue` / `ButtonVariant.ts`: `App` prefix を外した共通 button。
  既存の type / busy / disabled / variant / slot / click / submit と visual style を維持し、
  Pages / TravelPlanCard / CSS / 文書の参照を更新する。無関係な Component は rename しない。
- `app/ui/components/LoadingOverlay.vue`: `active` / `fullScreen` / `label` と default slot。
  active は Execution.isPending から導出する。Local は slot を inert にし、必要な場合だけ focus を
  status へ移動して解除時に復元する。領域外へ移った利用者の focus は奪わない。
  Full-screen は native modal dialog / top layer により pointer / keyboard / focus を止め、
  Tab / Escape を抑止し、CSS `:has(dialog[open])` で document scroll を止める。
  画面全体の独自 Store / manager は追加しない。inactive / unmount で UI blocking を解除する。
- TravelPlan Edit: 保存中は Full-screen、retained data の再取得中は Form の Local Overlay。
  初回取得は Inline 表示、既存の `canEdit` / `canSave` / disabled fieldset / 直接 submit guard を維持する。
  Overview は初回 Skeleton、取得済みカードの refresh 中は Local Overlay とする。
- `app/ui/support/feedback/Toast.ts` / `createToastAdapter.ts` と
  `app/plugins/toast.client.ts`: UI feedback の薄い API と browser composition root。
  Library 自身が browser の body に通知を描画し、Page をまたぐ rendering lifetime を持つ。
  Library が identity / timer / rendering を所有し、自前の ToastStore / Host / reactive notification state は
  作らない。SSR の未登録は stateless no-op、新しい browser app の初期化と app unmount で以前の通知を終了する。
  `createToastAdapter` は `.client` plugin が app 初期化時に一度だけ呼ぶ。既存 library state の終了、
  `app.use` による初期化、`app.onUnmount` への cleanup 登録を伴う browser-only factory として
  JSDoc に責務を明記する。`Toast.use()` から呼び直さない。
- `Toast` interface / companion object は同名とし、Page setup で `Toast.use()` を取得する。
  completion callback は取得済み API を使い、callback 内で inject しない。登録済みなら SSR / client とも
  current app の adapter 自体を返す。未登録は `inject(key, undefined)` で正常な SSR warning を抑え、
  SSR だけ stateless no-op、client では構成不備を表す native `Error` を投げる。旧名 alias は残さない。
- Rename / Update の `watchCommandExecution.onSuccess` から固定の成功 message を通知する。
  Update 後の refresh failure でも成功 Toast を保持し、Query の Error / Retry UI は継続する。
  Error API は `UiError.userMessage` だけを受け渡し、internal Error detail を表示しない。

### Library evaluation and current policy (2026-10-13)

現在は第一候補の `vue3-toastify` 0.2.9 を採用する。Vue peer dependency は `>=3.2.0` で、
Nuxt plugin の案内がある。MIT、追加の runtime dependency はなく、`.client` plugin で初期化する。
`clearOnUrlChange: false` / `autoClose: false` / `closeOnClick: false` / `multiple: true` /
`newestOnTop: true` / `closeButton: true` / `pauseOnHover: true` / `pauseOnFocusLoss: true` /
`dangerouslyHTMLString: false` を設定する。`limit` は指定しない。

表示件数の制限を設けず、全通知を表示対象として新しい通知を上へ追加する。
件数制限による Queue 待機、既存通知の押し出し、独自の重複排除・件数管理は導入しない。
文言から固定の toastId を作らず、発生ごとの identity を library に生成させる。
2 回送信して成功したら同じ文言でも 2 件通知し、それぞれ個別に閉じられる。
標準は × を押すまで表示する。通知ごとの finite な `autoClose` 指定は最低 15 秒とし、
Hover で CSS timer を停止する。画面を占有しすぎる等の UX 問題が実際に生じた時点で再検討する。

通知が viewport を超えて積み上がる場合も古い通知へ直接到達できるよう、library の `style` に
`maxHeight: calc(100dvh - 2em)` / `overflowY: auto` / `overscrollBehavior: contain` を設定する。
高さだけを viewport 内に収め、通知領域の縦スクロールで全件の閲覧・個別 Close を可能にする。
通知件数・identity・新しい順の並びは library が引き続き所有する。

初期評価では、`vue3-toastify` 0.2.9 に同じ tick で 5 件追加すると `limit: 3` を超えて 5 件表示される
不具合を再現した。その時点では件数上限を要件としていたため、`vue-toastflow` 1.3.0 を採用した。
また初期実装では未読通知の蓄積を抑えるため重複抑制を有効にしたが、操作ごとの完了が分からなくなる
ため無効へ変更した。現在の方針は件数制限自体を設けないため、limit の不具合は採用判断の制約にならない。
当初の第一候補へ戻し、`vue-toastflow` / `toastflow-core` と root の ToastContainer は削除した。

確認した一次資料:

- [vue3-toastify Container Props](https://vue3-toastify.js-bridge.com/api/container.html)
- [vue3-toastify Nuxt](https://vue3-toastify.js-bridge.com/usage/nuxt.html)
- npm 公開 package `vue3-toastify@0.2.9` の source / 型と、library の実体を使うテスト

### Verification boundary

- `tests/ui/Button.test.ts`: variants / CSS class、busy / disabled、native click / submit、busy 解除。
- `tests/ui/LoadingOverlay.test.ts`: Local / Full-screen / active、inert、focus 移動と復元、
  領域外の focus 維持、ARIA / label、Tab / cancel 抑止、範囲変更 / unmount の解除。
- `tests/ui/Toast.test.ts`: client 未登録の native Error、登録済み adapter の同一性、app 間の登録分離。
- `tests/ui/ToastAdapter.test.ts`: `Toast.register / use` を通した実 library の Success / safe Error / manual Close /
  標準の無期限表示 / 最低 15 秒の CSS timer / Hover pause / 同一 tick の 10 件全件表示 / 新しい順 /
  同じ Success / Error を 2 回通知した場合の独立 identity / 個別 Close / 同文言の 5 件全件表示 /
  2 回の Command execution → watcher → 2 件の Toast /
  Vue Router の SPA navigation / 新しい browser app の初期化 / app unmount。
  happy-dom は CSS animation を実行しないため、timer 設定・play state と animation 終了 event の接続を検証する。
- `tests/ui/ToastSsr.test.ts`: DOM のない複数 SSR app で warning なしの no-op と safe Overlay rendering、
  登録済み adapter の同一性、request 間の登録分離。browser library を import したら失敗する mock を置く。
  Vitest projects の `define` で `import.meta.server` を SSR は `true`、他の unit / UI は `false` にし、
  Node / happy-dom の有無だけで runtime 分岐を推測しない。
- `tests/types/Toast.typecheck.ts`: `Toast` 型と取得 API、factory の戻り値、通知 options、`UiError` の入力契約。
- Toast API / Provider 契約変更後の Production build でも、両 Page の SSR 応答と hydration 後の保存を確認した。
  同じ文言の通知 2 件は独立した identity を持ち、Overview → Edit → Overview の SPA navigation 後も残る。
  Edit の保存成功と個別 Close も動作し、確認した browser で console warning / error は発生していない。
- `tests/ui/TravelPlanPages.test.ts`: 実 Page / Component と Execution / watcher の接続、
  保存中 Overlay、直接 submit guard、成功通知と Query refresh failure / recovery の区別。
  Nuxt AsyncData と Repository は test double。既存の HTTP integration test と区別する。
- 初期実装の Production build を Chrome で manual verification。localhost proxy だけで API 応答を遅らせ、
  保存中の native modal、Tab / Escape 抑止、document scroll lock、背面 hit-testing を確認した。
  SSR HTML には Toast container がなく、hydration 後の input / 保存操作が機能することも確認した。
  保存成功後の GET を自動 Retry 分も含めて 503 にした場合、成功 Toast と Query Error / Retry が
  共存し、Save が停止することを確認した。
  Retry 成功による Save 復旧、Edit → Overview の SPA navigation 後の成功 Toast 継続表示、
  Close Button での終了、Overview の Local Overlay 中のカード inert / 領域外の操作可能性も確認した。
  Repository の Server handler には検証用 delay を追加しない。
  この初期確認は `vue-toastflow` 採用時のものであり、現在の library への切り替え後の browser 検証とは区別する。
- 現在の `vue3-toastify` 採用版の Production build も Chrome で手動確認した。
  Edit の 5 回の保存に対して同じ文言の通知が 5 件残り、DOM の identity がすべて独立し、
  最新の通知から順に並ぶことを確認した。SPA navigation 後も 5 件を保持し、Close Button の
  退場アニメーション後に通知が消えること、full reload で通知が復元されないことも確認した。
  SSR / hydration 後の保存操作が機能し、確認した画面で console warning / error は発生していない。
- PR #29 の review で指摘された画面外の通知への到達性を修正し、2026-10-15 に Production build を
  Chrome で手動確認した。1280×720 の viewport で実際に 12 回保存し、12 件すべてを保持したまま
  通知領域の高さが 688px（内容の高さは 968px）に収まることを確認した。通知領域をスクロールすると
  scrollTop が 280px になり、最古の Close Button が viewport 内へ入る。その Button をクリックすると
  最古の 1 件だけが消え、残り 11 件の identity を維持した。390×640 の viewport でも領域の高さは
  608px となり、全件を縦スクロールできる範囲に保持した。console warning / error は発生していない。
  これらの layout / hit-testing / 実スクロールの検証は happy-dom の DOM 存在確認とは区別する。

自動の Nuxt browser E2E suite、screen reader による読み上げ、Safari / Firefox / mobile browser は未検証。
Page 破棄後の Command completion 通知保証、Modal flow / invocation identity、送信中の reload / outcome
recovery は PR #27 の Planned な論点として残し、Execution semantics / watcher lifetime は変更しない。

## Support

`app/support/` は Domain / Context / UI purpose / Architecture 固有の意味に依存しない
技術的・値レベルの operation を所有する。
**複数の concrete usage が成立してから抽出する、という条件は設けない。**
semantics が明確で、命名により caller の可読性・discoverability が高まり、
自然に再利用可能で abstraction cost が小さければ初回から抽出してよい。
一方、初回からの抽出を義務とはせず、巨大な generic utility collection の先行実装を目的にしない。

具体例:

```text
Strings.toUndefinedIfEmpty(value)
→ 空文字を undefined に変換するだけ。空白は保持する。
TravelPlanContentForm.toInput(form)
→ description の空文字を「値なし」と解釈し、この操作を選択する。

DateTimes.isValidYmd(date)
→ 年月日の実在性を検査する。
TravelPlanContentFormValidation.isValid(form)
→ Form 入力条件と日付の順序を判断する。
```

Support は「どう処理するか」、caller は「どこに使いどう意味付けるか」を所有する。
単に使い回せそうという理由で特定 Form / Context の policy を `support/` に逃がさない。
generic な String / Object / Number / DateTime / Zod helper 等が候補になり得るが、
`Forms` のような巨大 Utility Namespace を先行作成する理由にはならない。

確定基準は [Structure and Ownership](architecture/01-structure-and-ownership.md) と
[Agent Architecture Rules](agent/architecture-rules.md) を参照する。

## Context Integration

Context 同士を直接依存させることを基本形にはせず、dependency の意味に応じて接続方法を選ぶ。

```text
UI 上で複数 Context の State を組み合わせる
→ Presentation で複数 Execution を compose

Application Operation の成立に他 Context の能力が同期的に必要
→ Consumer-owned Port / Adapter

Operation 完了後に他 Context が独立して反応する
→ Application / Domain Event

logging / tracing / metrics 等の Observability
→ technical observation point / Adapter
```

Context 間通信を一律に UI composition や Event へ寄せない。特に synchronous dependency を Event request / response で擬似 RPC 化しない。

Auth は Authentication / Session / Authorization を一括して同じ接続方法にせず、少なくとも次を分けて検討する。

```text
UI visibility
→ Presentation で Auth / permission State を compose

current actor / Application authorization
→ UseCase が必要とする narrow Port / Policy を通す

Server-side enforcement
→ Server が authoritative に保証する
```

Observability については Domain / Application UseCase から Monitoring provider を直接呼ぶ形を基本にせず、HTTP boundary、UseCase / Execution lifecycle、Application Event 等の既存 boundary を observation point として利用する。

## Additional Contexts

### Analytics Context

Marketing / Product Analytics を扱う Context。

候補:

```text
Analytics
├─ Marketing Analytics
├─ Event Tracking
└─ Product Usage Tracking
```

page view や application event を Domain / Application vocabulary から analytics provider へ適応する構造を検討する。

vendor API を UI から直接呼ぶ形にはしない。

### Observability Context

Sentry を含む application observability を扱う Context。

`Notification Context` とはしない。Sentry はユーザー向け Notification ではなく Error Reporting / Observability concern である。

候補:

```text
Observability
├─ Error Reporting
│  └─ Sentry
├─ Tracing
├─ Performance Monitoring
├─ Metrics
└─ Session Replay
```

Sentry だけに concept を固定せず、必要なら OpenTelemetry 等も検討できる boundary とする。

technical logging mechanism 自体をすべて Observability Context へ移すとは限らない。

```text
support/Logging
→ generic Logger mechanism

Observability Context
→ 何を観測し、どの observability service へ接続するか
```

### Auth Context

Authentication / Session 等を扱う Context。

候補:

```text
Auth
├─ Authentication
├─ Session
└─ Authorization-related Application Operations
```

Auth を単なる token utility として `support/` へ置かず、Application Meaning を持つ場合は独立 Context として扱う。

## Implementation Policy

これらを generic Architecture Framework として一括実装しない。

```text
1. concrete responsibility を発見する
2. natural owner を決める
3. 必要なら Named Concept として抽出する
4. Architecture rule として安定したものだけを Documentation へ反映する
```

実際の Vertical Slice を増やしながら設計を検証する。

## Error変換 Decorator の全面適用（PR #109 の後続）

#109 の代表 Slice で Nuxt / Vitest / Nitro の標準 Method Decorator lowering と型制約・Error semantics を検証した後、TravelPlanner の既存14 CQ UseCase と5 HTTP Adapter（16 operation）へ機械的な Error 変換を拡張する。Budgeting の独立 Read Port は Repository に統合せず、`BudgetQueryError` の既存分類・cause・traceId を維持したまま `ReadPortError` / `ReadPortErrorTranslation` を利用する。既存の Validation・正常値・HTTP 契約・Concrete converter・CQ Execution は変更しない。正式契約は [Errors and Traceability](architecture/06-errors-and-traceability.md) を参照。統合後の実行検証は PR の固定 SHA に対する報告で確認する。
