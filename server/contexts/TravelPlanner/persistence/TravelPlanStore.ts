import { v7 } from 'uuid'

import { TravelPlanSeeds } from '../seeds/TravelPlanSeeds'
import type { TravelPlanCreateRequest } from '../http/schemas/TravelPlanCreateRequestSchema'
import type { StoredTravelPlan } from './StoredTravelPlan'
import { StoredTravelPlanStatus } from './StoredTravelPlanStatus'
import type { TravelPlanUpdateRequest } from '../http/schemas/TravelPlanUpdateRequestSchema'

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
  create(request: TravelPlanCreateRequest): StoredTravelPlan {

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
   * title-only Rename。Content の他 field や description presence は変更しない。
   */
  rename(id: string, title: string): StoredTravelPlan | undefined {

    const plan = plans.get(id)
    if (plan === undefined) {
      return undefined
    }
    const renamed = { ...plan, title }
    plans.set(id, renamed)
    return structuredClone(renamed)
  },

  /**
   * 検証済み Content 全体を置換する。未知 ID なら保存せず、ID / status は既存値を保つ。
   * 同時編集の version 検査はない。Server restart で消える prototype の保存契約に留める。
   */
  replaceContent(id: string, request: TravelPlanUpdateRequest): StoredTravelPlan | undefined {

    const plan = plans.get(id)
    if (plan === undefined) {
      return undefined
    }

    const updatedPlan: StoredTravelPlan = {
      ...plan,
      description: request.description,
      destination: request.destination,
      end_date: request.end_date,
      highlights: [...request.highlights],
      start_date: request.start_date,
      title: request.plan_title,
    }
    plans.set(id, updatedPlan)
    return structuredClone(updatedPlan)
  },
} as const
