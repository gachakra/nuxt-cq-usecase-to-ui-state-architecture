import { defineNuxtPlugin } from '#imports'

import { createToastNotifications } from '~/ui/feedback/createToastNotifications'
import { ToastNotifications } from '~/ui/feedback/ToastNotifications'

/**
 * DOM を所有する Toast library の初期化を browser runtime に限定する。
 */
export default defineNuxtPlugin((nuxtApp) => {
  ToastNotifications.register(nuxtApp.vueApp, createToastNotifications(nuxtApp.vueApp))
})
