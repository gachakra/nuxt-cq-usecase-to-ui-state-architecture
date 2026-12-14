# Planned Topics Inventory（検討候補の一覧）

> **Status: Planned / inventory only — 2026-10-25 起点、2026-12-11 に #105 の議題と関連する採用済み事項を整理。**
>
> 既存の全候補を再監査したものではない。採用済み記録は未着手の候補ではない。着手時には最新の正式仕様・関連 PR を確認する。
>
> 現在の Architecture Specification や実装済み機能を定義する文書ではない。ユーザーが挙げた疑問・実装候補と、既存の `planned/`、`implementation-notes.md`、Open PR に分散した未決事項を見渡すための索引である。
> **記載順は優先順位ではない。** 未採用の候補の採否・責務・実装時期・PR の単位は未決。既存仕様の根拠は `docs/architecture/`、Coding Agent の実装規約は `AGENTS.md` / `docs/agent/` を参照する。

## 使い方

- **検討候補**: 今後の課題であり、実装・採用を確約しない。
- **既存 Planned**: 個別の検討文書があり、決定前にはその文書の現在の Status を確認する。
- **Open PR**: 別の議論・変更が進行中。ここへの再記載は、新たな PR を作る指示ではない。
- **現行仕様の再評価**: 既存挙動の目的・必要性を見直すもの。現時点で不要・削除すべきと決めたわけではない。

確定した設計は該当する正式 Architecture Documentation へ反映し、実装した内容にはテストを対応させる。この索引を永久的な仕様の唯一の所在としない。完了・不採用時は索引からの整理、または短い決定記録への置き換えを検討する。

> **2026-11-04 / PR #83 方針更新：** 第2 Context の初回 Vertical Slice として UI-driven Analytics Tracking を実装した。[現行契約](../08-cross-context-integration.md#analytics-tracking分析対象の記録)と[設計記録](analytics-tracking-context.md)を参照。Server-side Application Event と [Observability](observability-context-and-execution-failures.md) は別の要件に向けた候補。

## 1. 小さな設計疑問・Repository 整理

| テーマ | 次に確認したいこと | 現状・参照 |
| --- | --- | --- |
| Page / Route Name の集約 | Navigation 用の named route と `definePageMeta` の静的 name literal の一致を維持する | **実装済み**。`RouteName` と [Presentation and UI](../04-presentation-and-ui.md) を参照。Query Key は別責務 |
| Query Key の命名整理 | Page Role / ID ごとの Query identity を明示し、cross-page error / data / status の共有範囲を維持する。Route Name と一対一に対応させない | **PR #66 の BudgetOverview で具体化**。Plan / purpose ごとの key を使用し Detail / Edit から lifecycle を分離。特定 SHA の検証は PR Conversation を参照。RouteName と統合せず、汎用 Key DSL は導入しない |
| Module の文脈と Concept 命名（親 Concept 名の省略） | 完全名 / 部分省略 / Module の文脈に依存した短名を横断比較する。Import、IDE 検索、Module 外契約、Shared VO の ownership を検討 | [Module の文脈と Concept の命名](module-context-and-concept-naming.md) — **Proposal / Under Review**。#115 は TravelPlanStatus 等の完全名を維持。Repository 全体の rename は未実施 |
| Legacy `/travel-plan/edit` | 旧固定デモ ID redirect の廃止 | **削除済み**。旧 URL は新 Edit へ自動転送しない。現在の Edit は `/travel-plans/[id]/edit` |
| 具体的な依存先の参照名の整理 | 単一の具体 Repository / API Client は責務名、同種の複数依存は Subject / purpose で区別。公開 Concept の命名・汎用 DI とは別契約 | **採用・実装済み（#117）**。[Coding Rules](../../agent/coding-rules.md#dependency-reference-naming) / [Coding and Module Conventions](../09-coding-and-module-conventions.md#dependency-reference-naming依存先の参照名)。対象外の一律 rename は要求しない |
| Performance Architecture / 大規模データ処理 | Named Concept / Branded Type / Class / Invariant / Transport Validation / Read Projection / Reactive State / immutable update / Bundle / SSR を同等の意味契約で計測し、不要な取得・走査・割当・再検証を削減する。Place Search は一つの Vertical Slice 候補。GPS・画像・import・集計も候補 | [Performance Architecture](performance-architecture.md) — **Planned / Proposal**。Worker / 並列化、Validator 交換、reconstitution は **Idea only**。実測未実施・採用未決。正式仕様は維持 |
| Own Property Mapping | absence / explicit undefined / own property の区別を維持する `Objects.mapOwnProperties` | **実装済み（#117）**。CostEstimateChanges で利用。実装 JSDoc / tests が現行契約。[旧提案](map-own-properties.md) と [実装記録](../../plans/architecture-naming-and-own-properties.md) は経緯 |
| TypeScript `exactOptionalPropertyTypes` | 採用する価値と影響範囲。Domain optional、Form/Input、`Partial`、explicit `undefined` と property absence の意味を型と runtime contract でどう扱うか。#115 の required endDate / nullable end_date を具体例にする | [API Value Semantics](api-value-semantics.md)。Nuxt 生成 tsconfig / app・server・tests の effective compiler options と型エラーを確認してから判断。設定変更・一括修正は未決 |
| Repository ライセンス・再利用方針 | Reference Implementation の利用条件と、将来の Framework / Support の独立公開を区別する | **利用条件は採用済み（#23）**。[LICENSE](../../../LICENSE.md) を参照。将来のライブラリ切り出し・別ライセンスは別途判断 |
| 実装済みの一時 Plan 文書 | `docs/plans/travel-plan-uuidv7-create-list.md` の役割が完了しているか。正式仕様・検証履歴への反映を確認して整理するか | #39 はマージ済み。この文書の削除はまだ決定していない |

## 2. Presentation / UI と Form

| テーマ | 次に検証すること | 現状・参照 |
| --- | --- | --- |
| UI Reference の引渡し効率化 | 引渡し先で実装済みの共通 UI Part は再抽出・再撮影せず、文言・利用条件・画面固有の仕様を伝える。未実装・変更差分と新規 Operation の統合挙動に集中する | [UI Reference Handoff Guidelines](../../ui-reference/handoff-guidelines.md) — **Owner 指定の今後の運用方針**。Application の変更を伴わない |
| UI 調整 | Top・List・Detail・Edit の使いやすさ、共通 Layout、レスポンシブ表示、Loading / Error / Empty、必要なら独立 NotFound Page | 具体的な画面要件から着手する |
| Query Loading Overlay の画面範囲・Navigation | Header 下の全幅 non-modal Loading、対象範囲の操作抑止・Focus、Command の full-screen modal との区別 | **実装済み（#116）**。[Presentation and UI](../04-presentation-and-ui.md) / [Shell 実装記録](../../plans/michi-application-shell.md)。局所 Loading は現行 `LoadingOverlay.vue` の sticky な状態表示を採用済み。旧案の局所 Spinner を対象領域の視覚的な中心より少し下に配置することは **未採用・採否未決の検証候補** として残す。狭い領域やスクロール時の視認性を現行表示と比較し、必要性を確認して判断する。#116 の実装完了とは区別し、全 variant への適用や現行表示の変更は要求しない |
| TOPのDestination検索サジェストUI | Input 直下の候補、複数選択、Keyboard / IME / Focus、Create への引継ぎ | **実装済み（#110）**。[旧提案](home-destination-region-typeahead.md) は履歴。[現行 Widget](../10-ui-composition-units.md#destinationregionpickerpr-110) と [Presentation State](../04-presentation-and-ui.md#travelplanstartform-と共有-statepr-110) が正本。Home は共有 State、Create 遷移時に URL query へ変換。Recommendation は別の未決事項 |
| Place Illustration / Plan CoverのServer-owned URL | Clientの固定Place→SVG MapとPlan Cover探索をServer-sideの取得Projectionへ移し、**Place / PlanのHTTP Responseに描画可能な画像URLを含める**。画像のSourceは`assets/`に維持してよいが、Build後の公開URL生成・配信整合が必要 | [Server-owned Image URL検討](place-illustration-server-image-urls.md) — **ユーザー方針 / Planned・未実装**。現行正式仕様はUI側で画像を選ぶため、実装時にSchema / Presentation契約を同時改訂 |
| UI Currency Formatter の所有・配置 | UI で JPY 金額を統一表示する。Domain Money / 通貨換算とは別責務 | **実装済み（#111）**。`app/ui/support/currency/formatters/JpyCurrencyFormatter.ts` と専用 tests を参照。多通貨対応は別要件 |
| 4-space formatting / `.editorconfig`（Vue Template + TS/JS） | **Vue Template と TypeScript / JavaScript の両方**で通常インデント4-space を目標にする。Template 属性改行を先行し、TS/JS のチェーン継続行だけ追加2-space を IntelliJ / Prettier / Biome / ESLint Stylistic で調査・実証する。JetBrains `ij_*` / 標準 EditorConfig の適用範囲も比較 | **#60 後は Template から優先着手し、その後 TS/JS も同じ Formatting 検討で扱う**。[Frontend Formatting / EditorConfig 調査](vue-template-formatting-editorconfig.md)。GUI Export、各 Formatter 実出力、CI 再現性を確かめてから最小設定・段階整形。巨大差分は回避 |
| Developer / Designer subagents | Designer Bot / Developer Bot rename、Coordinator 連携、各役割の書込・レビュー ownership と GitHub App / workflow の導入・検証 | [PR #47](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/47) の Agent・Bot 投稿経路のコードと設定文書はマージ済み。GitHub App の設定・rename、認証付き投稿、Coordinator / Subagent の実機動作は別途確認する。コードのマージを移行完了とみなさず、重複実装もしない |
| Vue Template の属性改行（先行 Phase） | `v-if` / `v-for` / `:key` / `v-model` / `@event` 等の属性を含む複数属性タグから読みやすく改行。単純な1属性タグまで一律に分割しない | [Frontend Formatting / EditorConfig 調査](vue-template-formatting-editorconfig.md)。IntelliJ Vue Template / HTML と ESLint Vue / Prettier を小さい SFC で比較し、**初期差分だけ Template に限定**。その後 TS/JS のインデント変更も実施する |
| PageModel の実利用 | Page 固有の複数 Query / Command、Form、同期・通知等を必要に応じて分離 | **導入済み**。Detail / Budget 等の具体例と [Presentation and UI](../04-presentation-and-ui.md) を参照。全 Page への一律導入は要求しない |
| Modal / Dialog | 複数ステップ・戻る/閉じる・pending Command・Page 離脱、Toast の Page をまたぐ寿命、reload 中の結果不明状態 | [Draft PR #27](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/27) が議論中 |
| Form の Dirty / Baseline | 未保存変更検出、破棄確認、Query refresh で編集中 Form を置換・保持する判断、Form の provenance と保存可否 | [Form Editing Lifecycle](form-editing-lifecycle.md)。現行 Edit の検証済み挙動と将来案を混同しない |
| 自動 Browser E2E | SSR / hydration、SPA navigation、focus、保存失敗/再試行、Modal、画面サイズ別回帰をどの範囲で自動化するか | [Implementation Notes](../../implementation-notes.md) の手動確認範囲とは区別する |

## 3. CQ / 一覧操作 / Application Operation

| テーマ | 次に検証すること | 現状・参照 |
| --- | --- | --- |
| 一覧での部分更新 | Inline Rename 以外の複数 Content field 更新が必要になった時の Repository `patch(id, changes)` と Server PATCH。省略=維持、明示的な消去、変更後の全体検証、空 patch 等を具体化 | #41 は `create/update` 分離と **title-only PATCH** を維持。[#41 の採用判断](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/41#issuecomment-6348645431) |
| Query Data Mutation | Command 後の Query refresh に加え、取得済み Query snapshot を局所的に置換する用途が本当にあるか。refresh との競合と watcher semantics | [Query Data Mutation](query-data-mutation.md)。Server の部分更新とは別問題 |
| Query 再取得と Error Feedback | 横断 refresh の例外・read-only `errorMessage` API 等の保留案。PR #45 の採用範囲は現行 Presentation Specification を参照 | [Query 再取得と Error Feedback](query-refresh-and-error-feedback.md) — **Partially adopted / Remaining proposals**。大規模向け Execution を維持し、個人向けアプリの UI は必要十分にする |
| TravelPlan の期間分類・日程重複・CreationDraft / TravelJourney | 期間中 / 未来 / 過去の一覧、重複 Plan の非阻害的な注釈とリンク、独立 CreationDraft、予定と実績の分離、移動記録・実際の旅行進行の Lifecycle、Archive / Restore・Visibility と Auth を検討する | [TravelPlan の期間分類・CreationDraft・TravelJourney](travel-plan-lifecycle-and-journey.md) — **Planned**。#115 は帰着日任意化・TemporalStatus 移行・Nested Status 方法 C・Archive 定義のみ。重複は許容。Archive 実機能 / Progress / Preparation / Journey / Visibility 等は後続 |
| Sort / Search / Filter / Pagination | Query input・key・pagination state、filter 変更時の freshness、URL と UI state、Server に委譲する範囲 | [Sample Application Expansion](../../implementation-notes.md#sample-application-expansion) |
| 複数 Query の Composition | 別々の QueryExecution の state をどう組み合わせるか、Command 完了後の related Query refresh の scope / owner | [Sample Application Expansion](../../implementation-notes.md#sample-application-expansion) |
| Event 発火と反応 | Server 保存確定など独立 Consumer が必要なとき、発行元 Context が所有する Application / Domain Event、Publisher、Subscription、Delivery / retry / idempotency を検証。#83 の UI Tracking には EventBus を導入しない | [Analytics Tracking](analytics-tracking-context.md#8-application-event-は必要になったら後続-slice)、[Cross-Context Integration](../08-cross-context-integration.md) |
| Server-side 競合制御 | 全 Content PUT が古い状態で別操作を上書きする問題。Version / ETag / If-Match、Idempotency、結果不明時の再照会 | #41 では未実装。[HTTP contract](../05-transport-and-api-boundary.md) と [PR #27](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/27) |
| CQ Execution の追加観測要件 | invocation correlation、duration、structured logging、production telemetry の必要性を実 usage から判断 | [Implementation Notes](../../implementation-notes.md#execution-logging--error-trace-design) |
| UseCase / Repository / Read Port Error変換のMethod Decorator | #109 の PoC、#114 の展開、#117 の名称変更。Concrete Error が意味変換を所有する | **採用・実装済み**。[旧検討記録](usecase-error-conversion-decorator.md) は履歴。[正式 Error 契約](../06-errors-and-traceability.md) を参照 |
| Error Translation Decorator の命名再検討 | `UseCaseErrorTranslation` / `RepositoryErrorTranslation` / `ReadPortErrorTranslation`、内部 `ErrorTranslation` | **実装済み（#117）**。[命名・見送りの議論記録](error-translation-naming.md)。ReadPortError / BudgetQueryError と Context 固有の HttpRequestFailureStatus は維持。追加 rename / 移管は要求しない |
| Error Translation の意味分類と型契約の再評価 | native RangeError / TypeError の発生箇所と業務上の意味を区別し、Concrete Error / code と狭い catch を比較。Method Decorator の型制約を未使用引数の整理で弱めない | **研究候補 / 未採用**。[Ne 段階的移植からの知見還元](#ne-段階的移植からの-error--型契約への知見還元2026-12-08) |

**部分更新の2つの論点は分ける。** Repository/Server の PATCH は永続化状態を変える Application Operation、Query Data Mutation は client-side Query State の同期・表示調整であり、片方を実装すればもう片方が自動的に必要になるわけではない。

### Ne 段階的移植からの Error / 型契約への知見還元（2026-12-08）

> **Status: Planned / Research candidates。** 現行 Architecture Specification・Coding Rules・実装を変更するものではない。Ne の段階移植の中間 Review で得た観察と、今後の改善候補を区別する。

出典: [Ne PR #30](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/30)、[Principal Architect の中間 Review](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/30#issuecomment-7519365146)、[独立 Reviewer の再 Review](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/30#pullrequestreview-6240979070)。比較基準は Nu `b6130c8b92022d761fcb1e62ae4d5915b266cd0b`、Ne `c4baec4dd6dc9f4d88fa0eb07e35bb40debf0396`。この時点の Ne は純粋契約の移植段階であり、実 Create UseCase / Repository / Next/SWC 上の Decorator / HTTP / CommandExecution の接続検証は後続。

#### 1. native Error の型と Application Meaning

Nu の [TravelPlanCreateUseCaseError.from](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/b6130c8b92022d761fcb1e62ae4d5915b266cd0b/app/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanCreateUseCaseError.ts) は RangeError を InvalidTitle、TypeError を InvalidInformation に分類する。[TravelPlanRepositoryError.from](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/b6130c8b92022d761fcb1e62ae4d5915b266cd0b/app/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError.ts) も RangeError / DomainInvariantError 等を InvalidResponse として扱う。既知の title parse / 入力検証 / response 再構成の失敗をそれぞれ意味変換する意図はあるが、native Error の class だけでは発生箇所や業務上の意味を保証できない。予期しない内部 RangeError / TypeError が入力不正や応答不正として分類される可能性がある。現行製品で誤分類が実際に発生したことを確認したという意味ではない。

- Concrete Error / 意味を持つ code と既存 Translation Decorator の併用を有力候補とする。title validation などの既知の失敗を識別できる契約を検討する。すべての検証に個別 Error class を作る必要はなく、既存 DomainInvariantError 等の意味境界・所有者との整合を検討する。
- 意図した発生箇所を狭く囲む catch、現行分類の前提条件の明確化も比較する。元 Error の cause / traceId、既変換 Error の identity、Repository と UseCase の意味分離、安全な UI 文言を保持する。
- ErrorTranslation Decorator の機械的な捕捉・変換関数適用・再 throw と Concrete Error.from の意味解釈は別責務。native Error の曖昧さを理由に Decorator を廃止する、または汎用変換機構へ業務分類を集約することを前提にしない。recovery / cleanup 等に必要な明示 catch も引き続き別契約。
- 検証候補: title の正当な validation failure、日付・地域等の既知の入力拒否、response schema / Domain 再構成 failure、同じ native Error class を持つ予期しない実装 failure、既変換 Error、同期 throw / Promise rejection、cause / trace / UI 文言。意図した failure と unexpected failure が区別できるかを実際の UseCase / Repository 経路で検証する。代表的な Vertical Slice から着手し、全 Error 階層の一括変更を行わない。

#### 2. Runtime 未使用と Type-level Contract の区別

Ne の移植時に内部 ErrorTranslation の未使用 `_context: ClassMethodDecoratorContext<...>` を削除した結果、Method 専用だった公開 Decorator が getter / setter にも適用可能になった。独立 Reviewer は型プローブでこの差を確認し、Ne は元のシグネチャを復元、理由付きの局所 ESLint 例外と両公開 Decorator の getter / setter 拒否の型テストを追加した。元 Nu の Method 限定契約自体を変更する必要はない。

- 将来の Coding Rules / Review 観点候補: Runtime で参照しない引数・型であっても、適用先・入力・出力・nominal constraint 等の公開型契約を担うなら、未使用という理由だけで削除しない。必要性を JSDoc / 局所例外の理由と型テストで示す。
- Nu 側の UseCase / Repository / ReadPort の各公開 Decorator について、Method 以外への適用拒否の assertion が既に存在するかを確認し、不足分のみ補う。通常 Method、Converter の型制約、this / 引数 / 戻り値、同期・非同期の意味を維持する。Lint の全体的な緩和は行わない。
- Ne で実際に観察された型契約の回帰と、Nu でのテスト・規則の追加候補は区別する。現行 Nu に同じ不具合があるとは主張しない。

#### 3. 関連候補: Promise-based HTTP Client の移植性

Nu の [HttpApiClient](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/b6130c8b92022d761fcb1e62ae4d5915b266cd0b/app/support/Http/HttpApiClient.ts) は Framework-independent な transport injection と request/response Schema validation を持つ。Ne #30 ではこの本体・必要な Support / Test の直接移植を提案した段階。当時の Nu の公開 transport options には AbortSignal がなく、Ne の既存 Query では AbortSignal の伝播が必要だった。#138 は request options → transport adapter の optional signal 伝播と同一 response の Schema failure trace 保持を実装し、[main@68b18cf](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/commit/68b18cf2b25828dea6d8b0449084674c5a729f41) に統合した。Query port / Execution への接続は別 Task。

Query の logical stale-result suppression と physical abort、Command invocation の独立性・送信済み operation の取消しは別契約。Ne の実装結果を待たず Nu の公開 API や cancellation policy を変更しない。#96 等の既存 CQ 検討と重複させず調整する。

#### 4. 2026-12-11 追補：Ne の接続・統合後の観察と Nu への還元候補

12/8 の記録は当時の観察として保持する。その後 Ne [#31](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/31)・[#32](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/32)・[#34](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/34)・[#35](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/35) は統合済み。以下の比較基準は Nu `b6130c8b92022d761fcb1e62ae4d5915b266cd0b`、Ne `67597aecd3dd35988c5be9ddaaed559788b782f7`。[Principal Architect の横断設計 Review](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/105#issuecomment-7617617995) に基づく追補であり、Nu の新規採用決定ではない。

**HTTP transport / Compiler adaptation（#31）**

- Ne では [HttpApiClient](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/67597aecd3dd35988c5be9ddaaed559788b782f7/src/support/Http/HttpApiClient.ts) を直接移植・適応し、optional AbortSignal を request options から transport へ伝播する契約を実装・検証した。送信前、transport failure の捕捉時、response 検証前に中断を確認し、中断 reason を HttpApiError に正規化しない。Nu では #138 で HTTP Support のこの契約を採用した。呼出し開始時の signal を保持する修正も統合済み。Query Cancellation の全体採用とは区別する。Query の論理的な旧結果抑止、物理的な通信中断、Command の invocation-specific completion と送信済み Operation の取消しは別契約。現行 AsyncData / dedupe / cancellation と Command の独立性は変更しない。
- 上記比較時点では成功応答の Schema failure と Server trace の相関は別候補だった。Ne #36 で同一応答の body / traceId を transport から渡す契約が採用され、Nu #138 に還元・独立検証・統合済み。Ne #37 の正常 DTO return metadata と Mapper / Domain reconstruction failure の trace 保持は Nu #141 の実装候補として還元する。[正式仕様（HTTP）](../05-transport-and-api-boundary.md) / [Error](../06-errors-and-traceability.md) / [#141 Task](../../plans/http-response-mapping-traceability.md)。#141 の独立検証・統合前に main の採用済み事項とは扱わない。Query forwarding / cancellation semantics は #139、#96 の他の未採用案は維持する。
- 標準 Method Decorator は実 Next/SWC 接続で Compiler 互換性の問題が見つかり、対象 source を限定した暫定 SWC Loader を採用した。実 Application 経路の正常・失敗の検証と登録漏れの回帰検知については [Create 移植記録](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/67597aecd3dd35988c5be9ddaaed559788b782f7/docs/plans/travel-plan-create-migration-record.md) と [基盤の独立再 Review](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/31#pullrequestreview-6247497174) を参照。型・Application の意味契約が可搬であることと、Build toolchain が同じ runtime 契約を実現できることは別に評価する。暫定 Compiler 適応を恒久 Architecture とせず、Nu に Loader や設定を導入する指示ではない。

**Query Scope / Outcome Observation と UI Reaction（#34 / #35）**

- Ne #35 では、React で論理 Scope 切替後に旧 Focus intent が残る問題と、Pending の commit が省略され同じ成否へ遷移すると完了を観測できない問題を分離した。[設計相談](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/35#issuecomment-7613849459) / [Principal Architect の判断](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/pull/35#issuecomment-7613886674)。現行 [QueryExecution](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/67597aecd3dd35988c5be9ddaaed559788b782f7/src/framework/cq-execution/query/QueryExecution.ts) は scopeId（Refresh で維持、取得元切替・実 remount で更新）と outcomeId（現在保持する受理済み結果の Identity、Pending 中も保持、新しい成功・失敗で更新、Scope 切替で reset）を公開する。Domain ID / Cache key、時刻、Data / Error の参照とは別であり、全 invocation の Completion Event ではない。
- [useQueryRefreshFocus](https://github.com/gachakra/next-cq-usecase-to-ui-state-architecture/blob/67597aecd3dd35988c5be9ddaaed559788b782f7/src/ui/support/interaction/useQueryRefreshFocus.ts) は受理時の Scope / Outcome と committed State を比較し、別 Scope の intent を破棄、同一 Scope の新 Outcome が操作可能になったとき一度だけ消費する。別 Caller の Refresh 等を含む厳密な invocation 対応は保証しない。取得 State は Execution、Focus intent は UI Support、成否に応じた移動先は Caller の責務。
- Nu の [useKeyboardRetryFocus](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/blob/b6130c8b92022d761fcb1e62ae4d5915b266cd0b/app/ui/support/interaction/useKeyboardRetryFocus.ts) は retry Promise と attempt identity、操作解除、post watcher / nextTick により Focus を継続し、新しい Retry・Unmount で intent を無効化する。Pending の変化だけを完了通知としない点は共通する。論理 Scope の変更自体を直接監視しないが、Ne と同じ問題が Nu でも発生するとは確認していない。具体的な利用箇所で論理 Scope 切替・Unmount・後着結果・同一結果の再取得時の UI Reaction を検証する候補とする。scopeId / outcomeId の Nu への導入は未決。Vue / Nuxt と React の lifecycle 差を踏まえ、必要性の実証を優先し、#96 等の既存 CQ 議題と調整する。

## 4. Kernel / Capability と Context 拡張

| テーマ | 次に検証すること | 現状・参照 |
| --- | --- | --- |
| UseCase 契約配置と Frontend Domain Rule | CQ 契約と Filesystem、共有 Application Input / Output、`useXxxUseCase.ts` の一ファイル構成、`domain/models` の要否、Domain Rule / Validation / Server Authorization の境界を検証する | [UseCase 契約の配置と Frontend Domain Rule の責務](usecase-contracts-and-frontend-domain-rules.md) は **Proposal / Under Review**。現行規約・実装はまだ変更しない |
| Kernel / Capability の意味境界と進化 | Concept / Purpose の Ownership、Capability-first / Kernel-first、単一 Kernel の Capability、Kernel 間・Capability 間の依存、Find / Search / Repository の帰属、機能拡張・命名のパターンをレビューする | [Kernel / Capability の意味境界と進化パターン](kernel-capability-boundaries-and-evolution.md) は **Proposal / Under Review**。現行の実装規則はまだ変更しない |
| Module 間 Public Contract / 複数 Team 開発 | Kernel / Capability の公開 Domain、UseCase、Repository Port、ViewModel、Form、Presenter 等をどこまで再利用してよいか。依存方向・UI Purpose・Lifecycle・Team ownership を別軸で確認 | [Module Public Contract と Cross-team 再利用](module-public-contract-and-cross-team-reuse.md) — **Proposal / 未採用**。現行依存規則を変更しない |
| 複合 Capability の Repository / Query Interface 併用 | Domain の取得・永続化用 Repository と、複数 Kernel の Domain を合成する Application Query Port の使い分けを検証する。**画面・参照用途に固有の取得結果のために既存 Domain を変更したくない場合にも有用**という動機を含むが、それだけを用途としない。PR #66 の `Budgeting` Capability（`TravelPlan` / `Place` / `CostEstimate` Kernel + `BudgetSetting`）で具体化。VisitId、見積合計、任意の上限、削除済み Visit 関連、Snapshot 整合を扱う | [Capability Query Projection 検討](capability-query-projections.md)。Find の Domain 拡張 / Output alias / Query Port は独立の選択肢。現行契約は [Contexts and Domain](../02-contexts-and-domain.md#budgeting--costestimatepr-66)、検証結果は PR #66 Conversation を参照 |
| 実装済み Kernel と Capability の拡張 | `TravelPlan` と `Place` は独立 Kernel として実装済みで、`TravelPlanVisit` は TravelPlan が所有する。`RelatedPlace` 等の新たな概念が必要かは具体的な用途から判断し、**複数 Kernel を横断する Application Operation が実際に必要な場合**に Capability を検討する | [Contexts and Domain](../02-contexts-and-domain.md) の実装済み Place / Visit と Kernel / Capability 境界を維持 |
| TravelPlan Find と関連 Place の派生 Domain | Domain `TravelPlanVisitWithPlace` / `TravelPlanWithPlaces`、既存 Repository.find、Find 専用 HTTP Response、Detail / Edit を整合。候補 PlaceList の失敗でも登録済み Visit 表示・削除を維持する。読み取り Port と Output の意味・表現は別々に選択できる | [Contexts and Domain](../02-contexts-and-domain.md) の2軸比較・将来の併用例と [Transport](../05-transport-and-api-boundary.md) の現行 Error / Schema 契約。追加候補は独立した PlaceList |
| Place / Visit の追加機能 | Place 一覧取得、Plan への Visit 紐付け、Create / Edit 時の一括保存、Detail での Visit 追加・削除は実装済み。今後は地図表示・Place 検索等の未実装要件から小さい Vertical Slice と外部 API 依存の範囲を決める | [Contexts and Domain](../02-contexts-and-domain.md) の既存仕様を参照。外部 Provider の課金・API 連携・保存形式は未決で、導入を前提化しない |
| 全国9 Region / Spot / Destination 検索（PR #89） | Destination は北海道・東北・関東・中部・関西・中国・四国・九州・沖縄の Region のみ（複数可）、Visit は Spot のみ。TOP で候補選択→Create Form に `〇〇への旅` の初期タイトルを設定。Spot Seed は既存3件を含め約25件、Plan Card 画像は Visit の割当 SVG から導出して fallback。既存5 Demo Plan を移行 | [Japan Region / Spot / Destination 初期仕様](japan-region-spot-destination-search.md) — 初期仕様と採用した実装設計の記録。現行契約は [Domain](../02-contexts-and-domain.md)、[Presentation](../04-presentation-and-ui.md)、[HTTP](../05-transport-and-api-boundary.md) を参照 |
| Analytics の外部 Provider 接続 | 送信先ごとの Event Mapping、同意の取得・撤回、開示可能な Payload、SDK 初期化・無効化を検討する | 初回の `Tracking` Kernel は作成フォームの送信試行と個別成功を app 内メモリに記録する。[現行契約](../08-cross-context-integration.md#analytics-tracking分析対象の記録)、[設計記録](analytics-tracking-context.md) |
| Auth Context | Session、Authentication、Authorization、UI visibility と Server-side enforcement の分離 | [Cross-Context Integration](../08-cross-context-integration.md)、[Implementation Notes](../../implementation-notes.md#additional-contexts) |
| Observability / Sentry 系 | **#83 で設計のみ、実装しない**。`Observability/kernel/ErrorReporting`、将来 Tracing / PerformanceMonitoring。raw Error の CQ 終端観測を Observer Port → Observability Adapter へ接続する候補、EventBus との差、Privacy / No-throw / SSR / 二重報告。CQ `shared`→`contracts` / `support` は実装未決 | [Observability Planned](observability-context-and-execution-failures.md)、[Logging and Observability](../07-logging-and-observability.md) |
| SSR 認証情報の転送 | Auth などの接続先で Cookie / token / trace をどの条件で Server から転送するか | [Transport and API Boundary](../05-transport-and-api-boundary.md) |

**Capability は Kernel の数を増やすために導入しない。** 意味的に独立した Kernel と、それらを横断する Operation の両方が必要な場合に検討する。

## 5. Transport / Runtime / Dependencies

| テーマ | 次に検証すること | 現状・参照 |
| --- | --- | --- |
| 開発時 API latency simulation | Dev-only / opt-in の API response delay は実装済み。今後の Loading / SPA Navigation 等の UX 検証へ活用 | **実装済み**：`server/middleware/DevApiLatency.ts`、`tests/server/DevApiLatency.test.ts`、`tests/server/DevApiLatencyProduction.test.ts`。未設定/CI/Production で無効 |
| H3 2 系への移行 | Nuxt / Nitro / H3 の互換な組合せを選び、raw URL guard・SSR 補正を保持した状態で移行を検証。その後、安全に除去できる補正を個別に判断する | [#41 の H3 議論](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/41#issuecomment-6346397090)、[Reviewer の実測](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/41#issuecomment-6347858478)。現行補正は維持 |
| Dependabot への対応 | 小さな security/bugfix 更新と framework stack の移行を同じ PR にまとめるべきか。依存競合・lockfile・回帰確認と commit の粒度 | [Open Dependabot PRs](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pulls?q=is%3Apr+is%3Aopen+author%3Aapp%2Fdependabot)。**H3 移行と一括対応することは未決** |
| 「H2 のアップデート」の指す対象 | ユーザーのメモでは `H2` と表記。#41 で検討したのは `H3 2` 系なので、同一テーマの意図か、別 dependency を指すかを次に扱う際に確認する | 未確認の略称を確定仕様へ置き換えない |
| API Value Semantics | operation ごとの property omission / `undefined` / `null` / empty の意味、PUT whole replacement と PATCH partial update の境界 | [API Value Semantics](api-value-semantics.md)。TravelPlan で実証した例と汎用化を区別 |
| Date / Time Value Concepts | CalendarDate / Instant の意味、branded string と Temporal.PlainDate の比較、Support ownership、Form / HTTP / Domain / persistence / SSR の型境界を検証 | [Date / Time Value Concepts](date-time-value-concepts.md) — **Proposal / Planned**。#115 の実装は変更しない。型・Temporal・polyfill は未採用 |
| API Schema DSL | 複数 API で同じ意味規則が繰り返された際に Zod 上の小さな名前付き語彙を導入するか | [API Schema DSL](api-schema-dsl.md)。先行する汎用 Framework は作らない |

## 6. Planned ディレクトリ内の採用済み記録

`planned/` に存在していても次の記録は未着手の候補ではなく、**すでに採用・実装した設計の議論履歴**として扱う。

- [CQ Execution Public API](execution-public-api.md) — PR #35 で採用・実装済み。
- [Toast Feedback API](toast-feedback-api.md) — PR #38 で採用・実装済み。
- [Home Destination Typeahead](home-destination-region-typeahead.md) — #110 で採用・実装済み。旧 State / URL 案は現行仕様ではない。
- [Error Conversion Decorator](usecase-error-conversion-decorator.md) — #109 / #114 で採用・実装済み。
- [Error Translation Naming](error-translation-naming.md) と [Own Property Mapping](map-own-properties.md) — #117 で採用・実装済み。

新たな実装が必要かどうかは、現在の [CQ Specification](../03-cq-usecases-and-execution.md) と [Presentation Specification](../04-presentation-and-ui.md) を起点に判断する。

## 早めに取り組みたいこと（2026-10-25 / PR #45 マージ後）

> **User-prioritized candidates; not an implementation mandate.**
> 上のカテゴリ表の網羅性とは別に、近い期間に取り組みたいテーマを記録する。
> 着手順・PR 粒度・採否は必要な検証と並行作業に応じて決める。

| 検討順の目安 | テーマ | 関係・検証ポイント |
| --- | --- | --- |
| 導入・検証 | Designer Bot / Developer Bot rename / Subagent orchestration | [PR #47](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/47) のコード・文書はマージ済み。GitHub App 設定・rename、Bot 認証付き投稿と Coordinator / Subagent の実機確認は別の導入作業として扱い、確認前に完了としない |
| 早期の小規模設計 | Query Key identity の整理 | Route Name は Navigation 用定数として実装済み。Query Key は Cache / Execution ownership であり Page と 1:1 にしない |
| 早期の開発・UX 検証 | **実装済み** Dev-only API latency を使った Loading / Navigation UX の確認 | Middleware と Server tests は既存。UX 検証は引き続き、Query の `lazy` 等は要件に応じ個別検討 |
| 早期の表記整理 | Vue Template と TS/JS の 4-space indent・Template attribute wrapping・TS/JS method chain +2・EditorConfig / IntelliJ | 標準 `indent_size=4`、chain だけ2-space を保証できるか、Formatter の設定差異・CI 再現性を検証。Template 先行、TS/JS 後続の段階 Commit に分け、Code Style と機能変更を混ぜない |
| UI Vertical Slice | UI 調整・改善（Loading/Empty/Error、レスポンシブ、Navigation） | 通信遅延検証から見つかった実際の違和感を優先。Context / Execution をむやみに変更しない |
| Dependency / 整理 | H3 2 系と Dependabot | H3 は互換な Nuxt / Nitro 組合せで別 PR の移行実験。Dependabot は独立に安全なものから解消 |
| 要件が生じたら | Analytics の外部 Provider 接続 | 作成画面の初回 Slice は PR #83。外部接続は同意と開示範囲を決めたうえで検討し、Application Event と Observability は独立した要件として扱う |
| 要件が生じたら | Query Data Mutation | 一覧の favorite / state flag 等 **Command success 後に取得済み一覧の1 item だけを反映したい**場面が候補。Query refresh を既定とし、明確な latency / UX 価値と refresh overlap policy が必要になったら導入 |

**Query Data Mutation を検証する候補:** Plan 一覧でお気に入りの着脱、公開 / 準備状態などの小さな Domain Command と、その完了後の一覧 item 表示を局所更新する操作。失敗前の optimistic update と、成功済み Command result の projection は別契約。現行 Query は `deep: false` が既定で、in-place mutation / root replacement / `onDataUpdated` 反応の違いを [Query Data Mutation](query-data-mutation.md) で扱う。導入のためだけの架空機能は実装しない。

**H2 / H3 の用語:** 既存メモの「H2 アップデート」は Repository の H3 2 系移行と同じ意図の可能性があるが、正確な対象は着手時に確認する。異なる依存を同一テーマと決めつけない。

**分割方針:** Formatting、Dev latency、Dependencies、Capability / Analytics、Query Data Mutation は、独立した責務・検証条件があるため無条件に一 PR へ束ねない。設計変更の根拠・テスト観測を残してから次の Vertical Slice へ進む。

## 整理・着手の原則

この一覧は大きなロードマップへの一括コミットを推奨するものではない。具体的な要件・責務・意味の検証を優先し、独立した Vertical Slice / PR で進める。既存 PR の議題はまずその PR で確認し、候補の重複記録を増殖させない。採用されなかった候補も「まだ決めていない」状態と区別して更新する。
