import { Errors } from '~/support/Error/Errors'

const causedBySeparator = 'Caused by:'

/**
 * process-local な technical log utility。
 *
 * Application boundary で Error を変換しても原因側の stack を失わないように、
 * `error()` は native cause chain に含まれる全 Error を一つの log entry として出力する。
 */
export const Loggers = {

  /**
   * Error 自身と native cause chain に含まれる全 stack を出力する。
   *
   * @param error log entry の起点となる Error。
   */
  error(error: Error): void {

    const output = Errors.causeChain(error)
      .map((currentError, index) => {
        const stack = currentError.stack
          ?? `${currentError.name}: ${Errors.extractMessage(currentError) ?? 'Unknown error'}`

        return index === 0
          ? stack
          : `${causedBySeparator}\n${stack}`
      })
      .join('\n')

    console.error(output)
  },
} as const
