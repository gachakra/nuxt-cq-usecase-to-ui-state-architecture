# TravelPlan UUID v7 / Create / List — Implementation Brief

> **Status:** Draft PR 用の実装依頼・合意事項。コード実装前の計画であり、Architecture Specification ではない。
> **Base:** PR #37 merged main（`8170a9100aab2fce9671f7395eab09a6d21a68be`）
> **Source of Truth:** `AGENTS.md`, `docs/agent/`, `docs/architecture/`。この文書と衝突する場合は確定済みの Rules を優先する。

## Goal

`demo` という仮 ID と単一データだけの状態から、複数の旅行プランを **一覧 → 詳細 → 編集** で閲覧でき、**新規作成 → Server-side ID 発行 → 詳細へ遷移** できる Vertical Slice に進める。

**決定済み:** `TravelPlanId` は既存 Branded Type を維持。生成 ID は UUID v7。既存デモも固定 UUID v7 に移行し、固定デモを複数用意する。DB は導入せず現行の Server-side in-memory Store を使う。Create/List は CQ UseCase と Execution を通す。

## Scope / Development Instructions

### 1. ID Contract — Domain / Route / API

- `TravelPlanId` の既存 Brand と `TravelPlanId.parse()` を維持し、**canonical UUID v7** のみ受理する形式検証へ更新する。RFC 9562 の version=7 / variant も検証し、UUID v4 や適当な 36文字を通さない。
- 不透明な ID を `trim()` で別 ID に変換しない。大文字や余分な空白を受理するかは一意に規定する。提案は「lowercase の canonical text のみ受理、正規化なし・不正なら拒否」。
- UUID の検証に `uuid` 等の十分に検証された小さな依存を利用してよい。**生成は Server の新規作成時だけ**行い、Domain / UseCase / Vue Page で ID を勝手に生成しない。Node >=22 対応を確認する（`crypto.randomUUID()` は v4）。
- 型レベルの Brand に頼らず、Route、API の外部入力、transport response の各境界で適切に検証する。ID 不正・存在しない ID・一時障害を混同しない。API の invalid ID は 400、形式は正しく存在しない ID は 404 を基本とし、現行 API Error contract と整合させる。
- PR #37 の予約文字対策を維持。`<valid-uuid>%3Fother` / 二重エンコード / slash 等の raw URL が `<valid-uuid>` を誤参照または誤更新しないことを GET/PATCH と直接 SSR で回帰検証する。**ID grammar を厳しくするだけで SSR 補正 plugin や raw-path guard を先に削除しない**。
- `/travel-plans/[id]` と `/travel-plans/[id]/edit` の ID-dependent Page key / separate Query key 契約を維持する。

### 2. Fixed seed data

- `TravelPlanStore` に **固定 UUID v7 を持つ 4〜5 件（目安5件）** のサンプル旅行プランを登録する。既存の「瀬戸内・直島」も移行する。
- 全件が valid な UUID v7、異なる ID、適切な日付範囲・Status・description/highlights の有無を持つこと。表示・Form の variation をテストできるデータにする。
- Seed ID は生成済みの値を**固定値としてコミット**する。read/response mapping 時や process startup ごとに ID を発行しない。再起動後も同じサンプル URL が使えるようにする。
- 既存の `demo` 直参照（トップ `/`、legacy `/travel-plan/edit` リダイレクト、テスト、README、文書）を漏れなく移行する。トップの Rename デモ機能は今回無断で削除しない。固定 Seed ID とその参照を不整合にしない最小の方法を選び、Top の全面 redesign は別 PR とする。
- Store の Map と defensive copy、module-scoped prototype semantics を維持する。Persistent DB・auth・所有者管理は導入しない。

### 3. New CQ operations

- **`TravelPlanListUseCase`（Query）:** `TravelPlanRepository.list()` → HTTP `GET /api/travel-plans` → response schema / mapper → Domain の複数 TravelPlan。初回は pagination/filter を設けず全件取得。返却順を決定的にする（提案: `startDate` 昇順 + ID tie-break）。UUID v7 は作成時刻の概ねの順序であり、旅行日程順でも厳密な createdAt でもない。
- **`TravelPlanCreateUseCase`（Command）:** UI 入力を Application / Domain で検証 → `TravelPlanRepository.create(...)` → HTTP `POST /api/travel-plans`。Server Store の `create` 時だけ UUID v7 を発行・保存し、**発行済み ID を含む作成結果**を返す。入力は ID を含まない。初期 Status は下書きを基本とし、既存 Domain invariant を踏襲する。
- Query/Command UseCase は別 abstraction/file、Vue/Nuxt Reactive API に依存しない。Concrete UseCaseError `static from(...)` 等の既存 Error translation/cause tracing policy を守る。新機構や generic factory を先行導入しない。
- DTO、Server request/response、Zod schema と Domain/Presentation を区別する。既存 `TravelPlanHttpApi` / `TravelPlanMapper` / `HttpApiClient` に同じ責務で追加する。HTTP URL の `/:id` segment 組立ては `TravelPlanHttpApi` 内で重複を減らせるなら集約する。Page の URL は可能なら named route + params とし Router の encoding に委譲する（必須の大規模 router refactor は不要）。

### 4. UI pages / flow

```text
/                       既存の Overview / Rename（今回は保全）
/travel-plans           List（SSR enabled QueryExecution）
/travel-plans/new       Create（CommandExecution + Form）
/travel-plans/:id       既存 Detail
/travel-plans/:id/edit  既存 Edit
```

- **List Page:** 複数プランの名前・行先・日付・状態等を最低限表示し、各 Detail への SPA 遷移と Create への導線を持つ。loading/error/retry/empty state を QueryExecution の state から描画する。List 用 Query key を利用し、Detail / Edit と error・lifecycle を意図せず共有しない。
- **Create Page:** UI 用の `TravelPlanCreateForm` 等で未保存入力を管理し、既存 validation の適切な部分を再利用。編集用 Form を名前だけ流用しない。Command を `createCommandExecution` で実行し、重複クリックを防ぐ。成功したその invocation の output ID を使い、`watchCommandExecution` の completion を **navigation** という imperative UI reaction に接続して Detail へ SPA 遷移する。Command output を別 `ref` に mirror しない。失敗時は入力を保持し、適切な Error UI を出す。
- Create 後の Detail では新しい Plan が読み込めること。List へ戻ると追加分が確認できること（再訪時の実 GET / Query freshness を検証し、Query state の強制 clear 等の global 変更は避ける）。
- Top の内容・Hero・Rename UI は今回の対象外。既存 Top から List / Create への最低限の導線を追加してもよいが、全画面 UI redesign はしない。
- `/travel-plans/new` と dynamic `[id]` の routing、直接ロード / SSR / hydration / browser back-forward を確認する。

### 5. Tests and docs / Acceptance criteria

- `TravelPlanId.parse()`: valid UUID v7 / v4 / malformed variant / case / whitespace / `demo` / reserved characters を検証。Brand の型テストも必要なら更新。
- Store/API: fixed seed が複数あり immutable defensive copy、Create が毎回 unique UUID v7 を発行して永続化（同プロセス Map）、List / Find / Update に反映。create request / list response schema の成功・失敗、Error semantics。
- URL 回帰: reserved encoded ID / malformed percent / extra path segments から別 Plan の取得・更新が起きないこと。raw path 対策・SSR 補正を維持したまま regression passing。
- UI: List 初回 SSR、loading / empty / failure + retry、item→Detail、Create valid/invalid/save pending/failure/retry/success、作成 ID への遷移、一覧への再訪、Detail/Edit の既存機能と legacy URL を確認。
- `npm test`, `npm run typecheck`, `npm run build`, `git diff --check`。関連 Python tests がある場合は実行。可能なら production browser で API + SPA / SSR flow を再確認し、実際に実行した結果だけを報告する。
- README、実装記録を新しい Seed ID / Pages / HTTP endpoints に更新。仕様確定が必要な変更のみ `docs/architecture/` へ反映する。

## Out of scope / Separate follow-ups

- Detail / Edit の共通親 UI Layout と Form 表示の統一、ボタンや文言の全画面調整、Top の最終役割・デザインの再検討。
- 専用 404 ページの追加・Unknown ID を page-level 404 へ変更すること。現状の Detail/Edit **画面内 NotFound Error + Retry** 方針を維持する。存在しない Route は Nuxt 404 のまま。
- Unsaved Form Dirty / Navigation Guard / pending Command の cross-page policy（関連 PR #27 も別スコープ）。
- DB / persistent storage、認証認可、Pagination / Search / Filter、一般化した ID framework、Event bus 等。

## Dev work and review

1. 本文と Source of Truth を踏まえて scope を確認し、`TravelPlanId` の境界 / fixed Seed migration から進める。
2. Domain/Repository/API の Create/List を通し、UI は最小 Vertical Slice で完成させる。
3. 実装上重要な契約衝突は、既存 Architecture を置換せず、代替案と現 Architecture を維持する案を PR で説明する。
4. 完了したらテスト・実ブラウザ結果と未解決事項を PR Description へ反映してレビューを依頼する。Draft 解除・Merge は独断で行わない。
