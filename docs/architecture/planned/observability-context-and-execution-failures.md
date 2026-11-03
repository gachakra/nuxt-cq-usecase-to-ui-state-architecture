# Observability Context と CQ Execution Failure Observation（PR #83 関連）

> **Status: Proposal / Under Review — 2026-11-04。今回の PR #83 は設計記録のみ。Sentry / Observability / Observer Port / CQ Framework 改名は実装しない。**
>
> 現行の [Logging and Observability](../07-logging-and-observability.md)、[Cross-Context Integration](../08-cross-context-integration.md)、[Structure and Ownership](../01-structure-and-ownership.md)、[CQ Specification](../03-cq-usecases-and-execution.md) に照らした将来候補。[Analytics Tracking](analytics-tracking-context.md) とは異なる責務。

## 1. Analytics / Observability / Support の境界

- \`Analytics/kernel/Tracking\`：ユーザー行動、UI 操作、コンバージョン、Marketing / Product Usage の意味を所有。UI から目的別 API で明示的に利用する。
- \`Observability/kernel/ErrorReporting\`：予期しない失敗の報告、Severity / Policy、データ開示、Sentry SDK への対応。\`Tracing\`、\`PerformanceMonitoring\` は必要になったら Kernel として追加する。
- \`framework/cq-execution\`：Query / Command の lifecycle、terminal failure observation の語彙を所有。具体的な Sentry を知らない。
- \`app/support/Logging/Loggers\`：Architecture-independent なログ整形と Console sink。Observability Context に全移動しない。

「Sentry という Vendor の小包」から開始せず \`ErrorReporting\` という役割を所有する。Kernel は最初から置けるが、単に2〜3ファイルなら Domain/UseCase/Repository/Infrastructure 全部を作る必要はない。Error Reporting の Policy が生まれた場合は別の coherent responsibility へ分離。

## 2. なぜ共通 Sentry Reporting を \`onFailure\` に置かないか

現行：
\`\`\`text
CommandUseCase throws original Error
  → createCommandExecution catches original Error
  → ExecutionLogger.commandFailed(same Error)
  → Loggers.error(same Error)
  → settle(failure with same Error)
  → CommandExecution.error / completion
  → watchCommandExecution.onFailure(UiError.from(error))
         → Toast / Modal / Focus / Navigation
\`\`\`

一般的な Sentry Error Reporting は raw Error/cause chain を持つ terminal observation point へ接続する方が合理的。\`onFailure\` は UI 向け \`UiError\` へ変換済みで、元の Error まで遡れない可能性がある。UI 個別の \`captureException\` では漏れ・重複が生じやすい。

Query は Nuxt/H3 wrapper を含めた Error を終端で観測し、Server との trace ID 連携や SSR→Client の安全な情報境界を守る。Direct UseCase caller / HTTP boundary の独立した終端処理を、CommandExecution の Failure と誤称しない。すべての想定済み Validation/Conflict を Sentry に送るわけではない。Expected/Unexpected の Policy は Observability が所有する。

## 3. Observer / Reporter Port と EventBus の具体的な違い

**広義には双方とも事象の通知。ただし Port は必ずしも Subscribe/Unsubscribe のある EventBus ではない。**

\`\`\`ts
// framework/cq-execution/contracts/ExecutionFailureObservation.ts （将来案）
export interface ExecutionFailureObservation {
    readonly error: Error
    readonly boundary: 'CommandExecution' | 'QueryExecution'
    readonly operation: string
}

// framework/cq-execution/contracts/ExecutionFailureObserver.ts （将来案）
export interface ExecutionFailureObserver {
    observe(event: ExecutionFailureObservation): void
}
\`\`\`

\`ExecutionLogger.commandFailed(error, useCase, invocationId)\` 等から、注入された Observer の \`observe()\` を best-effort で呼ぶのが候補。Composition Root が Concrete Adapter を接続する。返り値 \`void\` は「送信保証なし」を示すが、同期 throw と Promise rejection の両方の隔離は Concrete で実装・検証する。

\`\`\`ts
// concepts only — not current code
class CqExecutionFailureObserver implements ExecutionFailureObserver {
    constructor(private readonly reporter: ErrorReporter) {}

    observe(event: ExecutionFailureObservation): void {
        try {
            void Promise.resolve(this.reporter.report(event))
                .catch(() => { /* reporting failure cannot change original completion */ })
        }
        catch {
            // synchronous reporting failure also isolated
        }
    }
}
\`\`\`

\`EventBus\` 方式なら \`subscribe('command.failed', handler)\` → \`publish(event)\` を別に用意し Subscriber lifecycle / delivery を管理する。必要な動的購読者がないなら今回は過剰。複数送信先だけなら Composite Observer でも対応できる。EventBus と Observer は反対概念ではなく、**明示的な injected dependency と subscriber registry の違い**。

## 4. Integration Adapter の Ownership

\`\`\`text
Framework-owned ExecutionFailureObserver Port
    ↑ implements
Observability/kernel/ErrorReporting/CqExecutionFailureObserver
    → ErrorReporting policy / SentryErrorReporter
    ↑ construct/register
Nuxt Plugin or local Composition Root
\`\`\`

**Framework → Observability の具象 import を禁止**。Adapter が Framework の公開 Port を実装するのは自然なので、\`Observability/kernel/ErrorReporting/\` 内（必要なら \`infrastructure/\`）に置ける。毎回 \`app/integrations/\` というトップレベルを作る必要はない。

一方、TravelPlanner 固有の \`TravelPlanCreated\` と Observability の Breadcrumb 記録を結び付ける Adapter は**両 Context の公開契約**を理解する。この場合は外側の Composition/Integration Boundary を候補とする。発行元 Event Contract は TravelPlanner が所有し、他 Context が購読するという理由だけで global \`shared/\` に動かさない。Observability の Kernel に TravelPlanner 依存を無限に増やさない。

\`createCommandExecution(useCase, { failureObserver })\` 等は**候補 API**であり現行 API ではない。全 Execution を一律に注入変更するコスト、Nuxt AsyncData Query の観測点、per-app/per-request DI、Nuxt plugin での登録を比較してから最小構成を選ぶ。module-level mutable singleton Observer Registry は SSR request leakage の危険がある。

## 5. \`shared/\`、\`contracts/\`、\`support/\` と \`ExecutionStatus\`

現行：
\`\`\`text
cq-execution/
  command/...
  query/...
  shared/
    ExecutionStatus.ts
    ExecutionLogger.ts
  usecases/...
\`\`\`

設計候補：
\`\`\`text
cq-execution/
  command/...
  query/...
  contracts/
    ExecutionStatus.ts
    ExecutionFailureObserver.ts
    ExecutionFailureObservation.ts
  support/
    ExecutionLogger.ts
  usecases/...
\`\`\`

- \`contracts/\`：Query/Command に共通する契約、および外部 Adapter が実装する Port。\`shared\`（複数が使う場所）より Ownership が具体的。
- \`support/\`：CQ 実行に固有の補助機構。\`app/ui/support/\` と同じ local support の概念。\`app/support/\` は Architecture-independent 技術 utility なので混同しない。
- \`ExecutionLogger\` は CQ 固有の vocabulary を知るため、\`framework/cq-execution/support/\` が自然。
- 現行 \`QueryExecution.status\` / \`CommandExecution.status\` は \`ExecutionStatus\` を公開型として使用。**status を公開する限り \`ExecutionStatus\` を隠すために Magic String 化しない**。UI は \`isPending\`/\`isSuccess\` 等の公開 Flag を優先して import を減らせるが、公開型/値を削除する必要はない。
- Command 固有 \`CommandExecutionCompletionType\` は \`command/\` のまま。すべてを \`contracts\` へ移すわけではない。
- **このファイル移動・改名は今回実装しない。** 採用するなら import / test / docs を一括移行し、#82 の Formatting 差分との競合を調整する。

## 6. Policy、Error identity、No-throw、Privacy、SSR

- Observer/Reporter 失敗によって元の Query/Command の Error instance、Completion 回数、\`pending\`、\`status\`、\`data\`、UI Reaction を変更・抑制しない。原 Error を書き換えず、新しい Wrapper で trace を切断しない。
- Current \`Loggers\` は本番 Browser Console で無効。将来の Sentry Client Telemetry は別の明示的な送信 Policy / SDK initialization を必要とする。Console Logger を機械的に Sentry へ転送しない。
- Raw Error.message/stack/cause、Query key、Form Input、HTTP body、URL、token、userId 等は無条件に外部送信しない。Safe Code / traceId / errorId / severity / sampling / consent / retention を設計する。
- Client / Server / HTTP / Framework / Sentry automatic capture 間で同じ障害の二重報告を避ける。どこが報告の owner なのか、Expected errors の除外を明示する。
- Nuxt plugin / setup / SSR request identity と Browser runtime を区別し、module-scope mutable singleton を共有しない。Server-side Observability も導入するなら別の Server Runtime の Composition を検証する。

## 7. 将来の実装検証順

1. Sentry に報告したい具体的な失敗を1種類選び、自動収集だけで足りるか、明示的 Observer Port が必要かを検証。
2. Command raw Error / Query wrapped Error / HTTP terminal / direct caller を区別。Reporting Policy、重複、公開可能情報を定める。
3. 必要最小限の Framework Port と Observability Adapter を実装。Report の sync throw / rejected Promise でも元の CQ lifecycle を変えないテスト。
4. DI/SSR の request isolation、Browser-only SDK、Privacy/Consent、unconfigured/disabled、Error filtering を検証。
5. \`contracts/\` / \`support/\` の移動は別途採否を決定。独立 Reviewer と Formal Docs 整合後にだけ導入する。

**Observability は #83 の実装対象外。Analytics Tracking の Vertical Slice を先に進める。**
