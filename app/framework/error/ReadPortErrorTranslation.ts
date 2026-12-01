import type { ReadPortError } from '~/framework/error/ReadPortError'
import { ErrorTranslation } from '~/framework/error/internal/ErrorTranslation'

/**
 * Application Read Port adapter の method で発生した failure を Concrete ReadPortError へ変換する。
 *
 * Repository と独立した Read Port の意味境界を保持するため、変換結果を ReadPortError に制約する。
 * Error の分類・cause・traceId は Concrete from(error) が所有し、共通の内部機構は例外捕捉だけを担う。
 */
export function ReadPortErrorTranslation(convert: (error: unknown) => ReadPortError) {
  return ErrorTranslation(convert)
}
