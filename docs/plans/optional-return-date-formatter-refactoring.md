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

### 設計判断案（実装前に Coordinator が検証・提示する）

A. 内部値なし: Domain Content / Application input で `endDate: string | undefined`（required key、値なし）、Form は native date input の `''`。Transport と Server Store では `end_date: string | null`（required key）を候補とし、mapper で相互変換する。Create / PUT / GET / List / Find / BudgetOverview 等の全レスポンスで明示 null を保持する。旧日付付き payload との互換性を保ち、欠落・空文字・不正日付の扱いは既存の strict schema / 全置換方針と照合する。Create の省略を許す別案が必要なら理由と contract を提示する。採択前に現行 formal owner と型・fixture を確認する。

B. TOP Preview: 現状は `endDate >= today` の Plan を抽出し、ongoing（start <= today）を endDate 昇順、upcoming を startDate 順に並べ最大3件。帰着日未定を無期限 ongoing と扱うと古い Plan が残り続ける。第一検討案は「帰着日未定で出発日が today 以降なら preview 対象、出発日が過去なら duration 不明のため preview の ongoing には含めない。List / Detail には常に表示。today の未定 Plan の分類・tie-break を明示する」。別案（無期限 ongoing、独立 grouping 等）も比較し、Architect/User の裁定を経て決める。未定を startDate と同値に偽装しない。検索の server-side 化は別 Task。

C. 表示文言: 帰着日欄は任意であることを明示し、取得済み未定の表示は「未定」等、既存日本語 UI との一貫性を検討する。既存の日付あり表示は維持。文言・表示規則を具体化して受け入れ条件に反映する。

## 3. Impact / implementation

開始時に current main / PR head を取得し、AGENTS.md、関連 Formal Owner、現行 code / tests を照合する。列挙は起点であり閉じた file list ではない。
- TravelPlanContent / TravelPlan / TravelPlanInput / TravelPlanUpdateInput / UseCase validation と既存 Decorator、Form companion / validation / DetailOverview。
- Client と Server の Create / Update / Response / Find / List schema、TravelPlanMapper、StoredTravelPlan / TravelPlanStore / server handlers、seed / fixtures、Visit / BudgetOverview の nested Plan response と BudgetMapper / BudgetSchemas。全 `endDate` / `end_date` 利用を検索し、参照・比較・ソート・変換・SSR を確認する。
- Home preview、TravelPlanListCard、Create/Edit/Detail/List/Budget の date 表示・保存可否・日付 input、UI Support と tests。現在の Execution data / status / pending に基づく宣言的 UI、watcher の命令的反応、Form state ownership を維持する。
- 現行 #114 の typed Error Decorator を維持し、変換責務を増やさない。#108 の UI Error Projection が main に取り込まれた場合はその契約も維持する。旧コードを戻さない。
- Formatter の移動、Currency Facade、日付の domain/transport contract、UI integration、正式文書を意味のある Commit 単位で分ける。別 PR に分離する必要が生じた場合は理由を相談する。
- 正式仕様 / Agent Rules の該当 owner（04-presentation-and-ui、05-transport-and-api-boundary、関連 Domain / UI Composition / coding / presentation rules 等）を実装に同期する。必要な箇所だけ更新し、README の事前承認ルールを遵守。実装方針の確定と正式 owner への反映後はこの一時 handoff を整理する。

## 4. Acceptance and validation

- 既存の日付あり create / update / list / detail / budget / title-only PATCH に回帰なし。
- 開始日だけの create、日付あり→未定→日付あり edit/save/reload、同日、うるう日、無効日、未定で出発日なし、逆順、全置換の omission/null/empty の各 contract、既存 DTO / seed と nested response を検証。
- Home preview は採択した unknown-return policy を today の前・当日・後でテストし、既存の ongoing/upcoming 順序・最大3件・空状態の意味を維持または変更理由を明示。List / Detail から未定 Plan が失われない。
- SSR/hydration と browser で空欄 date input、保存成功・失敗、Form retention、GET 後の表示、日付 swap、keyboard 操作を確認。Budget の JPY 正負数・0 と日付 Formatter の timezone/既存表示の回帰、古い import がないことを検証する。
- `git diff --check`、clean install、repo 指定の format / typecheck / 全 test / build、生成 server/client JS と実 HTTP/SSR・browser 代表経路。実行した SHA、環境、成功/失敗、未検証範囲を明記。最終候補に対する独立 Review を行い、正式な COMMENT Review を対象 SHA に記録。未実行を成功としない。

## 5. Coordination

Coordinator は AGENTS.md と docs/agent/codex-orchestration.md の Checkout Preflight、Role / publication / Review / PR lifecycle を適用する。まず未決 A/B/C の設計案・影響範囲をまとめ、裁定が必要な点をユーザーへ提示する。確定要求の範囲内で Developer へ委譲し、検証・公開・Ready・独立 Review は既存ルールに従う。作業権限・許可はユーザーのチャット指示に従い、Merge は別承認とする。
