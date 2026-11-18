# Toast Feedback API / Provider contract（採用記録）

> **Status: Adopted / Implemented in this PR.**
>
> [PR #38](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/38) のレビューと実装指示に基づき、候補 A と SSR no-op / Client fail-fast を採用した。[追加の命名案](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/38#issuecomment-6263970615) に合わせ、factory と plugin の名前も揃えた。以下は変更前の課題・代替案を含む検討記録。現在の契約は [Presentation and UI](../04-presentation-and-ui.md#ui-feedbackloading--toast) と [Presentation Rules](../../agent/presentation-rules.md#13-ui-feedback) を参照する。

## 背景

変更前（[PR #29](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/29)）の構成:

```text
app/plugins/toast-notifications.client.ts
  → createToastNotifications(nuxtApp.vueApp)
  → ToastNotifications.register(nuxtApp.vueApp, adapter)

Page / watcher
  → ToastNotifications.use()
  → notifications.success(message) / notifications.error(uiError)

app/ui/support/feedback/
  ├─ ToastNotifications.ts           # UI-facing contract / DI
  └─ createToastNotifications.ts     # vue3-toastify adapter
```

`plugins/` は browser app への初期化・登録タイミング、`ui/support/feedback/` は UI-facing concept と adapter の責務を持つ。**この配置は維持**する。Nuxt の `$toast` に直接切り替える議題ではない。

変更前の `ToastNotifications.use()` は `inject(key, serverNotifications)` を呼んでいた。この fallback は SSR では意図された no-op だが、Client に Provider がない構成ミスも silently no-op となり、発見しにくかった。

今回の変更は以下の3点。

1. `ToastNotifications.use()` を `Toast.use()` と短くする。
2. **SSR の未登録だけ** no-op を許容し、Client の未登録は明示的な Error とする。
3. Adapter factory を `createToastAdapter`、browser plugin を `toast.client.ts` に揃える。

## 1. Concept naming: `Toast.use()`

採用した利用 API:

```ts
import { Toast } from '~/ui/support/feedback/Toast'

const toast = Toast.use()

updateCommand.watch({
  onSuccess() {
    toast.success('保存しました。')
  },
  onFailure(error) {
    toast.error(error)
  },
})
```

候補 A（採用）: **UI-facing Concept 全体を `Toast` へ改名**。

- `app/ui/support/feedback/Toast.ts` を中心とし、`export interface Toast`（instance contract）と `export const Toast`（concept-owned `register / use` operations）を同名で定義する。
- 既存の `ToastNotifications.ts` は、新しい `Toast.ts` へ置き換える。利用側も `Toast.use()` に統一し、用途がない恒久 alias は残さない。
- `ToastNotificationOptions` は「通知ごとの設定」を表しているので維持する。Factory は `createToastAdapter` とし、library を `Toast` contract へ適応する実装の生成を表す。単一通知の生成と混同し得る `createToast` は採用しない。
- `vue3-toastify` の小文字 `toast` と区別する。UI Page は library を直接 import しない。

候補 B（不採用）: **利用 Facade のみ `Toast` にする**。

- UI-facing service の型を `ToastNotifications` のまま維持し、`Toast` は登録・取得のための namespace とする。
- 型と取得 API の概念名が分かれるため、IDE discoverability と consistency では候補 A に劣るが、変更範囲は小さくできる。

`Toast` はここでは通知を表示する UI-facing API を表す。型と取得 API の discoverability / consistency を優先し、same-name companion convention に沿う A を採用した。

採用した配置と登録 API:

```text
app/plugins/toast.client.ts
app/ui/support/feedback/Toast.ts
app/ui/support/feedback/createToastAdapter.ts
```

```ts
// app/plugins/toast.client.ts
import { defineNuxtPlugin } from '#imports'

import { createToastAdapter } from '~/ui/support/feedback/createToastAdapter'
import { Toast } from '~/ui/support/feedback/Toast'

export default defineNuxtPlugin((nuxtApp) => {
  Toast.register(nuxtApp.vueApp, createToastAdapter(nuxtApp.vueApp))
})
```

`createToastAdapter` は browser app の初期化時に一度だけ呼ぶ生成・初期化 factory。
既存 library state の終了、`app.use` による初期化、`app.onUnmount` への cleanup 登録を伴うことを
JSDoc に明記する。`Toast.use()` からは呼ばず、取得のたびに library を再初期化しない。
`toast.client.ts` は `Toast` の browser 初期化・登録入口として名前を揃える。
旧 factory / plugin 名の恒久 alias は追加しない。

## 2. Provider の SSR no-op / Client fail-fast

変更前:

```ts
use(): ToastNotifications {
  return inject(key, serverNotifications)
}
```

これだと **SSR と Browser の Provider 未登録を区別できない**。

採用した挙動:

| Runtime | Provider あり | Provider なし |
| --- | --- | --- |
| Server (SSR) | 注入された API を返す | **stateless no-op** を返す |
| Client (Browser) | 注入された API を返す | **明示的な Error を throw** |

実装した contract の抜粋（`ToastNotificationOptions` の定義等は省略）:

```ts
// app/ui/support/feedback/Toast.ts
import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'

import type { UiError } from '~/framework/error/UiError'

export interface Toast {
  success(message: string, options?: ToastNotificationOptions): void
  error(error: UiError, options?: ToastNotificationOptions): void
}

const key: InjectionKey<Toast> = Symbol('Toast')
const serverToast: Toast = {
  success() {},
  error() {},
}

export const Toast = {
  register(app: App, adapter: Toast): void {
    app.provide(key, adapter)
  },

  use(): Toast {
    const toast = inject(key, undefined)
    if (toast !== undefined) {
      return toast
    }

    if (import.meta.server) {
      return serverToast
    }

    throw new Error('Toast provider is not registered in the client app.')
  },
}
```

通知ごとの設定は `ToastNotificationOptions` を維持し、library adapter の生成は `createToastAdapter` が所有する。

- SSR no-op は **意図した server behavior**。DOM / library に依存せず request 間の状態共有や副作用を持たない。
- Client 未登録は **構成不備**。通常の UI Runtime で silently skip せず、原因を追える Error とする。
- 既存 `.client` plugin が browser app の Provider を登録する責務は維持する。
- `Toast.use()` は Vue の有効な injection context（Component setup 等）で使う。呼出し元が適切な context 外にいる問題をこの変更で隠蔽しない。
- completion callback は setup で取得した API を使い、callback 内で `Toast.use()` を呼び直さない。
- `inject(key, undefined)` により、正常な SSR の未登録で Vue warning を出さない。引数なし default の `inject(key)` では warning が出るため、レビュー指摘に基づいて修正した。
- Error class hierarchy を増やす必要はなく、これは Application-defined `AppError` ではなく Client app の配線ミスを表す native `Error` でよい。

### 検証範囲

1. Server で Provider 未登録: 有効な setup context の `Toast.use()` が warning なしで stateless no-op を返し、成功・失敗通知で browser library / DOM を呼ばない。
2. Client で Provider 未登録: `Toast.use()` が明示的な Error を投げる（単に toast を silently drop しない）。
3. Server / Client で Provider 登録済み: 同じ app の `Toast.use()` が登録された adapter 自体を返し、`success / error` の型契約・既存挙動を維持する。
4. App / request 間の Provider の分離。Server request 間で Toast state を共有しない。
5. SPA navigation 後も、**通知済み** Toast は従来どおり残る。同じ message を複数回発行すれば個別通知となる。現行 library の lifetime / identity を変更しない。
6. 型検査・既存 Toast/Loading/TravelPlan Flow テスト・build・実 Browser の表示確認。

Nuxt を起動しない Vitest では、projects の `define` で `import.meta.server` を明示する。
SSR suite は `true`、他の unit / UI suite は `false` とし、Node / happy-dom の有無だけで server 分岐を推測しない。

## Scope / Non-goals

- `Toast` の UI-facing contract と DI Boundary のみを変更する。UseCase / Domain / Execution は Toast を知らないままにする。
- `ui/support/feedback/` と `.client` Nuxt Plugin の責務配置は維持する。Nuxt `$toast` を新規導入しない。
- `vue3-toastify` の現在の通知 state / host / options、重複排除・表示時間・SPA lifetime は変更しない。
- Page を離れたあとに完了した Command の通知保証、Modal lifetime、reload outcome recovery は [PR #27](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/27) の別テーマ。
- [PR #37](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/37) の Detail / Edit Navigation 実装とは切り離す。

## 採用判断

1. UI-facing API の concept 名は `Toast` とし、Interface と Concept Object の両方を揃える候補 A を採用する。旧名の恒久 alias は残さない。
2. Factory を `createToastAdapter`、plugin を `toast.client.ts` とし、`Toast` contract と実装の生成・初期化・登録の分担を名前にも表す。`ToastNotificationOptions` と `ui/support/feedback/` は維持する。
3. `.client` plugin が Page setup より前に登録する既存 lifecycle を維持する。SSR の未登録だけ no-op、Client の未登録は native Error とする。
4. 正常な SSR fallback の未登録 warning を抑え、runtime flag を明示した suite で登録済み / 未登録と app / request 分離を検証する。
5. この Draft PR で runtime / tests / 確定 docs を揃える。PR #37 の Detail / Edit Navigation は含めない。
