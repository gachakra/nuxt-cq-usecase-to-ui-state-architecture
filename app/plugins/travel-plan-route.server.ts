import { defineNuxtPlugin, useRequestURL } from '#imports'

/**
 * ID-based TravelPlan Page の SSR route を、encoded request URL と一致させる。
 *
 * Nuxt 4.5.2 / H3 1.x は renderer に渡す前に path を decode し、ID 中の `%3F` を
 * query 区切りと誤認する。別 ID のデータを SSR / hydration で表示しないよう、この2画面の
 * 初期 route だけを router 初期化前に補正する。Query lifecycle / ID grammar は変更しない。
 * state は current request の ssrContext / payload のみ。上流の修正後に削除を検討する。
 */
export default defineNuxtPlugin({
    name: 'travel-plan-route',
    // built-in nuxt:router の pre (-20) より先に初期 URL を確定する。
    order: -30,
    setup(nuxtApp) {

      const requestURL = useRequestURL()
      if (!requestURL.pathname.startsWith('/travel-plans/') || nuxtApp.ssrContext === undefined) {
        return
      }

      const path = requestURL.pathname + requestURL.search
      nuxtApp.ssrContext.url = path
      nuxtApp.payload.path = path
    },
})
