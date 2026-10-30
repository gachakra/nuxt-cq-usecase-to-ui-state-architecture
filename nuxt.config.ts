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
        pages:   'ui/pages',
    },

    // PageModel を Page と colocate できるよう、route entrypoint は Vue SFC だけを収集する。
    pages: {
        pattern: '**/*.vue',
    },

    components: {
        dirs: [],
    },

    css: ['~/ui/assets/styles/main.css'],
})
