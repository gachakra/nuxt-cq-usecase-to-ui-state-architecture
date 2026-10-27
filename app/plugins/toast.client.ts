import { defineNuxtPlugin } from '#imports'

// Toast は client plugin から起動時に DOM へ mount される。
// Style も同じ client boundary で読み込み、初回通知から fixed container と icon size を保証する。
import 'vue3-toastify/dist/index.css'

import { createToastAdapter } from '~/ui/support/feedback/createToastAdapter'
import { Toast } from '~/ui/support/feedback/Toast'

/**
 * browser app の初期化時に Toast adapter を生成し、current app へ一度だけ登録する。
 * DOM を所有する library の初期化と終了処理を client boundary に限定する。
 */
export default defineNuxtPlugin((nuxtApp) => {
  Toast.register(nuxtApp.vueApp, createToastAdapter(nuxtApp.vueApp))
})
