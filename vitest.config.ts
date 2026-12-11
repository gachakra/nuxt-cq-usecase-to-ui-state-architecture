import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Vitest has its own Vite config; Nuxt's experimental.decorators is not inherited.
  // Use the same Stage 3 semantics as Nuxt's built-in Babel lowering.
  plugins: [
    vue(),
    babel({
      presets: [{
        preset: () => ({
          plugins: [['@babel/plugin-proposal-decorators', { version: '2023-11' }]],
        }),
        rolldown: {
          filter: { code: '@' },
        },
      }],
    }),
  ],
  resolve: {
    alias: {
      '#components': fileURLToPath(new URL('./tests/stubs/nuxtComponents.ts', import.meta.url)),
      '#imports':    fileURLToPath(new URL('./tests/stubs/nuxtImports.ts', import.meta.url)),
      '~':           fileURLToPath(new URL('./app', import.meta.url)),
      '#shared':     fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  test:    {
    coverage: {
      reporter: ['text', 'html'],
    },
    // UI / SSR の Nuxt compile-time flag を明示する。
    // 通常の Node unit test へ client flag を波及させず、technical utility の runtime fixture を保つ。
    projects: [
      {
        define: { 'import.meta.server': false },
        test:   {
          name:        'unit',
          environment: 'node',
          include:     ['tests/**/*.test.ts'],
          exclude:     ['tests/ui/**', 'tests/server/**'],
        },
      },
      {
        define: { 'import.meta.dev': true },
        test:   {
          name:        'server-dev',
          environment: 'node',
          include:     ['tests/server/DevApiLatency.test.ts'],
        },
      },
      {
        define: { 'import.meta.dev': false },
        test:   {
          name:        'server-production',
          environment: 'node',
          include:     ['tests/server/DevApiLatencyProduction.test.ts'],
        },
      },
      {
        define: { 'import.meta.server': false, 'import.meta.client': true },
        test:   {
          name:        'ui',
          environment: 'node',
          include:     ['tests/ui/**/*.test.ts'],
          exclude:     ['tests/ui/ToastSsr.test.ts', 'tests/ui/TrackingSsr.test.ts', 'tests/ui/TravelPlannerFeedbackSsr.test.ts'],
        },
      },
      {
        define: { 'import.meta.server': true, 'import.meta.client': false },
        test:   {
          name:        'ssr',
          environment: 'node',
          include:     ['tests/ui/ToastSsr.test.ts', 'tests/ui/TrackingSsr.test.ts', 'tests/ui/TravelPlannerFeedbackSsr.test.ts'],
        },
      },
    ],
  },
})
