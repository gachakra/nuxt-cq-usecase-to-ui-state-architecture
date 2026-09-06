import type { UiError } from '~/contexts/Shared/presentation/view-models/ui-error'
import type { UseCaseError } from '~/contexts/Shared/errors/use-case-error'

export const TravelPlanErrorPresenter = {
  toUiError(error: UseCaseError): UiError {
    const isInputError = error.code === 'INVALID_TITLE'
    const isRecoverable = [
      'CONFLICT',
      'TRAVEL_PLAN_UNAVAILABLE',
      'UNEXPECTED',
    ].includes(error.code)

    return {
      fieldErrors: isInputError
        ? { title: error.userMessage }
        : undefined,
      message: error.userMessage,
      retryable: isRecoverable,
      severity: isInputError ? 'warning' : 'error',
    }
  },
}

