import { $fetch } from '#imports'
import type { FetchOptions } from 'ofetch'

import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { TraceId } from '~/support/Tracing/TraceId'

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

  return new HttpApiClient(async (request, options) => {

    // Decode と HTTP failure / retry policy は従来どおり ofetch に任せる。
    // Body と traceId は同じ応答から取得し、共有 state には保存しない。
    const response = await $fetch.raw(request, {
      body:   options.body as FetchOptions['body'],
      method: options.method,
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    })

    return {
      body:    response._data,
      traceId: TraceId.tryParse(response.headers.get('x-trace-id')),
    }
  })
}
