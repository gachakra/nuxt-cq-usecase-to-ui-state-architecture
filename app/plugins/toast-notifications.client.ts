import { defineNuxtPlugin } from '#imports'

import { createToastNotifications } from '~/ui/feedback/createToastNotifications'
import { Toast } from '~/ui/feedback/Toast'

/**
 * DOM を所有する Toast library の初期化を browser runtime に限定する。
 */
export default defineNuxtPlugin((nuxtApp) => {
  Toast.register(nuxtApp.vueApp, createToastNotifications(nuxtApp.vueApp))
})
