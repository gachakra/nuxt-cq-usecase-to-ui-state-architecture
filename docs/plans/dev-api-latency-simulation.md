# Dev-only API Latency Simulation — 実装・検証計画

> Status: Planned / Draft PR 実装指示。
>
> この文書は PR 内で実装・観測を進めるための一時的な handoff であり、現在の Architecture Specification ではない。実装が確定したら必要な運用説明を適切な正式文書へ反映し、この一時文書は完了時に整理・削除する。

## 背景と目的

localhost の API 応答が速すぎると、QueryExecution / CommandExecution の Pending、Loading 表示、SSR 初回取得、SPA Navigation の体感と競合が観測しにくい。開発者が明示した場合に限り、TravelPlanner の `/api/` Request に待機時間を挿入し、**既存 UI の実動作を検証する**。

今回のゴールは遅延検証の安全で小さな仕組みを導入し、観測結果を記録すること。Loading や Navigation の大幅な設計変更をこの PR の前提にしない。

## Scope

- Nitro Server Boundary 内に薄い dev-only middleware（候補: `server/middleware/DevApiLatency.ts`）を設ける。
- **明示 Opt-in、既定 OFF、Production 無効**。CI や通常の Test Run も既定では遅延しない。
- Request Path は正確な `/api/` prefix のみ対象（必要なら `/api` 自体も考慮）。`/api-other`、Page HTML、Nuxt internal assets、静的ファイル、DevTools 等には作用させない。
- Server の待機のみとし、Request / Response の body・status・header・Error・traceId・HTTP DTO を変更しない。
- ローカル環境から操作しやすい Server-only configuration を最小限追加する。例: `DEV_API_DELAY_MS=500 npm run dev`。0 または未設定なら無効、非負の有限な整数だけを受け付け、必要に応じて上限（例: 2000ms）を設ける。異常値は明示的に無効化するか検出可能な形で拒否する。
- 遅延は HTTP ingress でのみ挿入し、Client Infrastructure / UseCase / CQ Execution に人工的な delay を入れない。Nuxt `server` / `lazy` Option や `createQueryExecution` API は今回変更しない。

## 実装前に確認すること

1. 既存の `server/middleware/TraceId.ts`、API route entrypoint、Nuxt/Nitro の request lifecycle を確認する。
2. Nitro middleware が Browser からの API Request と、SSR 中の内部 `$fetch('/api/...')` の双方で実際に呼ばれるかを**実測**する。内部 Fetch が異なる経路を通る場合は、SSR が遅延対象かどうかを結果として記録する。
3. 「server middleware なので必ず SSR fetch も遅延する」とは推測で断定しない。必要なら、追加機構のコストと今回の観測目的を Architect に相談する。

## 検証条件

### Safety / Correctness

- 既定 OFF：同一 API を通常どおり処理する。
- 明示 ON：`/api/travel-plans` と `/api/places` など既存 API で待機時間が確認できる。
- Path Boundary：`/api-other`、非 API ルート、アセットには遅延を入れない。
- Production：環境変数が誤って設定されても待機を実行しない。
- Invalid / zero / upper-bound 設定の挙動が予測可能でテストされている。
- Request Body や Error / Trace 情報、raw URL / encoded ID guard は従来どおり。
- 同時複数 Request を意図せず直列化しない。Module-level mutable lifecycle state を持たせない。
- 確認可能な middleware 単体テストと、実際の開発サーバーでの API 発火確認を追加する。

### UI の観測（実装と区別して報告）

遅延 ON/OFF の両方で、以下を可能な範囲で Browser から観測する。

- 初回 SSR 取得と Hydration（初期 HTML の表示タイミング、Loading / Error state）。
- SPA で Plan List → Detail → Edit 等へ移動する際の Transition と待機挙動。
- Place List / Edit での Query Pending と、API 読込失敗時の局所 Retry。
- Create / Edit / Visit Command の Pending、Full-screen / Local Loading、成功後の Query 更新。
- 複数 Request が重なったとき、古い completion が UI を不自然に戻さないか。

結果を「実装した遅延機構の検証」と「観測された UX 課題」に分けて報告する。UX に課題があれば具体的な再現手順と候補を記録し、`lazy: true` や Loading 改修の採否は**別の UI 改善 PR** で判断する。

## Non-goals / 避ける変更

- Form Dirty / Baseline、離脱警告 Modal、PR #27 の Modal/Toast lifecycle の実装。
- Query Key、Route Name、CQ Execution API、Concurrency Semantics、Server-side Transaction の無関連な変更。
- Generic Latency Framework、全 HTTP リクエスト共通の Hook、通信 Fault Simulation / Retry Framework の先行実装。
- Production に人工遅延を入れる機能や UI 上の新しい開発者設定画面。
- Dependabot / PR #58 の依存更新、Bot Workflow の変更。
- 観測前に `lazy: true` の一括適用やグローバル Loading UI の設計変更を行うこと。

## Ownership と進行

- **Developer**: Middleware・設定・テスト・最低限の運用説明・観測を実施。
- **Reviewer**: Production 安全性、Path Filter、SSR / Client 経路の検証、回帰を独立確認。
- **Designer**: **本 PR では参加不要**。UX 問題が具体化した後の UI 改善 PR で参加を検討。

既存 Architecture Rule と Imports Policy に従う。PR #58 の変更を先取りせず、現在の `main` を基準とする。#58 のマージ後に必要なら base の再同期を検討する。

## Done

- デフォルト OFF / Developer 明示 ON / Production 無効を自動テストまたは検証で示した。
- HTTP Path Boundary と既存 raw URL guard / Trace の非干渉を確認した。
- `npm test`、`npm run typecheck`、`npm run build`、`git diff --check` の結果を報告した。
- Browser による SSR / SPA の観測結果、未検証の点を整理した。
- 開発者向け有効化・無効化方法を README または適切な運用文書に簡潔に記録した。
- 必要な決定を正式文書へ反映したら、この一時 handoff 文書は削除・整理する。
- Reviewer による独立レビューを経て、最終マージは Architect / User が判断する。
