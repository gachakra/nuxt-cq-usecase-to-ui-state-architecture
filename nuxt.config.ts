import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
  compatibilityDate: '2026-09-06',

  imports: {
    autoImport: false,
  },

  devtools: {
    enabled: true,
  },

  dir: {
    layouts: 'ui/layouts',
    pages: 'ui/pages',
  },

  components: {
    dirs: [],
  },

  css: ['vue3-toastify/dist/index.css', '~/ui/assets/styles/main.css'],
})
