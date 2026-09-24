import type { UiError } from '~/contexts/Shared/presentation/view-models/UiError'
import { UiErrorSeverity } from '~/contexts/Shared/presentation/view-models/UiErrorSeverity'
import type { UseCaseError } from '~/contexts/Shared/usecases/errors/UseCaseError'
import { TravelPlanFindUseCaseErrorCode } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseErrorCode'
import { TravelPlanRenameUseCaseErrorCode } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseErrorCode'

/**
 * Converts traceable TravelPlan application failures into safe UI messages.
 */
export const TravelPlanErrorPresenter = {
  /**
   * Creates a rendering-oriented error while leaving diagnostics on the
   * Execution `failure` channel.
   */
  toUiError(error: UseCaseError): UiError {
    const isInputError = error.code === TravelPlanRenameUseCaseErrorCode.InvalidTitle
    const isRecoverable = isRecoverableCode(error.code)

    return {
      fieldErrors: isInputError
        ? { title: error.userMessage }
        : undefined,
      message: error.userMessage,
      retryable: isRecoverable,
      severity: isInputError
        ? UiErrorSeverity.Warning
        : UiErrorSeverity.Error,
    }
  },
} as const

function isRecoverableCode(code: string): boolean {
  return code === TravelPlanRenameUseCaseErrorCode.Conflict
    || code === TravelPlanRenameUseCaseErrorCode.Unavailable
    || code === TravelPlanRenameUseCaseErrorCode.Unexpected
    || code === TravelPlanFindUseCaseErrorCode.Unavailable
    || code === TravelPlanFindUseCaseErrorCode.Unexpected
}
