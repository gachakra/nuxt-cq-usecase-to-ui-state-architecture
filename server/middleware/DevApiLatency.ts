import { defineEventHandler } from 'h3'

/**
 * ローカル開発で明示した API request だけを待機させる観測用 middleware。
 * Nitro の compile-time dev flag で Production を無条件に除外する。
 * Request ごとに独立した timer を作り、body / URL / response / trace は変更しない。
 */
export default defineEventHandler(async (event) => {
  if (!import.meta.dev || process.env.CI) {
    return
  }

  // raw pathname を decode / normalize せず、既存 endpoint の URL guard へそのまま渡す。
  const pathname = event.node.req.url?.split('?')[0]
  if (pathname !== '/api' && !pathname?.startsWith('/api/')) {
    return
  }

  const configuredDelay = process.env.DEV_API_DELAY_MS ?? ''
  if (!/^\d+$/.test(configuredDelay)) {
    return
  }

  const delayMs = Number(configuredDelay)
  // typo や過大な設定で開発サーバーを長時間待たせない。範囲外は clamp せず無効にする。
  if (!Number.isSafeInteger(delayMs) || delayMs <= 0 || delayMs > 2000) {
    return
  }

  await new Promise<void>((resolve) => setTimeout(resolve, delayMs))
})
