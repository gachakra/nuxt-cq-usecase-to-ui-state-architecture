import type { StoredTravelPlan } from './StoredTravelPlan'
import { StoredTravelPlanStatus } from './StoredTravelPlanStatus'

const plans = new Map<string, StoredTravelPlan>([
  ['demo', {
    destination: '瀬戸内・直島',
    end_date: '2026-10-14',
    highlights: ['朝のフェリー', '地中美術館', '海辺の夕食'],
    id: 'demo',
    start_date: '2026-10-11',
    status: StoredTravelPlanStatus.Draft,
    title: '島とアートをめぐる秋休み',
  }],
])

/**
 * In-memory persistence namespace used only by the current prototype API.
 *
 * Returned objects are cloned so route handlers cannot mutate stored state by
 * retaining a reference.
 */
export const TravelPlanStore = {
  /** Retrieves a defensive copy of one stored plan. */
  findById(id: string): StoredTravelPlan | undefined {

    const plan = plans.get(id)
    return plan === undefined ? undefined : structuredClone(plan)
  },

  /** Replaces a plan title and returns a defensive copy of the result. */
  rename(id: string, title: string): StoredTravelPlan | undefined {

    const plan = plans.get(id)

    if (plan === undefined) {
      return undefined
    }

    const updatedPlan: StoredTravelPlan = {
      ...plan,
      title,
    }
    plans.set(id, updatedPlan)

    return structuredClone(updatedPlan)
  },
} as const
