export default defineNuxtConfig({
  compatibilityDate: '2026-09-06',

  devtools: {
    enabled: true,
  },

  dir: {
    layouts: 'ui/layouts',
    pages: 'ui/pages',
  },

  components: [
    {
      path: '~/ui/components',
      pathPrefix: false,
    },
    {
      path: '~/ui/widgets',
      pathPrefix: false,
    },
  ],

  css: ['~/ui/assets/styles/main.css'],
})
