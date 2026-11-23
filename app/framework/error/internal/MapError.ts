import type { AppError } from '~/framework/error/AppError'

/**
 * Context側のConcrete Error.from()へ、例外の機械的な捕捉だけを委譲する。
 *
 * Browser / Server / Testのいずれでも同じJavaScriptとして実行できるよう、
 * transformが必要なDecorator構文は用いず、Operationを明示的に包む。
 *
 * - Converterの戻り値はAppErrorに限定する。
 * - 同期throwとnative Promiseのrejectionを変換し、正常な戻り値は保持する。
 * - Error分類・cause・traceId・Logging・CQ Execution semanticsは所有しない。
 * - Promise以外のthenableを新たにinterceptする一般化は行わない。
 *
 * @param convert Concrete Errorの意味変換。元のError identityはcause chainで保持する。
 * @param operation 呼び出し元のthis / 引数を閉包で捕捉した元の処理。
 */
export const MapError = {
  run<Output, ErrorType extends AppError>(
      convert: (error: unknown) => ErrorType,
      operation: () => Output,
  ): Output {
    try {
      const result = operation()

      if (result instanceof Promise) {
        return result.catch((error: unknown): never => {
          throw convert(error)
        }) as Output
      }

      return result
    }
    catch (error) {
      throw convert(error)
    }
  },
} as const
