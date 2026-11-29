# Query 再取得と Error Feedback の UI Policy — 設計整理

> **Status: Partially adopted / Remaining proposals（PR #45）; UI-facing CQ Error Projection adopted, public API naming unresolved, implementation pending（2026-11-17）**
>
> PR #45 は再取得 UI の整理、対象 QueryExecution からの再取得、Query / Command の Error Toast と局所 Retry を採用。旅行プラン一覧・場所一覧・詳細には追加指示により右上の共通更新アイコンを設け、詳細の Content と Visit[] を同じ Query から更新する。採用範囲は [現行仕様](../04-presentation-and-ui.md#travelplanner-の再取得-ui) と Agent Rules を参照する。以下は比較・判断の背景を含み、特に §4 の `errorMessage` API、横断同期・競合制御は未採用。
> **大規模アプリにも適用できる Execution の能力と、個人向け TravelPlanner に必要な UI は別々に判断する。**
>
> **2026-11-17 の採用判断:** QueryExecution / CommandExecution の安全な UI 向け Error Object と表示メッセージを、読み取り専用の派生 Reactive State として追加する**機能・意味契約**を採用した。§4 は PR #45 時点の `errorMessage` 旧案、§4.1 は採用した意味・暫定名、§4.2 は**未決の公開命名**を記録する。正式 Architecture Specification・Framework Code・Tests は後続実装で整合させる。README の概念例を将来 API として書き換える必要はない。

## 背景

TravelPlanner は基本的に個人の旅行プランを管理するアプリであり、他者の頻繁な更新、共同編集、常時同期がある前提ではない。
一方、この Repository の CQ Execution / Error architecture はより大規模な利用にも耐えられるよう、意味のある能力を維持したい。

したがって、Nuxt や CQ Execution が提供する実行・再取得のあらゆる経路に対して、各 Page が常時更新・Retry ボタンや Feedback State を先回り実装することはしない。必要性を Vertical Slice ごとに決める。

## 1. Query の再取得 Ownership

**提案する UI 側の原則**

- Query の再実行は、原則として対象の QueryExecution の **refresh()** を呼ぶ。
- Nuxt の **refreshNuxtData()** や **app:data:refresh** による横断的・Page 外からの再取得は TravelPlanner では**原則利用しない**。Nuxt の仕組みそのものを削除したり、Framework 一般で使用禁止にしたりする趣旨ではない。
- 例外が必要なら、発火元、対象 Query key、再取得タイミング、共有 data / error / status / Form に与える影響を文書化する。
- Nuxt AsyncData により同じ key の State は共有され、外部の refresh が技術的に可能なことと、Application がその経路を使用すべきことは区別する。
- **存在する全実行経路への防御を Page ごとに用意する必要はない**。ただし導入済みの経路に必要な振る舞いはテストする。

QueryExecution は Nuxt AsyncData の keyed state、SSR、dedupe、error、status、refresh を引き続き委譲・公開する。CommandExecution の並列 invocation / completion 契約も変更しない。アプリの UI を簡単にする目的で汎用 Execution の意味を弱めない。

## 2. 再取得を必要性で分類する

| 契機 | 現在の個人向け TravelPlanner の方針案 | 将来の拡張 |
| --- | --- | --- |
| 初回画面表示 | 必要な Query を取得 | SSR・cache policy を画面ごとに選択 |
| Command 成功後、表示元の Query が stale | **関連 Query に限り refresh()** | invalidation / Query 間同期の検討 |
| Query 初回失敗で表示データなし | Empty / Error 状態を示す。個別 Retry ボタンは**必須ではない** | 自動 Retry / recovery |
| 常設の「最新の状態を読む」 | 多くの画面で不要候補 | 共有・鮮度要件がある画面で検討 |
| Polling / 背景 refresh | 現状は不要 | リアルタイム要件から設計 |
| refreshNuxtData による横断 refresh | 原則使用しない | 明示した例外として検討 |

**現行の Command → Query synchronization は stale な Query を正しいデータ源から更新する方針であり、全 Command の後に全 Query を再取得する規則ではない。**

### PR #44 の UI 棚卸し候補

- **旅行プラン一覧・Place 一覧:** 初回取得は維持。常設の手動更新ボタンは削除候補。データがない取得失敗時の案内は残すが、各画面の Retry ボタンを必須にしない。
- **旅行プラン詳細:** 初回取得と、Visit Add/Remove 成功後に親の TravelPlan Query を再取得する必要性は明確。その他の手動更新ボタンは再評価する。
- **Create:** Place 初回取得は必要。現在の read-only seed Place に常時 refresh UI は原則不要。一方、Place 初回失敗が入力をブロックする場合は、すでに入力された Form を守るため、ページ全体の Reload より領域限定 Retry の方がよいこともある。
- **Edit:** Plan / Place の初回取得は必要。編集中の Plan 手動 refresh は基本的に不要候補。Find Query の onDataUpdated が未保存 Form を置換することを踏まえ、意図しない再取得経路を増やさない。
- **Visit Widget:** Visit mutation 後の親 Plan refresh と、独立した seed Place の refresh を分離する。Mutation 成功のたびに双方を読む必要はない。
- **Top / Rename:** 常設の再取得と個別 Retry の必要性を同じ判断軸で確認する。

失敗したら必ず「ページをリロードしてください」と指示するルールも設けない。Create / Edit ではリロードで未保存入力を失う。Command 失敗後は Form を保持し再操作を許してよいが、通信断でサーバー側の結果が不明な場合の二重作成・上書きは別問題。必要に応じて server-side idempotency / optimistic concurrency を後日検討する。

## 3. Error / Success Feedback

### Toast を原則とする UI Policy 案

- **Command の成功・失敗:** 個別 invocation Completion に対する watch.onSuccess / watch.onFailure を使い、原則 Toast を表示する。
- **Query の失敗:** watch.onFailure を使った Error Toast を利用できるようにする。Command だけ特殊な Error 用 ref を要求する UI 慣習にはしない。
- **Query 初回取得失敗:** Toast だけでデータのない画面を残すのは避け、Query の isError / hasData から取得失敗を Inline 表示できるようにする。同じ文面を必ず Toast と Inline の両方に出す必要はない。
- **Validation:** Form / Field の Error 表示を基本とし、Application Error Toast と混ぜない。
- **Unexpected Error:** 内部 cause / stack / trace の詳細は Logger 等へ。利用者には UiError の安全な情報のみ通知する。

**SSR か Client かで Inline / Toast を切り替えない。** client-side navigation の初回取得失敗でも表示データがないことはある。SSR / hydration の整合性も守る。

両方の watcher に onFailure が存在するが、同じイベントセマンティクスではない。Query watcher は Error State の変更および immediate initial observation（SSR / hydration の既存 Error）を観測する。Command watcher は各 invocation の失敗 completion を一度通知する。Query failure を Toast に接続する際は hydrate 時の二重通知や、初回データ不在時の Feedback を検証する。

Toast の UI 操作、lifetime、queue / identity / rendering は既存 UI の Toast adapter / client library が所有する。**CQ Execution に toastMessage という State は追加しない。**

### Inline Error と現在の Error Snapshot

現行 PR #44 は watch.onFailure で受け取った UiError.userMessage を Page/Widget の ref に保持し、次の execute / refresh の開始前や onDataUpdated で消去する。この方式を一律 Architecture 違反とする以前の P2 指摘は撤回済みである。

ただし、単に「現在の Execution が失敗状態である」ことを画面に表示するなら、status と error の派生値で足り、Error Feedback 用 ref と clear 処理は不要になる可能性がある。refreshNuxtData を日常的に使わない方針なら、Page 外の自動回復を前提にした onDataUpdated の消去が本当に必要か再評価できる。

一方、「次のユーザー操作まで保持する通知」は Execution Snapshot と異なる UI Lifecycle を持つ。すべての Feedback ref を機械的に禁止しない。

## 4. errorMessage という公開 API の旧案（PR #45 時点の未決議論）

QueryExecution と CommandExecution に **read-only ComputedRef<string | undefined> の errorMessage** を追加する案。
userErrorMessage より短く、画面内の呼び出し方が明瞭になる。

候補セマンティクス:

- **isError が true かつ error が存在する場合**に UiError.from(error).userMessage を表示する。
- errorMessage は error/status の派生値であり、独自の履歴・clear・retry policy は持たない。
- Query は refresh 開始で pending に遷移したら以前の文言を表示しない。
- Command は aggregate pending 中に個別 invocation の failure が届いても isError は false のため表示されないことがある。個別 failure Toast は watch.onFailure が扱う。
- Command の error の存在だけを条件にすると新しい invocation の実行中も以前の Error が残るため、共通の default 契約にはしない。
- Query / Command 両方へ**対称性のためだけに API を強制しない**。Toast 中心なら Command 側の errorMessage は不要となる可能性もある。
- 現行の UiError 変換 ownership は watcher boundary。Execution に派生プロパティを置く場合、変換ロジックの重複・責務の再配置をレビューしてから実装する。

**この候補はまだ Architecture Specification / 実装済み API ではない。**

### 4.1 2026-11-17 採用決定: UI-facing CQ Error Projection（**採用済み方針・未実装**）

[PR #94 の引き継ぎ](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/94#issuecomment-6945401581) と Owner の採用判断により、QueryExecution / CommandExecution が既存の `error` と並んで、UI 向け Error とその表示文言を **read-only Reactive Projection** として公開することを決定した。**2026-11-23に公開名も `uiError` / `uiErrorMessage` に確定した。** 実装は独立した [PR #108](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/108) で進め、`main` への採用反映は当該PRのMergeまで未完了とする。

```ts
readonly uiError: ComputedRef<UiError | undefined>
readonly uiErrorMessage: ComputedRef<string | undefined>
```

**契約の意味（実装時に遵守する）**

- `uiError` は `isError`（現在の aggregate / latest lifecycle が Error）かつ `error` が存在する場合の `UiError.from(error)`。それ以外は `undefined`。既存の `error` に保持する Error の instance・cause / traceability は変更しない。
- `uiErrorMessage` は `uiError.value?.userMessage`。内部 Error message や stack を直接 expose せず、`UiError.from()` が持つ browser-safe な表示文言だけを公開する。
- `uiError` と `uiErrorMessage` は **`computed` で導出する。** 別 `ref` への mirror、独立した履歴 / clear / retry policy、追加の mutable state は持たない。Query / Command の既存 `data / error / status / isPending` と lifecycle をそのまま保持する。
- Query は Nuxt AsyncData の `error` normalization / status をそのまま使う。再取得 Pending 中に前回 Error が残っていても `isError === false` なら投影を表示しない。Error / status の更新順序は変更せず、`watchQueryExecution.onFailure` は従来どおり callback 引数の failure を根拠とする。
- Command は `data / error` を直近に **完了した** invocation の result snapshot、`status / isPending` を aggregate lifecycle とする。未完了 invocation が残る Pending 中は直近 failure snapshot が存在しても `uiError` は `undefined`。**個別 invocation の失敗通知は `watchCommandExecution.onFailure` により1回ずつ維持する。** Completion は Client 側で無効化しない。
- Query / Command とも `clear()` は従来の State reset であり cancellation ではない。derived Error Projection のために未完了 Operation や後続 completion を抑止しない。
- SSR / hydration では Query の Error が Nuxt / H3 の正規化境界を越える。引き継ぐのは既存の `UseCaseErrorPayload` 等の browser-safe 情報に限り、技術的 cause / stack を public payload へ露出しない。新しい Projection が別の Error serialization 経路を作らない。
- Watcher は Toast / Dialog / Focus などの **imperative UI reaction** 用として維持する。Inline な current Error 表示は `uiError` / `uiErrorMessage` を declarative に使用できるが、独立 lifecycle を持つ通知・Form validation の State を一律に禁止しない。
- 旧候補名 `errorMessage` / `userErrorMessage` はこの新契約の公開名としない。`uiErrorMessage` は `UiError.userMessage` の安全な表示値をReactiveに投影する。Query / Command の対称性のために既存の非対称な実行意味を変更しない。

**後続実装と受け入れ条件**

1. `QueryExecution` / `CommandExecution` の公開 Interface と Factory、必要な import を同じ責務で更新する。UI Error の conversion は既存 `UiError.from()` を共有し、`watch...` が行う個別 failure reaction と混同しない。
2. Query の idle / pending / success / error / clear / retry、同一 Key の State Sharing、SSR Error hydration と browser-safe fallback を検証する。reactive projection の型と読み取り専用性も確認する。
3. Command の単一・並列 invocation の out-of-order completion、Pending 中の最新 failure snapshot、最後の completion が Success / Failure の場合、実行中の `clear()` と後続 completion、元 Error instance の保持を検証する。
4. [CQ Execution Specification](../03-cq-usecases-and-execution.md)、[Error Architecture](../06-errors-and-traceability.md)、Agent Framework Rules 等は、実際の実装・テストに合わせて更新する。**この Planned の採用記録だけを、現時点で利用可能な API だと扱わない。**
5. README にこの新 API を説明する文章を追記しない。README の `errorMessage` は独立した Feedback state の簡略化例であり、今後採用する Framework API 名の宣言ではない。README そのものの変更は別の承認フローとする。

### 4.2 公開 API 命名の比較と決定（**2026-11-23 確定**）

**2026-11-17:** Reactive Error Projection の意味契約を採用し、公開名は未決とした。**2026-11-23:** Owner が `uiError` / `uiErrorMessage` を最終名に決定。比較表の未採用候補は歴史的な検討記録として保持し、実装完了を示すものではない。

| 候補 | 評価 | 2026-11-23の判断 |
| --- | --- | --- |
| `uiError` / `userErrorMessage` | PR #94 引継ぎで使った暫定名。安全なメッセージを利用者向けと明示できる一方、2つの公開プロパティの Prefix が異なる | 不採用 |
| `uiError` / `uiErrorMessage` | どちらも Execution の **UI-facing projection** であり同じ Prefix に統一できる。`uiErrorMessage = uiError.value?.userMessage` と表現可能 | **採用（公開名確定）** |
| `userError` / `userErrorMessage`、または Error 型自体を `UserError` に改名 | 名前上の対称性は得られるが、「User が原因の Error」「ユーザー操作の不正」と誤読され得る。内部原因が Server / Network / Unexpected Error でも UI に安全に提示するという現行 `UiError` の役割とズレる | 不採用 |
| `errorMessage` | 短いが、raw Error の technical message と安全な表示用文言の区別が名前からは読み取りづらい | 不採用（PR #45時点の旧案） |

**最終決定は `uiError` / `uiErrorMessage`。** 型名 `UiError` とその `userMessage` は変更しない。`UiError.userMessage` は「ユーザーへ表示してよい安全なメッセージ」、`Execution.uiErrorMessage` は「その表示用文言の Reactive Projection」という別の役割を持つ。

**実装との同期:** Framework Interface / Factory / Tests / 正式Specificationの更新は [PR #108](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/108) に分離する。名前の確定は Query / Commandのfailure / pending / completion / SSR semanticsの変更を意味しない。

## 5. State-driven UI の原則と非目標

- Execution の data / error / status / pending を別 ref へ同じ意味で複製しない。
- Form の未保存入力は Query data とは別の UI purpose-specific state なので保持する。
- Query の onDataUpdated は data synchronization であり、各 refresh 成功の Completion Event ではない。
- Query / Command の watch.onFailure は Toast など imperative UI operation に使える。
- 必要な再取得のみ残し、その操作可否を Page/Widget が所有する。操作を削除したら canRefresh の派生状態や props、再取得中表示も不要か見直す。
- 汎用 invalidate / retry / refresh framework や全 Page 共通 Error Controller を先行実装しない。
- 将来の共同編集・自動更新・競合対応では、必要な Server / UI 契約を Vertical Slice で追加する。

## 6. PR #44 に対する次の確認

1. 現存する refresh() / retry ボタン / canRefresh... / Widget refresh emit を列挙して削減候補を判断する。
2. refreshNuxtData の直接呼出しがないか調べ、例外的使用の取り扱いを確認する。
3. Query/Command とも onFailure -> Error Toast を基本にするか合意する。Query の SSR/hydration と無データ時の Inline を検証する。
4. Edit の Form 上書き、Create/Edit の再読み込み時の入力消失に注意する。
5. （PR #44 / #45 時点の歴史的課題）`errorMessage` API は当時未決だった。2026-11-17 に UI Error Projection の**意味契約**を採用決定したため、現在の判断は §4.1 を参照。公開名は §4.2 のとおり確定。Command concurrency / Query AsyncData のセマンティクスは維持する。

## 関連

- [CQ UseCases and Execution](../03-cq-usecases-and-execution.md)
- [Presentation and UI](../04-presentation-and-ui.md)
- [Form Editing Lifecycle](form-editing-lifecycle.md)
- [Toast Feedback API](toast-feedback-api.md)
- [Query Data Mutation](query-data-mutation.md)
- [PR #44](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/44)
