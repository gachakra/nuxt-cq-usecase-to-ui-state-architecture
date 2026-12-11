# Performance Architecture — Semantic Contracts と大規模データ処理

> **Status: Planned / Proposal（2026-11-28）**
>
> 本 Architecture の Named Concept、Domain Invariant、Transport Validation、CQ Execution の意味契約を維持しながら、実行性能・Memory・Bundle Size・UI responsiveness の検証方法を検討する。全国規模の Place Search は具体的な実証候補の一つであり、本議題の全体ではない。
>
> 現時点で Repository 固有の比較計測は未実施。最適化方式の採用、性能目標、実装順の確定ではない。Worker / 並列化、Validator の交換、再構築専用 API は **Idea only / 未採用**。現行の正式仕様・実装は変更しない。

## 1. 問題意識と設計原則

意味を持つ Named Concept や不変条件の保証を重視した構造が、大規模なデータ量・高頻度処理でも実用的かを検証したい。抽象化そのものの呼出コストと、その抽象化が実行する検証・走査・割当・I/O・Reactive 更新を分けて測る。

- Branded Type は型情報が消去され、値ごとの Instance を追加生成しない。ただし parse / validation の実処理は残る。
- Named Companion Object、Nested Status、Named Constant Set の参照・関数呼び出しは通常軽量と予想するが、特定 Engine の最適化や Bundle 結果を保証しない。class instance / standalone function と同等の契約で比較する。
- 小さい内部 Concept の意味・責務・IDE Discoverability を micro-optimization のためだけに失わない。大きな optional dependency は module boundary、side effects、ESM、code splitting、実測 Bundle Size を重視する。
- **Invariant を弱めることで高速化するのではなく、Invariant を保証する仕組みを効率化する。** 不要なデータ取得・走査・Object 生成・重複検証・Reactive 更新の削減を先に検討する。
- 実測で bottleneck を特定する前に generic performance mechanism、global cache、worker pool、並列処理 framework を追加しない。

## 2. Validation の責務と検証時点

| Boundary / Owner | 保証する意味 | 検証タイミング |
| --- | --- | --- |
| HTTP Transport | DTO の shape、型、必須性、nullability、wire format | 外部データを受理する境界 |
| Domain Value Object | 値固有の invariant | 生成・変更・外部値からの変換 |
| Domain Entity / Aggregate | 値の組合せ、参照関係、状態の invariant | 構築・状態変更 |
| Application UseCase | Operation 固有の precondition、実行可能性、業務上の判断 | Operation 実行時 |
| Server / Persistence | 認可、競合・一意性・参照整合性等、権威ある状態の保証 | Server operation / transaction / DB constraint |
| Presentation / Form | 入力途中の妥当性、UI feedback、入力変換 | 編集・保存時 |

Transport Schema と Domain Invariant は別責務。重複する形式検証を発見しても、別 Boundary の保証を機械的に削除しない。Client validation を Server 側の認可や不変条件の代替としない。すでに検証済みの Domain value を Presenter や template で再検証する必要性は原則としてないが、外部入力、永続化からの復元、SSR payload 等の trust boundary は個別に明確化する。

## 3. Domain Invariant の効率化候補

### 3.1 構築と変更の検証範囲

現行の `TravelPlan.create(plan)` を構築の計測基準とし、Concept-owned operations による変更時の差分検証を別の仮説として比較する。現行 TravelPlan に汎用 `copy` operation はない。

- 現行 `TravelPlan.create(plan)` は Boundary で検証済みの値から Domain object を構築し、行き先 Region と Visit の親 ID・Spot ID・重複禁止を検証する。配列と Visit object を defensive copy し、description の presence を保持する。この構築時の検証・割当を計測する。Server Create や全 Content の runtime validation と同一視しない。
- 変更時の差分検証は未採用の仮説。title のみの変更では、妥当な既存状態を前提とし、変更に影響されない条件の再検証を省略できるか、同等の意味契約で比較する。現行 `create` が全 Content の日付条件を検証しているという意味ではない。
- startDate の変更では endDate との順序等の関連 invariant を必ず確認する。Visit の追加では重複や所属を検証する。
- 仮に汎用 `copy` operation を導入して複数 field を変更可能にするなら、影響する invariant の漏れや不正な既存状態を前提にした最適化に注意する。API の追加・採用は未決。最適化が correctness や atomicity を損ねるなら全体検証を維持する。
- 永続化済み snapshot からの reconstitute / hydrate operation の分離は **Idea only**。新規作成の operation-specific precondition と保存済み状態の invariant を区別する。保存済みというだけで無条件に信頼しない。schema migration、破損、外部更新、復元経路の保証を明記できる場合に検討する。

### 3.2 Algorithm / Allocation

重複検査の pairwise 比較 O(n²) と Set による平均的な O(n) の走査、Map による lookup、複数回の filter / map / find、nested collections の再走査をデータ量に応じて比較する。Set / Map の Memory cost も測る。値の等価性・順序・エラー意味を保つ。

Immutable update と Deep Copy は同義ではない。変更しない部分の structural sharing、shallow copy、変更単位の構築を検討する。実際に共有される Object の mutation 防止と Reactivity / snapshot semantics の維持を確認する。

## 4. Transport Validation / Serialization の効率化候補

現行の Zod Schema / Mapper / Promise-based I/O を baseline に、検証・JSON parse/stringify・mapping・clone / allocation の時間を区別して計測する。大きな nested response や大量配列、失敗時の Error 生成、SSR payload のサイズ・復元も対象とする。

- Schema の再生成や不要な transform / clone / repeated validation がないか確認する。Zod の挙動と最適化は使用バージョンで確認する。
- Zod の高速化・生成型 Validator、Ajv（JSON Schema compilation）、Typia（型ベースのコード生成）、Valibot（modular schema）等は比較候補。Protocol Buffers 等の wire format は serialization contract の変更を伴う別の選択肢。採用・依存追加は未決。
- 成功／失敗時の throughput、Bundle Size、compile/build cost、runtime target 互換性、strict/unknown keys、requiredness、null/undefined、transform、診断精度、Error traceability、型推論、保守性を同じ契約で比較する。
- Validator 交換だけを目的としない。現行 Schema ownership、API Value Semantics、Transport / Domain の分離を維持できることが前提。

## 5. Query と Read Projection

一覧や検索で、完全な Entity や Aggregate を全件再構築する必要があるか検討する。既存 Budgeting の Application Read Port / Read Projection を具体例に、Query の目的に必要十分な Output と Command の状態変更に必要な Domain model を区別する。Query だから検証不要という意味ではなく、Read Projection 自身の出力契約を保証する。

Server-side filtering / sorting / limit / pagination、検索 index、必要な fields の選択、N+1 回避、適切な query identity と freshness を優先する。Read Projection のためだけに既存 Domain Entity に UI 用 fields を追加せず、ViewModel をそのまま HTTP DTO にしない。Read Port の新設や Repository の検索 API は用途・所有 Concept を確認した後に判断する。

## 6. CQ Execution / UI / SSR のコスト

- QueryExecution の現行 deep: false を起点に、shallow / deep reactivity、root replacement、computed の再計算、配列・ViewModel の再生成を計測する。別 ref への転記や watcher による二重管理を最適化とみなさない。
- Presenter は UI purpose に必要な projection を行い、変化しないデータの再変換、不要な reactive dependency、render 回数、DOM 数を確認する。必要時のみ list virtualization / memoization を候補にする。
- Command の個別 completion、aggregate pending、data/error snapshot、clear、Error identity、Query の SSR/hydration/shared state と既存 cache / refresh / cancellation semantics を変更して高速化しない。
- Error Decorator の wrapper / promise / failure path、Named Constant Set / Companion Object / Nested Status の評価と import graph、unused methods の tree-shaking を実測対象にする。
- SSR の JSON / Nuxt payload、server CPU・memory・request isolation、hydration 時間、Client Main Thread の long task・操作応答性を分ける。SSR に移しただけで処理コストがなくなるとは扱わない。

## 7. 並列処理・Worker — Idea only

CPU-bound な大量検証、mapping、検索 index の構築・検索、画像変換、GPS track 解析などが実測上の bottleneck の場合に、Browser Web Worker / Node.js worker_threads を比較する。通常の network I/O のために Worker を導入しない。Promise.all は非同期処理の並行性であり、同期 JS 処理を自動で multi-thread 化しない。

候補は Environment-specific adapter として実装し、Domain Concept / UseCase が Vue/Nuxt Reactive API や Worker lifecycle を直接所有しない。Infrastructure の検証・mapping に適用する場合と Application の CPU-bound operation に専用 Port を設ける場合を分け、実際の責務から判断する。UseCase / Execution / UI の公開契約を可能な範囲で維持する。

検証する事項:
- Worker startup、pool の再利用、queue、concurrency 上限、backpressure、CPU contention、memory。
- Structured Clone / transfer のコスト、Serializable input/output、brand の復元・検証、Error の cause/traceability を境界で保持する方法。Vue Proxy や class instance / Error の prototype がそのまま渡ると仮定しない。
- 処理の分割粒度、結果集約、順序の維持、chunk 間の invariant（重複検査等）、partial failure、cancellation、request lifecycle と SSR / deployment target の対応。
- Query の obsolete result / search freshness と Command の独立 invocation completion を区別し、Worker 都合で Command completion を抑止しない。
- 通常処理との総 latency / throughput / CPU / memory 比較。Main Thread の応答性改善と処理自体の高速化を区別する。小さな処理では転送・起動コストで逆効果になる可能性がある。

## 8. 実証候補 — 大規模 Place Search ほか

現在の全国9 Region の固定選択と、全国規模の Spot / Place catalog の検索は別要件。9 Region の Typeahead のために Worker や検索基盤を先行導入しない。

Place Search の拡張では、現行 Place Kernel / Repository / Query / Form の役割を確認し、以下を小規模な slice から比較する。

- 仮の合成 fixture 100 / 1,000 / 10,000 件（必要ならそれ以上）を用意し、現行全件取得・Client filter と Server search / pagination / 必要十分な read projection を比較する。実データの件数・導入目標ではない。
- keyword、region filter、表記揺れ、並び順、page / cursor、limit、同一入力の query identity、IME、debounce、入力更新時の古い結果、既存選択の保持、失敗 / retry を具体化する。
- Server index と Client index の必要性、on-demand 検索と offline catalog の違いを比較する。Worker は Client に大量 catalog を持つ具体的な理由と CPU bottleneck が確認できた場合の候補。単に全件取得を Worker に移すことを既定解としない。
- 保存済み Visit の Place と検索候補は別の取得目的。候補検索の失敗や結果の絞り込みで保存済み Visit を消さない。安定 ID、所属 Region、画像 URL の後続契約、参照整合性を維持する。
- 外部 Place / Map provider、データ利用許諾、費用、取得・更新頻度、地理検索の要件は独立した製品・Infrastructure 判断。実証用に外部 API 契約を先行採用しない。

他の実証候補は TravelJourney の GPS / GPX track 解析、写真の圧縮・変換、旅行履歴の一括 import、offline sync、大量 Budget / Expense 集計。いずれも未実装の製品構想を先行実装する指示ではない。

## 9. 計測計画と判断順序

| 計測対象 | 比較 / 観測 |
| --- | --- |
| Named Concept / Value Object | standalone function / companion object / branded string / class instance、同じ invariant と input で比較 |
| Domain Validation | 構築 / 変更 / 復元、検証回数、データ走査、成功と失敗、algorithm |
| Transport | JSON parse、Schema parse、mapping、allocation、response size |
| Query Projection | full Entity / purpose-specific projection、件数、server latency、transfer size |
| Reactive State / UI | shallow / deep、computed / Presenter 再計算、long tasks、render / interaction |
| Immutable Update | shallow / structural sharing / deep copy、heap / GC、correctness |
| Bundle | Client / SSR の raw / compressed size、unused methods、optional dependency、cold load |
| Worker | end-to-end latency、CPU utilization、transfer、queue、main-thread responsiveness |
| SSR / Hydration | request latency、payload size、hydration、CPU / peak memory |

固定 commit / runtime / browser / hardware / dependency version / fixture と測定条件を記録し、warm-up、cold/warm、複数回測定、median / p95、GC・測定ノイズを考慮する。Microbenchmark の結果だけで設計を変更せず、実際の Vertical Slice でも再現性を確認する。合格基準は実際の UX・deployment・data volume の要件から定め、未計測の数値を目標や保証としない。

着手順の候補: (1) 計測・ボトルネック特定、(2) 取得範囲と projection、(3) 重複処理・割当・algorithm、(4) reactive/render/serialization、(5) Validator・dependency・bundle の最適化、(6) 必要なら Worker。実測により順序を変更してよい。

## 10. 関連文書

- [Coding and Module Conventions](../09-coding-and-module-conventions.md) — Concept-owned operations / Tree-shaking の現行方針
- [Contexts and Domain](../02-contexts-and-domain.md)、[Transport and API Boundary](../05-transport-and-api-boundary.md)、[CQ UseCases and Execution](../03-cq-usecases-and-execution.md)
- [API Value Semantics](api-value-semantics.md)、[Capability Query Projection](capability-query-projections.md)
- [Japan Region / Spot / Destination](japan-region-spot-destination-search.md)、[Home Destination Typeahead](home-destination-region-typeahead.md)
- [Observability](observability-context-and-execution-failures.md) — production telemetry の設計と benchmark の区別

採用する変更は個別の実装 PR で正式仕様・Agent Rules・tests に反映する。本記録を現在の実装ルールにしない。
