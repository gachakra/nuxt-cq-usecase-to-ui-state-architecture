import { vi } from 'vitest'

/**
 * Nuxtが生成するrequest-awareな$fetchをunit testで解決するためのstub。
 */
export const $fetch = vi.fn()
