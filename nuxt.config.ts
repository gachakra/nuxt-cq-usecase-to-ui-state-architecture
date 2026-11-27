import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
  compatibilityDate: '2026-09-06',

  // TypeScript 5+ standard decorators (TC39 Stage 3).
  // Nuxt lowers decorated methods for Client/SSR/Nitro through its Babel pipeline.
  experimental: {
    decorators: true,
  },

  imports: {
    autoImport: false,
  },

  devtools: {
    enabled: true,
  },

  dir: {
    layouts: 'ui/layouts',
    pages:   'ui/pages',
  },

  // PageModel を Page と colocate できるよう、route entrypoint は Vue SFC だけを収集する。
  pages: {
    pattern: '**/*.vue',
  },

  components: {
    dirs: [],
  },

  runtimeConfig: {
    public: {
      // NUXT_PUBLIC_TRACKING_ADAPTER によって起動時に上書きできる。
      trackingAdapter:        'in-memory',
      // GTM 連携を試すローカル開発用の擬似同意。実際の利用者同意ではない。
      trackingGtmDemoConsent: false,
    },
  },

  css: ['~/ui/assets/styles/main.css'],
})
