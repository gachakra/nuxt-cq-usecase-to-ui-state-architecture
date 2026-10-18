# Toast Feedback API / Provider contract（協議案）

> **Status: Discussion proposal / Not decided.**
>
> この文書は、[PR #29](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/29) で実装した Global Toast の**利用 API 命名**と**Provider 未登録時の挙動**だけを協議する。合意前に runtime code / tests / 確定済み Architecture Rules は変更しない。

## 背景

現在の構成:

```text
app/plugins/toast-notifications.client.ts
  → createToastNotifications(nuxtApp.vueApp)
  → ToastNotifications.register(nuxtApp.vueApp, adapter)

Page / watcher
  → ToastNotifications.use()
  → notifications.success(message) / notifications.error(uiError)

app/ui/feedback/
  ├─ ToastNotifications.ts           # UI-facing contract / DI
  └─ createToastNotifications.ts     # vue3-toastify adapter
```

`plugins/` は browser app への初期化・登録タイミング、`ui/feedback/` は UI-facing concept と adapter の責務を持つ。**この配置は維持**する。Nuxt の `$toast` に直接切り替える議題ではない。

現状の `ToastNotifications.use()` は `inject(key, serverNotifications)` を呼ぶ。この fallback は SSR では意図された no-op だが、Client に Provider がない構成ミスも silently no-op となり、発見しにくい。

検討する論点は以下の2点。

1. `ToastNotifications.use()` を `Toast.use()` と短くする。
2. **SSR の未登録だけ** no-op を許容し、Client の未登録は明示的な Error とする。

## 1. Concept naming: `Toast.use()`

推奨候補:

```ts
import { Toast } from '~/ui/feedback/Toast'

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

候補 A（推奨）: **UI-facing Concept 全体を `Toast` へ改名**。

- `app/ui/feedback/Toast.ts` を中心とし、`export interface Toast`（instance contract）と `export const Toast`（concept-owned `register / use` operations）を同名で定義する。
- 既存の `ToastNotifications.ts` は、新しい `Toast.ts` へ置き換える。利用側も `Toast.use()` に統一し、用途がない恒久 alias は残さない。
- `ToastNotificationOptions` は「通知ごとの設定」を表しているので、必要がなければ改名しない。Factory `createToastNotifications` は実装 adapter の生成を表すため、短さだけのために `createToast`（単一通知の生成と混同し得る）へ改名しない。
- `vue3-toastify` の小文字 `toast` と区別する。UI Page は library を直接 import しない。

候補 B: **利用 Facade のみ `Toast` にする**。

- UI-facing service の型を `ToastNotifications` のまま維持し、`Toast` は登録・取得のための namespace とする。
- 型と取得 API の概念名が分かれるため、IDE discoverability と consistency では候補 A に劣るが、変更範囲は小さくできる。

`Toast` が「個別の通知 1件」と「通知を表示する API」の両方に見えることや、Context-wide naming として単数形が適切かもレビュー対象とする。命名上の大きな問題がなければ A を推す。

## 2. Provider の SSR no-op / Client fail-fast

現在:

```ts
use(): ToastNotifications {
  return inject(key, serverNotifications)
}
```

これだと **SSR と Browser の Provider 未登録を区別できない**。

提案する挙動:

| Runtime | Provider あり | Provider なし |
| --- | --- | --- |
| Server (SSR) | 注入された API を返す | **stateless no-op** を返す |
| Client (Browser) | 注入された API を返す | **明示的な Error を throw** |

候補 A の改名を採用した場合の概念コード:

```ts
// app/ui/feedback/Toast.ts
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
    const toast = inject(key)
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

上記は **契約説明用の抜粋**であり、`ToastNotificationOptions` 等の既存型とファイル配置の実際の移行は合意後に行う。

- SSR no-op は **意図した server behavior**。DOM / library に依存せず request 間の状態共有や副作用を持たない。
- Client 未登録は **構成不備**。通常の UI Runtime で silently skip せず、原因を追える Error とする。
- 既存 `.client` plugin が browser app の Provider を登録する責務は維持する。
- `Toast.use()` は Vue の有効な injection context（Component setup 等）で使う。呼出し元が適切な context 外にいる問題をこの変更で隠蔽しない。
- Error class hierarchy を増やす必要はなく、これは Application-defined `AppError` ではなく Client app の配線ミスを表す native `Error` でよい。

### テスト検証案

1. Server で Provider 未登録: `Toast.use()` が stateless no-op を返し、成功・失敗通知で browser library / DOM を呼ばない。
2. Client で Provider 未登録: `Toast.use()` が明示的な Error を投げる（単に toast を silently drop しない）。
3. Client で Provider 登録済み: 同じ app の `Toast.use()` が登録された adapter を返し、`success / error` の型契約・既存挙動を維持する。
4. App / request 間の Provider の分離。Server request 間で Toast state を共有しない。
5. SPA navigation 後も、**通知済み** Toast は従来どおり残る。同じ message を複数回発行すれば個別通知となる。現行 library の lifetime / identity を変更しない。
6. 型検査・既存 Toast/Loading/TravelPlan Flow テスト・build・実 Browser の表示確認。

## Scope / Non-goals

- `Toast` の UI-facing contract と DI Boundary のみを変更する議論。UseCase / Domain / Execution は Toast を知らないままにする。
- `ui/feedback/` と `.client` Nuxt Plugin の責務配置は維持する。Nuxt `$toast` を新規導入しない。
- `vue3-toastify` の現在の通知 state / host / options、重複排除・表示時間・SPA lifetime は変更しない。
- Page を離れたあとに完了した Command の通知保証、Modal lifetime、reload outcome recovery は [PR #27](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/27) の別テーマ。
- [PR #37](https://github.com/gachakra/nuxt-cq-usecase-to-ui-state-architecture/pull/37) の Detail / Edit Navigation 実装とは切り離す。

## Review で決めたいこと

1. `Toast.use()` が UI feedback concept として自然か。`ToastNotifications` と比較して semantic ambiguity は問題になるか。
2. Interface と Concept Object の両方を `Toast` に揃える候補 A と、Facade 名だけを短くする候補 B のどちらがよいか。
3. SSR no-op / Client fail-fast は現在の plugin lifecycle に整合するか。Provider が見つからない場合のテストをどう構成するか。
4. 合意後はこの Draft PR で実装と docs / tests を更新するか、提案だけで閉じて別 PR に切るか。
