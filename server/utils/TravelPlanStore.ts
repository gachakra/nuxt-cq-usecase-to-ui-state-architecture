import { v7 } from 'uuid'

import { TravelPlanSeeds } from './TravelPlanSeeds'
import type { TravelPlanCreateServerRequest } from '../schemas/TravelPlanCreateServerRequestSchema'
import type { StoredTravelPlan } from './StoredTravelPlan'
import { StoredTravelPlanStatus } from './StoredTravelPlanStatus'
import type { TravelPlanPatchServerRequest } from '../schemas/TravelPlanPatchServerRequestSchema'

const plans = new Map<string, StoredTravelPlan>(
  TravelPlanSeeds.map(plan => [plan.id, structuredClone(plan)]),
)

/**
 * 現在の Prototype API 専用の in-memory persistence。process restart で保存値は失われる。
 * defensive copy を返し、Client の Reactive State / SSR request state とは区別する。
 */
export const TravelPlanStore = {
  /**
   * 旅行開始日、同日の場合は ID の昇順で返す。UUID の時間順を旅行日程順と混同しない。
   * Collection / 各値とも clone し、呼出し元が Map 内の保存値を変更できないようにする。
   */
  list(): StoredTravelPlan[] {
    return [...plans.values()]
      .sort((left, right) => left.start_date.localeCompare(right.start_date) || left.id.localeCompare(right.id))
      .map(plan => structuredClone(plan))
  },

  /**
   * Server ingress で検証済みの新規入力を保存する。この呼出し時だけ UUID v7 を発行し、
   * status は Draft に固定する。process 内で保存し、返却値の変更は保存値に影響させない。
   */
  create(request: TravelPlanCreateServerRequest): StoredTravelPlan {

    const id = v7()
    if (plans.has(id)) {
      throw new Error('Generated TravelPlan ID already exists.')
    }

    const plan: StoredTravelPlan = {
      ...(Object.hasOwn(request, 'description') ? { description: request.description } : {}),
      destination: request.destination,
      end_date: request.end_date,
      highlights: [...request.highlights],
      id,
      start_date: request.start_date,
      status: StoredTravelPlanStatus.Draft,
      title: request.plan_title,
    }
    plans.set(id, plan)
    return structuredClone(plan)
  },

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
