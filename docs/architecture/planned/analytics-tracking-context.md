# Analytics Context — UI-oriented Tracking Vertical Slice（PR #83）

> **Status: Design record — 2026-11-04。作成画面の Tracking Slice の現行契約は [Cross-Context Integration](../08-cross-context-integration.md#analytics-tracking分析対象の記録) を参照。**
>
> 旧文書 `analytics-context-application-events.md` の設計方針を更新した後継文書。旧案は理由とともに後続 Slice に保留する。本書には実装前の検討と指示を記録する。
>
> Source of Truth: [Structure and Ownership](../01-structure-and-ownership.md)、[Contexts and Domain](../02-contexts-and-domain.md)、[CQ UseCases and Execution](../03-cq-usecases-and-execution.md)、[Presentation and UI](../04-presentation-and-ui.md)、[Logging and Observability](../07-logging-and-observability.md)、[Cross-Context Integration](../08-cross-context-integration.md)。Developer は `AGENTS.md` / `docs/agent/` と現行コードを確認する。

## 1. 要件の再確認と旧 Event 案の位置付け

旧 #83 案は「Server 保存確定 → TravelPlanner 所有 `TravelPlanCreated` → Publisher/Subscription → Analytics で Product Usage 記録・集計」。Domain Event と Application Event、発行点、保存と配送の gap、再送/冪等性、Outbox まで検証する方向だった。

対話で、ユーザーの実際の初期要件は **UI の Help Click・Plan Save Succeeded・その他の操作を GA4/GTM/Marketo Munchkin 等に送るための小さな Tracking API** と確認された。これらは「Server で発生した全 Plan 作成の authoritative fact」を配送する要件ではない。不要な Server-side Create UseCase / EventBus / Subscriptions を先に実装すると、Context 境界を検証することが目的化して実際の計測目的から離れる。

比較：
- **UI → Analytics の目的別 Operation（今回第一候補）**：発生時点が明確で最小。TravelPlanner の Domain / UseCase は Analytics を知らない。UI が複数 Context を Composition する。
- UI → GTM / Munchkin SDK 直呼び：最小だが Vendor API / event strings / privacy policy が UI へ漏れる。
- Client TravelPlanCreateUseCase → Event：HTTP 成功後に publish は可能だが、UI 操作を埋め込み、不要な Publisher/Subscription を導入する。
- Server 保存確定 → Event：Server authoritative fact を複数 Consumer が処理するなら自然。ただし今回の要求ではない。
- Outbox / Broker：Delivery guarantee が必要になった時の別の検証対象。今回不要。

**今回の実装に TravelPlanCreated、Application Event Dispatcher、Server-side Event 発行、in-memory ProductUsage 集計/Query、Sentry SDK は含めない。** Event 連携そのものは否定せず、別要件が生じた場合の独立 Slice に保留する。

## 2. 役割とデータフロー

```text
app/ui Page / PageModel / Widget
  ├─ TravelPlan CommandExecution.execute(...)
  │     └─ watchCommandExecution.onSuccess(savedPlan)
  │                └─ Analytics Tracking API
  └─ @click / UI Action ──→ Analytics Tracking API
                                 ↓
               Analytics Context / Tracking Kernel
               意味・呼出し契約・Consent/Privacy
                                 ↓
                Adapter (Fake/In-memory first)
                                 ↓
                GTM / GA4 / Munchkin (future)
```

- **Analytics**：どんな操作を「Tracking 対象の出来事」として定義し、どんな情報を呼出元に要求するか、送信先の Event 名や Payload、Consent、失敗隔離を所有。
- **UI**：実際のクリック・保存成功のタイミングを知り、目的別 Tracking を発火する責務を所有。
- **TravelPlanner**：Plan 作成・更新の Application Operation に集中。Analytics 具象依存を持たない。
- **CQ Execution**：Command completion は invocation-specific。共有 `status` が Pending の間にも個々の成功を通知できるため、成功計測は `onSuccess` が自然。`data` を別 `ref` に複製せず、UI Reaction として扱う。
- **Runtime**：Client SDK / Browser 環境前提の送信は Client Runtime に限定。SSR / hydration / duplicate mount / app instance scope に注意。UI-success tracking は Server 全体の事実と同一視しない。

## 3. Context / Kernel の最小配置

Context を最上位 Domain Boundary とし、Kernel は小さくても意味のある単位として維持する。Kernel に `usecases/`、`domain/`、`infrastructure/`、`providers/` を機械的に要求しない。後に責務が増えればその Kernel 内で分離できる。Capability は複数 Kernel を横断する独立した目的が必要になった場合のみ。

```text
app/
  contexts/
    TravelPlanner/kernel/TravelPlan/...    # 既存。Analytics 依存追加なし
    Analytics/
      kernel/
        Tracking/
          Tracking.ts                      # 意味ある公開 Operation contract（候補）
          useTracking.ts                   # UI が Tracking Dependency を取得する入口（採用）
          infrastructure/
            TrackingInMemoryAdapter.ts    # 既定の記録先
            TrackingGtmAdapter.ts         # Client Pluginから選べる開発用実装例
          TrackingEvent.ts                 # 内部 Event が実際に必要な場合のみ
          # 必要になったら infrastructure/Gtm...、Munchkin...
  plugins/
    tracking.client.ts                     # Browser adapter / DI 登録が必要なら
  ui/
    pages/...                              # 実際の Action owner
    components/...
    widgets/...
```

ファイル名は案であり、1 Export 1 File を形式的に要求しない。ただし責務が異なるものをファイル数削減のために束ねない。最初から Vendor SDK / DB / HTTP API / Dashboard / Generic EventBus を足さない。Fake / In-memory でも実際の Tracking 呼出し・Payload・回数をテスト可能にし、Console 出力だけを成果としない。Module-scope mutable state を SSR request 間で共有しない。

## 4. 公開 API は目的別。**`tracking.helpClick()` を採用**

今回のユーザー合意により、**UI からは `tracking.helpClick(...)` / `tracking.planSaveSucceeded(...)` のように、Tracking Dependency に属する目的別 Operation を呼ぶ**。`tracking.trackHelpClick()` は Concept と Operation で `track` が重複し、`tracking.track({ type: ... })` はイベント種別を UI に露出しがちなので、初回の公開形としては採用しない。

```ts
import { useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'

// setup / PageModel / Widget の適切な scope で依存を明示的に取得する。
const tracking = useTracking()

function onHelpClick(): void {
    tracking.helpClick({ userId })
    openHelp()
}

watchCommandExecution(planSaveCommand, {
    onSuccess: (plan) => {
        tracking.planSaveSucceeded({ planId: plan.id })
        toast.success('保存しました')
    },
})
```

**採用理由：**

- `toast.success()` と同様に、`tracking.helpClick()` は Conceptual Namespace が動詞の意味を補完し、冗長な `track` prefix を不要にする。
- `onHelpClick()` / `openHelp()` のような UI Action と `tracking.helpClick()` の **外部 Dependency 呼出し** が見た目から区別しやすい。
- `const tracking = useTracking()` と明示 Import から、Analytics Context への依存関係と取得 scope を IDE / code review で発見しやすい。Nuxt Auto Import には依存しない。
- Tracking 内では公開された Product / UI の意味、Event 名や Vendor Payload への Mapping、Consent と Failure Isolation を独立して進化させられる。
- `useTracking()` は必要な Dependency を取得する薄い UI-side Composable とし、実際の Tracking 送信・意味変換を Vue Reactive API に結合しない。Context 所有の API は複数 Kernel を無理にまとめる一般 Utility にしない。

**比較したが不採用の案：** `trackHelpClick({ userId })` という standalone function は単体で直接呼べる利点があり、議論段階では有力だった。しかし、今回の UI は Tracking を明示的な Dependency として示すこと、Toast 等との API 一貫性、Conceptual Namespace / IDE discoverability を優先する。**初回は standalone と Concept-owned の両公開 API を併設しない。** 技術的に standalone しか成立しない具体的な Runtime 要件が後で生じた場合に限り、理由を示して再検討する。

**未決の詳細：** 実際の `useTracking()` の DI / Client Runtime 対応、No-op / Fake の取得方法、`planSaveSucceeded` と `planCreateSucceeded` のどちらが適切かは、実在する Save/Create Operation の意味から決める。`helpClick` の例のためだけに架空の Help ボタンを追加しない。**公開メソッドの命名形式そのものは確定**している。

## 5. Tracking 実行と失敗隔離

- ボタン押下は「試行」、`CommandExecution.onSuccess` は「成功」。同じ Event にまとめない。
- `CommandExecution.execute()` の戻り値は failed/成功 `undefined` が曖昧になり得るので、必要な成功計測は invocation-specific completion を使う。
- `status` は Aggregate Lifecycle であり、並列 Command 成功を `status === Success` 監視で代用しない。
- Tracking の同期 throw と Promise rejection が、元の Command の結果・Completion・Toast・Focus・Navigation を変えないようにする。UI で送信成否を表示しないなら公開 Operation は `void` / best-effort / no-throw の形が有力。内部は必要な Failure 観測を行い、unhandled rejection を残さない。
- Vendor SDK 不在 / ad blocker / 未同意 / Client Runtime 以外 / initialization failure は予測可能な状況として扱う。
- `onFailure` は Toast など UI reaction の所有者であり、一般的な Sentry 共通報告は `UiError` への変換前の終端観測点から検討（[Observability Planned](observability-context-and-execution-failures.md)）。

## 6. Privacy・Vendor Mapping

Tracking の引数が `userId` や `planId` を含むことと、外部 Provider へそれを送信してよいことは**別の契約**。必要性、Consent、個人識別性、mask / pseudonymization、開示範囲を Analytics が判断する。Plan title、travel dates、raw Form、Error stack、token、HTTP body は自動送信しない。

```text
tracking.helpClick(...)
   → Analytics policy / approved payload
      → GTM adapter: Provider 固有 Event 名・Shape
      → Munchkin adapter: 別の Provider 仕様
```

これは構造例であって、Munchkin が GTM と完全同一の Event API を提供すると仮定しない。外部 Provider の実際の API、Consent、SDK 管理は導入時に確認。複数送信先、送信先ごとの Event 名、送信失敗方針は Analytics 内部で調整できる。初回は Fake/In-memory の呼出しを検証するだけでよい。

## 7. Developer 実装手順とテスト条件

1. Preflight：最新 main、#83 Branch、`AGENTS.md`、`docs/agent/`、Formal Architecture、実際の UI/Command を確認。#82 は別 Architect が担当中、無断で整形・Rebase・Force Push・Merge しない。
2. `Analytics/kernel/Tracking` に小さな公開目的別 `Tracking` 契約と `useTracking()` 取得入口、Adapter Port/具体実装を追加。必要なら Client plugin で DI scope に登録する。UseCase/Repository/Execution/EventBus/HTTP Route を機械的に増やさない。
3. **採用済みの `const tracking = useTracking()` → `tracking.helpClick()` 型を実装する**。UI からの Analytics Dependency が明示されるよう `useTracking` を明示 Import。standalone `trackHelpClick()` を並行実装しない。DI / SSR scope、Runtime、テスト時の Fake 差し替えを検証し、実装で見つかった制約を PR に報告する。
4. 既存の適切な Command `onSuccess` と 1つの実在 UI 操作から Tracking を呼ぶ。TravelPlanner UseCase / Domain へ Analytics import を持ち込まない。無理に Help ボタンを新設しない。
5. テスト：個別成功 invocation ごとの通知、並行 completion、Command failure 時は success tracking なし、試行と成功の区別、SSR/hydration、Client 初期化、Tracking sync throw / rejected Promise、未同意/SDK 無効、userId/planId の無断外部転送防止、Provider 中立の意味契約を検証。UI の State を鏡写しの `ref` に保存しない。
6. 実装で検証できた部分だけ Formal Architecture に同期。Independent Reviewer が Boundary / No-throw / Test / Privacy を確認し、最終 Merge はユーザー判断。Observability の将来実装をこの初回 Slice に混ぜない。

## 8. Application Event は必要になったら後続 Slice

Server で確定した全 Plan 作成を独立 Consumer へ伝えたい要件ができたら、TravelPlanner が所有する `TravelPlanCreated` の Domain/Application 分類、公開契約、Server 発行点、Composition Root、配送失敗、replay / eventId / idempotency、Process restart、Outbox を改めて評価する。

- Client で Response 成功を観測したことと、Server 永続化確定は異なる。
- 公開 Event Contract は発行元 Context が意味を所有し、複数 Consumer が使うだけで `shared/` に移動させない。
- Subscriber の Binding は両 Context の外側で行い、Event を偽装 RPC にしない。
- Observer Port の単純な呼出しと EventBus の動的 Pub/Sub は別の選択肢。どちらも広い意味では通知だが、この UI Tracking に購読は不要。

**初回 Slice の実装判断**

実在する旅行プラン作成画面で、操作可否の検証を通過した submit を `planCreateRequested()`、個別 Command 成功を `planCreateSucceeded()` として計測する。新規作成の動線に絞り、両方とも引数なしとした。Client app ごとの in-memory Adapter は種類別の件数を保持する。Observability と Server-side Event は後続の設計候補として扱う。
