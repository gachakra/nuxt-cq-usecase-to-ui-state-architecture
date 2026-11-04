import { $fetch } from '#imports'
import type { FetchOptions } from 'ofetch'

import { HttpApiClient } from '~/support/Http/HttpApiClient'

/**
 * この application の標準 transport である Nuxt の `$fetch` を使い、
 * HttpApiClient instance を新しく構築する Factory。
 *
 * `create` は引数で dependency を受け取ることではなく instance construction を表す。
 * current runtime / request に応じた configured client が必要なら、別の
 * `useXxxApiClient()` accessor がその composition を所有する。
 *
 * endpoint や認証などの接続先固有 policy は設定しない。呼び出しごとに新しい
 * instance を返し、Context の Provider が Repository の具象選択・生成を所有する。
 */
export function createHttpApiClient(): HttpApiClient {

  return new HttpApiClient((request, options) => $fetch(request, {
      // Nuxt 4.6 の typed fetch の body 型は、この transport adapter 内で閉じる。
      // request schema の検証済み値を変換せず渡し、HttpApiClient の unknown contract を保つ。
      body:   options.body as FetchOptions['body'],
      method: options.method,
  }))
}
