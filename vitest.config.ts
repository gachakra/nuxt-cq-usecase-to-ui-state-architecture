import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '#imports': fileURLToPath(new URL('./tests/stubs/nuxtImports.ts', import.meta.url)),
      '~': fileURLToPath(new URL('./app', import.meta.url)),
      '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  test: {
    coverage: {
      reporter: ['text', 'html'],
    },
    // Nuxt の compile-time flag を明示し、DOM の有無と runtime contract を混同しない。
    projects: [
      {
        define: { 'import.meta.server': false },
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/ui/ToastSsr.test.ts', 'tests/ui/TravelPlannerFeedbackSsr.test.ts'],
        },
      },
      {
        define: { 'import.meta.server': true },
        test: {
          name: 'ssr',
          environment: 'node',
          include: ['tests/ui/ToastSsr.test.ts', 'tests/ui/TravelPlannerFeedbackSsr.test.ts'],
        },
      },
    ],
  },
})
