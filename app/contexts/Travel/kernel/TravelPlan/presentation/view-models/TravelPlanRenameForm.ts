import type { TravelPlanOverview } from '~/contexts/Travel/kernel/TravelPlan/presentation/view-models/TravelPlanOverview'
import type { TravelPlanRenameInput } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanRenameInput'

/**
 * Presentation model for the title currently edited by the rename UI.
 *
 * This form is local, unsaved UI state. It is deliberately distinct from a
 * persisted Domain draft, which would require its own identity and lifecycle.
 */
export interface TravelPlanRenameForm {
  readonly title: string
}

/**
 * Standard construction and conversion operations for TravelPlanRenameForm.
 */
export const TravelPlanRenameForm = {
  /** Creates the empty form used before query data becomes available. */
  new(): TravelPlanRenameForm {
    return {
      title: '',
    }
  },

  /** Creates a form initialized from the read-only TravelPlan overview. */
  fromOverview(overview: TravelPlanOverview): TravelPlanRenameForm {
    return {
      title: overview.title,
    }
  },

  /** Derives an immutable form update from the current form. */
  copy(
    source: TravelPlanRenameForm,
    patch: Partial<TravelPlanRenameForm>,
  ): TravelPlanRenameForm {
    return {
      ...source,
      ...patch,
    }
  },

  /** Converts the presentation model to application input at submit time. */
  toInput(form: TravelPlanRenameForm): TravelPlanRenameInput {
    return {
      title: form.title,
    }
  },
} as const
