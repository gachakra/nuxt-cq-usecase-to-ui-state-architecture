import type { HttpMethod } from '~/support/Http/HttpMethod'

/**
 * Minimal Promise-based HTTP dependency required by the repository adapter.
 *
 * Keeping this port independent from Nuxt prevents useFetch, Ref, and other UI
 * execution concerns from entering infrastructure.
 */
export type TravelPlanHttpClient = (
  request: string,
  options?: {
    readonly body?: Record<string, unknown>
    readonly method?: HttpMethod
  },
) => Promise<unknown>
