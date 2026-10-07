import type { StoredTravelPlan } from './StoredTravelPlan'
import { StoredTravelPlanStatus } from './StoredTravelPlanStatus'
import type { TravelPlanPatchServerRequest } from '../schemas/TravelPlanPatchServerRequestSchema'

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
 * 現在の Prototype API 専用の in-memory persistence。process restart で保存値は失われる。
 * defensive copy を返し、Client の Reactive State / SSR request state とは区別する。
 */
export const TravelPlanStore = {
  /**
   * 保存済みプランの defensive copy を取得する。
   */
  findById(id: string): StoredTravelPlan | undefined {

    const plan = plans.get(id)
    return plan === undefined ? undefined : structuredClone(plan)
  },

  /**
   * 既存の title-only Rename。基本情報や description の presence を変更しない。
   */
  rename(id: string, title: string): StoredTravelPlan | undefined {
    return TravelPlanStore.update(id, { plan_title: title })
  },

  /**
   * JSON ingress 検証済みの PATCH を適用する。own property だけを保存値へ反映し、
   * description の null と highlights の [] を明示的な値として保持する。
   */
  update(id: string, request: TravelPlanPatchServerRequest): StoredTravelPlan | undefined {

    const plan = plans.get(id)

    if (plan === undefined) {
      return undefined
    }

    const updatedPlan: StoredTravelPlan = {
      ...plan,
      ...(Object.hasOwn(request, 'description') ? { description: request.description! } : {}),
      ...(Object.hasOwn(request, 'destination') ? { destination: request.destination! } : {}),
      ...(Object.hasOwn(request, 'end_date') ? { end_date: request.end_date! } : {}),
      ...(Object.hasOwn(request, 'highlights') ? { highlights: [...request.highlights!] } : {}),
      ...(Object.hasOwn(request, 'start_date') ? { start_date: request.start_date! } : {}),
      title: request.plan_title,
    }
    plans.set(id, updatedPlan)

    return structuredClone(updatedPlan)
  },
} as const
