import { v7 } from 'uuid'

import { TravelPlanSeeds } from '../seeds/TravelPlanSeeds'
import type { TravelPlanCreateRequest } from '../http/schemas/TravelPlanCreateRequestSchema'
import type { StoredTravelPlan } from './StoredTravelPlan'
import { StoredTravelPlanStatus } from './StoredTravelPlanStatus'
import type { TravelPlanUpdateRequest } from '../http/schemas/TravelPlanUpdateRequestSchema'
import { TravelPlanVisitInvalidError } from './TravelPlanVisitInvalidError'
import { PlaceStore } from './PlaceStore'
import { TravelPlanPlaceNotFoundError } from './TravelPlanPlaceNotFoundError'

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

      assertPlaces(request.place_ids_to_visit)
      const id = v7()
      if (plans.has(id)) {
        throw new Error('Generated TravelPlan ID already exists.')
      }

      const plan: StoredTravelPlan = {
          id,
          status:                 StoredTravelPlanStatus.Draft,
          title:                  request.plan_title,
          destination_region_ids: [...request.destination_region_ids],
          start_date:             request.start_date,
          end_date:               request.end_date,
          ...(Object.hasOwn(request, 'description') ? { description: request.description } : {}),
          highlights:             [...request.highlights],
          visits:                 request.place_ids_to_visit.map(place_id => ({ id: v7(), place_id })),
      }
      return commit(plan)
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
      return commit(renamed)
    },

    /**
     * 検証済み Content / 訪問予定の全体を一レコードで置換する。未知 ID なら保存しない。
     * 置換前の Visit を暗黙に残さず、ID / status は既存値を保つ。
     * 同時編集の version 検査はない。Server restart で消える prototype の保存契約に留める。
     */
    replacePlan(id: string, request: TravelPlanUpdateRequest): StoredTravelPlan | undefined {

      const plan = plans.get(id)
      if (plan === undefined) {
        return undefined
      }
      assertPlaces(request.visits.map(visit => visit.place_id))
      const retainedIds = request.visits.flatMap(visit => visit.id === undefined
          ? []
          : [visit.id])
      if (new Set(retainedIds).size !== retainedIds.length) {
        throw new TravelPlanVisitInvalidError()
      }
      for (const visit of request.visits) {
        if (visit.id !== undefined && !plan.visits.some(current => current.id === visit.id && current.place_id === visit.place_id)) {
          throw new TravelPlanVisitInvalidError()
        }
      }
      const visits = request.visits.map(visit => ({ id: visit.id ?? v7(), place_id: visit.place_id }))

      const updatedPlan: StoredTravelPlan = {
          ...plan,
          title:                  request.plan_title,
          destination_region_ids: [...request.destination_region_ids],
          start_date:             request.start_date,
          end_date:               request.end_date,
          description:            request.description,
          highlights:             [...request.highlights],
          visits,
      }
      return commit(updatedPlan)
    },

    /**
     * Detail の個別操作も同じレコードを更新する。別の Relation Map に状態を重ねない。
     * 存在確認と候補の構築から確定まで同期的に行い、基本情報を変更しない。
     */
    replaceVisits(id: string, visits: StoredTravelPlan['visits']): StoredTravelPlan | undefined {

      const plan = plans.get(id)
      if (plan === undefined) {
        return undefined
      }
      assertPlaces(visits.map(visit => visit.place_id))
      return commit({ ...plan, visits })
    },
} as const

function assertPlaces(placeIds: readonly string[]): void {

  if (new Set(placeIds).size !== placeIds.length) {
    throw new RangeError('Duplicate places are not allowed in the current visit model.')
  }
  for (const placeId of placeIds) {
    if (PlaceStore.findById(placeId) === undefined) {
      throw new TravelPlanPlaceNotFoundError(placeId)
    }
  }
}

/**
 * Content / Visits は一つの確定用レコード。clone 等の失敗し得る処理を全て先に済ませ、
 * 一回の Map.set だけで確定する。例外時に片方だけを復元する transaction mechanism は不要。
 * process 内の同期保存保証であり、DB / 複数 process / 通信結果の保証ではない。
 */
function commit(candidate: StoredTravelPlan): StoredTravelPlan {

  const stored = structuredClone(candidate)
  const result = structuredClone(stored)
  plans.set(stored.id, stored)
  return result
}
