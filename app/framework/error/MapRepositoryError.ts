import type { RepositoryError } from '~/framework/error/RepositoryError'
import { MapError } from '~/framework/error/internal/MapError'

/**
 * Repository adapterの処理を包み、technical failureをConcrete RepositoryErrorへ変換する。
 *
 * ConverterはRepositoryError subtypeを返す必要があり、UseCaseErrorとの取り違えは
 * nominal brandで型チェックされる。HTTP status / schema / cause / traceIdの解釈は
 * Concrete from(error)に委譲し、FrameworkはRepository固有の意味を知らない。
 *
 * 標準Method Decoratorをビルド時に変換できないNuxt/Vite/Vitest経路に依存せず、
 * 明示的なOperation wrapperとしてTest / SSR / Clientで同じ呼び出し形式を使用する。
 */
export const MapRepositoryError = {
  run<Output>(convert: (error: unknown) => RepositoryError, operation: () => Output): Output {
    return MapError.run(convert, operation)
  },
} as const
