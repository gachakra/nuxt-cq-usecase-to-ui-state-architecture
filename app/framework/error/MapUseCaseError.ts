import type { UseCaseError } from '~/framework/error/UseCaseError'
import { MapError } from '~/framework/error/internal/MapError'

/**
 * UseCaseのOperationを包み、lower-level failureをConcrete UseCaseErrorへ変換する。
 *
 * Converterの戻り値はUseCaseError subtypeで、RepositoryErrorはnominally別型。
 * Application Meaningの分類とoriginal cause / traceIdはConcrete from(error)が
 * 所有し、FrameworkはUI・Vue/Nuxt・CQ Execution semanticsへ関与しない。
 *
 * 標準Method Decoratorのtransform互換性に依存しない明示的Operation wrapper。
 */
export const MapUseCaseError = {
  run<Output>(convert: (error: unknown) => UseCaseError, operation: () => Output): Output {
    return MapError.run(convert, operation)
  },
} as const
