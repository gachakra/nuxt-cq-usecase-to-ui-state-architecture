# Optional Return Date & Concept-oriented Formatter Refactoring

## Goal

帰着日（現行の `endDate`）を未定のまま旅行プランを作成・編集・保存できるようにする。あわせて UI Support の Formatter を Concept-first に分類し、Currency の表示実装を UI の利用側から隠蔽する。帰着日の任意化を優先し、Budgeting UI 分割、Michi Nuxt の名称変更、検索 API、Place Image / Plan Cover、汎用 Validation Message、Highlight 入力はこの Task の対象外。

## 1. Formatter — 確定した要求

現行 `app/ui/support/formatters/` を処理形式別の共通箱にしない。Concept を先に分類する。

```text
app/ui/support/
├─ currency/
│  └─ formatters/
│     ├─ CurrencyFormatter.ts
│     └─ JpyCurrencyFormatter.ts
└─ date/
   ├─ useTodayYmd.ts
   └─ formatters/
      ├─ TokyoYmdFormatter.ts
      └─ UtcMonthDayFormatter.ts
```

- 移動後の import / tests / 文書を同期。旧 path に parallel implementation / 互換 barrel を残さない。既存の日付表示、東京の暦日と UTC の暦日解釈を維持し、`app/support/DateTime/DateTimes.ts` の汎用変換・計算責務と混同しない。
- `CurrencyFormatter.format(amount: number): string` を UI-facing な薄い Facade とする。具体的な `JpyCurrencyFormatter` の選択は内部で行い、Page / Component 等は原則 CurrencyFormatter を利用する。現行 JPY formatter の Intl 設定・表示結果（負数・0・桁区切りを含む）を保持する。具体 Formatter の単体テストは直接参照可。
- これは通貨の表示方針の差替え点であり、Money / CurrencyCode の JPY-only domain contract や換算を変更しない。今後の複数通貨・locale・DI の実装を先取りしない。固定設定を SSR request 間の mutable user state にしない。
- Concept-first を UI Support の標準分類とする。必要な directory のみ作り、既存の無関係な support 全体を再編しない。

## 2. 帰着日の任意化 — 確定した要求

- 出発日は必須。帰着日は空欄で作成・保存できる。Edit では既存帰着日を消去して保存でき、再取得 / reload でも未定。未定から日付確定への変更も可能。
- 帰着日を指定したときだけ実在日と開始日以降の順序を検証する。出発日の実在性は常に検証する。既存 Form の両日付が有効な逆順入力時の swap は維持し、空欄で swap しない。直接 API の逆順は拒否し、自動 swap を Server に漏らさない。
- Create / Edit / Detail / List / TOP の表示・保存契約を揃える。未定は空の time / datetime、undefined、null、Invalid Date を表示しない。取得前と取得済みの帰着日未定を区別し、date range は既存 UI の意味・アクセシビリティに自然に適応する。
- Domain / Application input / HTTP DTO / Store / Form の表現は同一にする必要がない。全置換 PUT の未定と field omission を混同しない。既存 title-only PATCH は変更不要。

### 設計判断（確定方針と残る論点）

A. 内部値なし: Domain Content / Application input で `endDate: string | undefined`（required key、値なし）、Form は native date input の `''`。Transport と Server Store では `end_date: string | null`（required key）を候補とし、mapper で相互変換する。Create / PUT / GET / List / Find / BudgetOverview 等の全レスポンスで明示 null を保持する。旧日付付き payload との互換性を保ち、欠落・空文字・不正日付の扱いは既存の strict schema / 全置換方針と照合する。Create の省略を許す別案が必要なら理由と contract を提示する。採択前に現行 formal owner と型・fixture を確認する。

B. TOP Preview（ユーザー確定方針）: 帰着日未定は終了済みを意味しない。出発日が過去・当日・未来のいずれでも、帰着日未定 Plan を TOP preview の表示対象に含める。帰着日指定済みの Plan は従来どおり帰着日が today 以降なら対象とし、today より前なら除外する。出発日が today 以前の未定 Plan は期間中の可能性があるため、現在の ongoing 側に含め、未来出発の未定 Plan は upcoming 側に含める。ただし実際に旅行中であることを断定しない。未定を startDate と同値に偽装せず、仮の帰着日を保存しない。既存の最大3件と ongoing 優先は維持し、未定・確定帰着日の混在時の並び順と tie-break は Coordinator が提案する。表示対象への包含は最大3件を超えて必ず表示するという意味ではない。検索の server-side 化は別 Task。

C. 表示文言: 帰着日欄は任意であることを明示し、取得済み未定の表示は「未定」等、既存日本語 UI との一貫性を検討する。既存の日付あり表示は維持。文言・表示規則を具体化して受け入れ条件に反映する。

### D. TravelPlanTemporalStatus への移行（ユーザー確定方針）

- 現行の Draft / Ready は正式登録済み Plan の状態として廃止し、`TravelPlanTemporalStatus`（Upcoming / Ongoing / Past）を導入する。TemporalStatus は startDate / optional endDate / 基準日から導出する。B の TOP 判定と同じ意味にする。日付単位の境界は inclusive、現行 Tokyo 暦日を維持する。実際の旅行の進行とは別概念。
- DB / Server Store に TemporalStatus を保存しない。旧 `status` / `StoredTravelPlanStatus` / DTO / seed / mapper / nested Budget response / tests の参照を全て調査し、不要な Draft / Ready の契約を除去する。status の代わりに仮の値を永続化しない。HTTP contract に派生値を含める必要性、導出関数の配置、基準日の受け渡し、SSR/hydration と日付変更時の更新契約を提案し、実装と正式仕様を整合させる。
- 現行の一覧 Card / Detail の status label を期間分類へ置き換え、既存の表示枠・TOP構成・最大3件を維持する。TOP と各表示で分類を重複実装しない。具体的文言（期間中 / 今後 / 過去 等）は C と整合する。
- 独立した CreationDraft、PreparationStatus / ProgressStatus、TravelJourney / Recording、期間別一覧そのものは先行実装しない。

### E. Nested Status の試験導入・Archive 定義（追加ユーザー判断）

- 今回は親 Concept 名の短縮を行わず、TravelPlanStatus / TravelPlanTemporalStatus / TravelPlanArchiveStatus を維持する。Module の文脈を利用した命名の横断的な再検討は [Planned Proposal](../architecture/planned/module-context-and-concept-naming.md) へ分離する。既存の命名・Shared VO の Owner は変更しない。
- 方法 C を採用する。独立した Named Concept をそれぞれの file に置き、上位の `TravelPlanStatus` はそれらを集約する。配置は `domain/statuses/{TravelPlanStatus,TravelPlanTemporalStatus,TravelPlanArchiveStatus}.ts` を第一案とし、現行 filesystem rules と照合する。旧 Draft / Ready の status 値・型・永続化契約は廃止するが、名称 TravelPlanStatus は新しい集約 Object として再利用する。
- `TravelPlanStatus.Temporal.Upcoming / Ongoing / Past` と `TravelPlanStatus.Temporal.from(plan, today)` を実利用する。Temporal の判定責務は独立した TravelPlanTemporalStatus が所有する。基準日は明示入力し、内部で現在時刻や Vue/Nuxt reactive API を暗黙取得しない。UI で既存期間判定を置き換え、集約 Object に判定を再実装しない。
- `TravelPlanStatus.Archive.Unarchived / Archived` を第一候補とする（Active と Ongoing の混同を避ける名称。異論があれば理由と代替案を提示）。Archive は今回、独立した Constant Set / Literal Union Type と集約 Object への組込み・型検証のみ。アプリの Archive 状態表示・保存・Filter・Command / Restore・API・Store field は実装しない。小規模な先行定義を許容するのは複数の意味軸による Nested 構成を実証するためであり、汎用 status framework を先行実装する許可ではない。
- 実データがない Archive の判定は作らない。全軸を返す `TravelPlanStatus.from(plan, today)` は Archive の実データが揃う後続 Task で検討し、仮の Unarchived を返す等の偽の snapshot を作らない。必要な個別 from は独立 Concept に置く。
- 個別の Literal Union Type は同名 Named Concept と対応させ、from 等の function が union に混入しない構成を選ぶ（値のみの内部 as const set から型を導出する等）。TypeScript namespace、巨大 barrel、汎用 registry、generic machinery は不要。Runtime の参照同一性、実際の type narrowing、IDE discoverability を確認する。
- Status / Enum / 意味のある Named Constant Set は Concept 全体と各値に複数行 JSDoc を付ける。意味、適用条件、境界、他軸との違い等を説明し、文字列の読み替えだけにしない。特に Ongoing は帰着日未定時の扱いと実際の旅行中を保証しないこと、Archive は非削除と復元可能性を記述する。正式な規則は [Coding Rules](../agent/coding-rules.md#12-named-constant-sets) に追記済み。既存全体へのコメントのみの一括変更は不要。

### 後続課題（今回の実装対象外）

- 日程の重複を禁止しない。同時期に地域別の Plan を作成する利用を許容する。将来は期間が重複する Plan があることを非阻害的な注釈で知らせ、該当 Plan の一覧・リンクを表示する案を検討する。重複判定の boundary、帰着日未定の場合の不確実性、表示タイミングは未決。現段階で警告・重複制約を実装しない。
- 期間別一覧・独立 CreationDraft・準備状態と進行状態・TravelJourney（予定と実績）・移動記録・Archive / Restore の実機能・Visibility と Auth の責務境界については [Planned: TravelPlan の期間分類・CreationDraft・TravelJourney](../architecture/planned/travel-plan-lifecycle-and-journey.md) と inventory に記録済み。今回は実装しない。

## 3. Impact / implementation

開始時に current main / PR head を取得し、AGENTS.md、関連 Formal Owner、現行 code / tests を照合する。列挙は起点であり閉じた file list ではない。
- TravelPlanContent / TravelPlan / TravelPlanInput / TravelPlanUpdateInput / UseCase validation と既存 Decorator、Form companion / validation / DetailOverview。
- Client と Server の Create / Update / Response / Find / List schema、TravelPlanMapper、StoredTravelPlan / TravelPlanStore / server handlers、seed / fixtures、Visit / BudgetOverview の nested Plan response と BudgetMapper / BudgetSchemas。全 `endDate` / `end_date` 利用を検索し、参照・比較・ソート・変換・SSR を確認する。
- Home preview、TravelPlanListCard、Create/Edit/Detail/List/Budget の date 表示・保存可否・日付 input、UI Support と tests。現在の Execution data / status / pending に基づく宣言的 UI、watcher の命令的反応、Form state ownership を維持する。
- 旧 TravelPlanStatus / StoredTravelPlanStatus と全 status 参照、Domain / DTO / Server / seed / fixtures / nested response、既存 Card / Detail の label を確認し、D の TemporalStatus へ移行する。Execution status や別 Domain の status には変更を加えない。
- Nested Status の独立 file / companion / 集約 Object と値ごとの JSDoc を確認する。Archive の定義以外の機能が混入していないことを確認する。
- 現行 #114 の typed Error Decorator を維持し、変換責務を増やさない。#108 の UI Error Projection が main に取り込まれた場合はその契約も維持する。旧コードを戻さない。
- Formatter の移動、Currency Facade、日付の domain/transport contract、UI integration、正式文書を意味のある Commit 単位で分ける。別 PR に分離する必要が生じた場合は理由を相談する。
- 正式仕様 / Agent Rules の該当 owner（04-presentation-and-ui、05-transport-and-api-boundary、関連 Domain / UI Composition / coding / presentation rules 等）を実装に同期する。必要な箇所だけ更新し、README の事前承認ルールを遵守。実装方針の確定と正式 owner への反映後はこの一時 handoff を整理する。

## 4. Acceptance and validation

- 既存の日付あり create / update / list / detail / budget / title-only PATCH に回帰なし。
- 開始日だけの create、日付あり→未定→日付あり edit/save/reload、同日、うるう日、無効日、未定で出発日なし、逆順、全置換の omission/null/empty の各 contract、既存 DTO / seed と nested response を検証。
- Home preview は帰着日未定の Plan を出発日が today の前・当日・後の全ケースで対象に含める。日付指定済みの過去 Plan は対象外。混在時の順序、最大3件、空状態、List / Detail から未定 Plan が失われないことを検証する。重複日程を新たに拒否しない。
- TemporalStatus の出発日前・当日・期間中・帰着日当日・翌日・帰着日未定（過去出発を含む）を基準日固定で検証する。既存 Card / Detail / TOP が同じ分類を用いること、旧 Draft / Ready の表示・永続化が残らないこと、基準日・SSR/hydration の整合を検証する。
- Nested Status の Temporal / Archive が独立した Literal Union Type を維持し、from が union に入らず、集約参照と直接参照の値が一致することを型・runtime test で検証する。Archive は UI / HTTP / persistence / Command に未接続であることを確認する。
- SSR/hydration と browser で空欄 date input、保存成功・失敗、Form retention、GET 後の表示、日付 swap、keyboard 操作を確認。Budget の JPY 正負数・0 と日付 Formatter の timezone/既存表示の回帰、古い import がないことを検証する。
- `git diff --check`、clean install、repo 指定の format / typecheck / 全 test / build、生成 server/client JS と実 HTTP/SSR・browser 代表経路。実行した SHA、環境、成功/失敗、未検証範囲を明記。最終候補に対する独立 Review を行い、正式な COMMENT Review を対象 SHA に記録。未実行を成功としない。

## 5. Coordination

Coordinator は AGENTS.md と docs/agent/codex-orchestration.md の Checkout Preflight、Role / publication / Review / PR lifecycle を適用する。A/C と B の混在時の並び順・tie-break、D の導出責務・HTTP contract・基準日の設計案・影響範囲をまとめ、裁定が必要な点をユーザーへ提示する。B の表示対象は確定済みであり、過去出発の帰着日未定 Plan を除外する旧案は撤回する。確定要求の範囲内で Developer へ委譲し、検証・公開・Ready・独立 Review は既存ルールに従う。作業権限・許可はユーザーのチャット指示に従い、Merge は別承認とする。
