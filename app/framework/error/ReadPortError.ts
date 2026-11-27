import { AppError } from '~/framework/error/AppError'

/**
 * Application Read Port の失敗を表す Framework 契約。
 *
 * 用途別 Projection の取得境界に属し、Domain Repository の失敗や
 * UseCase の Application Meaning とは区別する。
 * 具体的な Error code / cause / traceId の構築は Context の Error が所有する。
 */
export abstract class ReadPortError extends AppError {

  /** 他の Error boundary との Converter の取り違えを型で検出する。Runtime field は生成しない。 */
  private declare readonly __readPortErrorBrand: void
}
