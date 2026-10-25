# Planned Topics Inventory（検討候補の一覧）

> **Status: Planned / inventory only — 2026-10-23 時点のスナップショット。**
>
> 現在の Architecture Specification や実装済み機能を定義する文書ではない。ユーザーが挙げた疑問・実装候補と、既存の `planned/`、`implementation-notes.md`、Open PR に分散した未決事項を見渡すための索引である。
> **記載順は優先順位ではない。** 各項目の採否・責務・実装時期・PR の単位は未決。既存仕様の根拠は `docs/architecture/`、Coding Agent の実装規約は `AGENTS.md` / `docs/agent/` を参照する。

## 使い方

- **検討候補**: 今後の課題であり、実装・採用を確約しない。
- **既存 Planned**: 個別の検討文書があり、決定前にはその文書の現在の Status を確認する。
- **Open PR**: 別の議論・変更が進行中。ここへの再記載は、新たな PR を作る指示ではない。
- **現行仕様の再評価**: 既存挙動の目的・必要性を見直すもの。現時点で不要・削除すべきと決めたわけではない。

確定した設計は該当する正式 Architecture Documentation へ反映し、実装した内容にはテストを対応させる。この索引を永久的な仕様の唯一の所在としない。完了・不採用時は索引からの整理、または短い決定記録への置き換えを検討する。

## 1. 小さな設計疑問・Repository 整理

| テーマ | 次に確認したいこと | 現状・参照 |
| --- | --- | --- |
| Legacy `/travel-plan/edit` | 固定 ID の Edit への302リダイレクトをいつまで保持するか。外部リンク・デモ互換性を失わず削除できるか | 現在も legacy Page を実装。`[id]/edit` とは別。[Implementation Notes](../../implementation-notes.md) |
| TypeScript `exactOptionalPropertyTypes` | 採用する価値と影響範囲。Domain optional、Form/Input、`Partial`、explicit `undefined` と property absence の意味を型と runtime contract でどう扱うか | 現在の optional / PUT replacement の契約を先に確認。設定変更・一括修正は未決 |
| Repository ライセンス・再利用方針 | Reference Implementation のライセンス、コード再利用の範囲、Framework/Support の別リポジトリ切り出しをどう扱うか | [PR #23 — reuse policy](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/23) が Open。LICENSE の付与は未決 |
| 実装済みの一時 Plan 文書 | `docs/plans/travel-plan-uuidv7-create-list.md` の役割が完了しているか。正式仕様・検証履歴への反映を確認して整理するか | #39 はマージ済み。この文書の削除はまだ決定していない |

## 2. Presentation / UI と Form

| テーマ | 次に検証すること | 現状・参照 |
| --- | --- | --- |
| UI 調整 | Top・List・Detail・Edit の使いやすさ、共通 Layout、レスポンシブ表示、Loading / Error / Empty、必要なら独立 NotFound Page | 具体的な画面要件から着手する |
| Vue Template の属性改行 | 一律に全タグ・全属性を改行するのではなく、複数属性を持つタグの見通しを改善する。特に `v-if` / `v-else-if` / `v-for`、`:key`、`v-model`、`@...` などの Event Handler を持つタグは、属性ごとの改行と配置を検討する | **Formatting 改善候補（未決）**。可読性と差分の扱いやすさ、既存 ESLint / Formatter 設定との整合を確認してから適用。現時点で規約変更・一括整形はしない |
| PageModel の実利用 | Page が持つ複数 Query / Command、Form、validation、Toast、navigation の調整が複雑になった場面で、PageModel にどこまで集約するか | [Presentation and UI](../04-presentation-and-ui.md) に規約あり。導入自体は未決 |
| Modal / Dialog | 複数ステップ・戻る/閉じる・pending Command・Page 離脱、Toast の Page をまたぐ寿命、reload 中の結果不明状態 | [Draft PR #27](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/27) が議論中 |
| Form の Dirty / Baseline | 未保存変更検出、破棄確認、Query refresh で編集中 Form を置換・保持する判断、Form の provenance と保存可否 | [Form Editing Lifecycle](form-editing-lifecycle.md)。現行 Edit の検証済み挙動と将来案を混同しない |
| 自動 Browser E2E | SSR / hydration、SPA navigation、focus、保存失敗/再試行、Modal、画面サイズ別回帰をどの範囲で自動化するか | [Implementation Notes](../../implementation-notes.md) の手動確認範囲とは区別する |

## 3. CQ / 一覧操作 / Application Operation

| テーマ | 次に検証すること | 現状・参照 |
| --- | --- | --- |
| 一覧での部分更新 | Inline Rename 以外の複数 Content field 更新が必要になった時の Repository `patch(id, changes)` と Server PATCH。省略=維持、明示的な消去、変更後の全体検証、空 patch 等を具体化 | #41 は `create/update` 分離と **title-only PATCH** を維持。[#41 の採用判断](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/41#issuecomment-6348645431) |
| Query Data Mutation | Command 後の Query refresh に加え、取得済み Query snapshot を局所的に置換する用途が本当にあるか。refresh との競合と watcher semantics | [Query Data Mutation](query-data-mutation.md)。Server の部分更新とは別問題 |
| Query 再取得と Error Feedback | 横断 refresh の例外・read-only `errorMessage` API 等の保留案。PR #45 の採用範囲は現行 Presentation Specification を参照 | [Query 再取得と Error Feedback](query-refresh-and-error-feedback.md) — **Partially adopted / Remaining proposals**。大規模向け Execution を維持し、個人向けアプリの UI は必要十分にする |
| Sort / Search / Filter / Pagination | Query input・key・pagination state、filter 変更時の freshness、URL と UI state、Server に委譲する範囲 | [Sample Application Expansion](../../implementation-notes.md#sample-application-expansion) |
| 複数 Query の Composition | 別々の QueryExecution の state をどう組み合わせるか、Command 完了後の related Query refresh の scope / owner | [Sample Application Expansion](../../implementation-notes.md#sample-application-expansion) |
| Event 発火と反応 | 複数 Kernel・Context の実要件を通して Application / Domain Event と同期 Port / UI composition の境界を検証 | [Cross-Context Integration](../08-cross-context-integration.md) |
| Server-side 競合制御 | 全 Content PUT が古い状態で別操作を上書きする問題。Version / ETag / If-Match、Idempotency、結果不明時の再照会 | #41 では未実装。[HTTP contract](../05-transport-and-api-boundary.md) と [PR #27](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/27) |
| CQ Execution の追加観測要件 | invocation correlation、duration、structured logging、production telemetry の必要性を実 usage から判断 | [Implementation Notes](../../implementation-notes.md#execution-logging--error-trace-design) |

**部分更新の2つの論点は分ける。** Repository/Server の PATCH は永続化状態を変える Application Operation、Query Data Mutation は client-side Query State の同期・表示調整であり、片方を実装すればもう片方が自動的に必要になるわけではない。

## 4. Kernel / Capability と Context 拡張

| テーマ | 次に検証すること | 現状・参照 |
| --- | --- | --- |
| UseCase 契約配置と Frontend Domain Rule | CQ 契約と Filesystem、共有 Application Input / Output、`useXxxUseCase.ts` の一ファイル構成、`domain/models` の要否、Domain Rule / Validation / Server Authorization の境界を検証する | [UseCase 契約の配置と Frontend Domain Rule の責務](usecase-contracts-and-frontend-domain-rules.md) は **Proposal / Under Review**。現行規約・実装はまだ変更しない |
| Kernel / Capability の意味境界と進化 | Concept / Purpose の Ownership、Capability-first / Kernel-first、単一 Kernel の Capability、Kernel 間・Capability 間の依存、Find / Search / Repository の帰属、機能拡張・命名のパターンをレビューする | [Kernel / Capability の意味境界と進化パターン](kernel-capability-boundaries-and-evolution.md) は **Proposal / Under Review**。現行の実装規則はまだ変更しない |
| 第2 Kernel と Capability | `TravelPlan` に加えて `Place` 等を Kernel として持てるか。`RelatedPlace` を独立 Kernel にすべきか、それとも Place の関係・TravelPlan 側の概念か。**複数 Kernel の組み合わせが実際に必要な操作**から Capability を導入する | [Contexts and Domain](../02-contexts-and-domain.md) の Kernel / Capability 境界を維持 |
| Place を使った実機能 | Plan への訪問先紐付け、地図表示、Place 検索等から、小さい Vertical Slice と外部 API 依存の範囲を決める | Provider 課金・API 連携・保存形式は未決。外部サービス実装を前提化しない |
| Analytics Context | Page view / Application Event / Product usage を Context の意味からどう表すか | [Implementation Notes](../../implementation-notes.md#additional-contexts) |
| Auth Context | Session、Authentication、Authorization、UI visibility と Server-side enforcement の分離 | [Cross-Context Integration](../08-cross-context-integration.md)、[Implementation Notes](../../implementation-notes.md#additional-contexts) |
| Observability / Sentry 系 | Error reporting・Tracing・Metrics・Telemetry をどこで収集し、technical Logger とどう分けるか。Context を作る必要自体も実要件で判断 | [Logging and Observability](../07-logging-and-observability.md)、[Implementation Notes](../../implementation-notes.md#additional-contexts) |
| SSR 認証情報の転送 | Auth などの接続先で Cookie / token / trace をどの条件で Server から転送するか | [Transport and API Boundary](../05-transport-and-api-boundary.md) |

**Capability は Kernel の数を増やすために導入しない。** 意味的に独立した Kernel と、それらを横断する Operation の両方が必要な場合に検討する。

## 5. Transport / Runtime / Dependencies

| テーマ | 次に検証すること | 現状・参照 |
| --- | --- | --- |
| H3 2 系への移行 | Nuxt / Nitro / H3 の互換な組合せを選び、raw URL guard・SSR 補正を保持した状態で移行を検証。その後、安全に除去できる補正を個別に判断する | [#41 の H3 議論](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/41#issuecomment-6346397090)、[Reviewer の実測](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/41#issuecomment-6347858478)。現行補正は維持 |
| Dependabot への対応 | 小さな security/bugfix 更新と framework stack の移行を同じ PR にまとめるべきか。依存競合・lockfile・回帰確認と commit の粒度 | [Open Dependabot PRs](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pulls?q=is%3Apr+is%3Aopen+author%3Aapp%2Fdependabot)。**H3 移行と一括対応することは未決** |
| 「H2 のアップデート」の指す対象 | ユーザーのメモでは `H2` と表記。#41 で検討したのは `H3 2` 系なので、同一テーマの意図か、別 dependency を指すかを次に扱う際に確認する | 未確認の略称を確定仕様へ置き換えない |
| API Value Semantics | operation ごとの property omission / `undefined` / `null` / empty の意味、PUT whole replacement と PATCH partial update の境界 | [API Value Semantics](api-value-semantics.md)。TravelPlan で実証した例と汎用化を区別 |
| API Schema DSL | 複数 API で同じ意味規則が繰り返された際に Zod 上の小さな名前付き語彙を導入するか | [API Schema DSL](api-schema-dsl.md)。先行する汎用 Framework は作らない |

## 6. Planned ディレクトリ内の採用済み記録

`planned/` に存在していても次の2件は未着手の候補ではなく、**すでに採用・実装した API の議論履歴**として扱う。

- [CQ Execution Public API](execution-public-api.md) — PR #35 で採用・実装済み。
- [Toast Feedback API](toast-feedback-api.md) — PR #38 で採用・実装済み。

新たな実装が必要かどうかは、現在の [CQ Specification](../03-cq-usecases-and-execution.md) と [Presentation Specification](../04-presentation-and-ui.md) を起点に判断する。

## 暫定的な着手順（2026-10-23 時点）

**次の主要な実装テーマは、第2 Kernel（`Place` 候補）と、それを `TravelPlan` と組み合わせる Capability の具体的な Vertical Slice** を第一候補とする。これは #41 完了後の方針として議論したものであり、Repository の小さな整理や UI 調整を必須の前工程とする意図はない。

以下は暫定的な候補順であり、承認済みの開発ロードマップや期限ではない。上の分類表そのものは優先順位ではなく、個別 PR の開始時に要件・制約に応じて再検討する。

| 暫定順 | 次の主要実装候補 | 理由と条件 |
| --- | --- | --- |
| 1. 第2 Kernel + Capability | `Place` 等の独立 Kernel の妥当性と、`TravelPlan` と組み合わせた具体的な操作を検証する。必要ならイベント発火や地図表示も小さく含める | いま最も未検証の `Capability → Kernel` 境界を、実アプリの Vertical Slice で検証する。先に `Place` / `RelatedPlace` の責務と機能を決め、Kernel/Capability を数合わせで作らない |
| 2. UI / Presentation の実機能 | Top / List / Detail / Edit の調整、必要に応じた PageModel、[PR #27](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/27) の Modal、Dirty / Baseline | Kernel/Capability の UI から発見される問題も反映し、具体的な Page の複雑性が現れてから Presenter / PageModel 等を検証する。必要なら第1段階の一部として同時に改善してよい |
| 3. 一覧と CQ 操作の拡張 | 一覧の部分更新、Repository / Server の Content patch、Sort / Search / Filter / Pagination、関連 Query refresh / Query Data Mutation | 追加 UI 要件で必要となる部分更新と client-side Query State の局所更新を切り分け、汎用 mechanism を先行実装しない |
| 4. 複数 Context・運用機能の具体化 | Auth、Analytics、Observability/Sentry、Context 間の Port / Event、SSR credential forwarding、Server version / 競合検出 | 実際の Application Operation に沿って Context 境界と同期・非同期連携を検証する。一括生成しない |

**独立して進められる整理・技術検証（上記の必須前工程ではない）**: [PR #23](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/23) のライセンス/再利用方針、Dependabot の個別更新、Legacy `/travel-plan/edit` の必要性、`exactOptionalPropertyTypes` の採否調査、自動 Browser E2E、Nuxt/Nitro と組み合わせた H3 2 系の移行検証。安全性・公開時の要件・互換性・具体的なブロッカーがあれば、主要実装と並行・先行してよい。互いに無関係なものを1 PR にまとめることや、H3 移行と全 Dependabot 対応の一括化は前提にしない。

**設計候補の昇格条件**: API Value Semantics は具体的な POST/PUT/PATCH の差異や部分更新を通して更新し、API Schema DSL は意味のある反復が確認できた場合だけ抽出する。Query Data Mutation も実際の Query State 局所更新が必要なときに判断する。「Planned にあるから実装する」は採用理由にならない。

**順序を見直すタイミング**: 各実装 PR の開始前、Vertical Slice 完了後、重大な依存更新・セキュリティ修正・公開要件や実装上のブロッカーが生じたとき。順序を変更する場合は理由を添えてこの節を更新する。

## 整理・着手の原則

この一覧は大きなロードマップへの一括コミットを推奨するものではない。具体的な要件・責務・意味の検証を優先し、独立した Vertical Slice / PR で進める。既存 PR の議題はまずその PR で確認し、候補の重複記録を増殖させない。採用されなかった候補も「まだ決めていない」状態と区別して更新する。
