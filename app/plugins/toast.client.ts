import { defineNuxtPlugin } from '#imports'

import { createToastAdapter } from '~/ui/support/feedback/createToastAdapter'
import { Toast } from '~/ui/support/feedback/Toast'

/**
 * browser app の初期化時に Toast adapter を生成し、current app へ一度だけ登録する。
 * DOM を所有する library の初期化と終了処理を client boundary に限定する。
 */
export default defineNuxtPlugin((nuxtApp) => {
  Toast.register(nuxtApp.vueApp, createToastAdapter(nuxtApp.vueApp))
})
