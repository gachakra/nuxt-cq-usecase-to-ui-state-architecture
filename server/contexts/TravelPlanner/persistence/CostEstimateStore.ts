import { v7 } from 'uuid'
import { AppError } from '../../../../app/framework/error/AppError'
import { TravelPlanStore } from './TravelPlanStore'
import { CostEstimateResponseSchema } from '../http/schemas/CostEstimateSchemas'
import type { CostEstimateCreateRequest, CostEstimateUpdateRequest, CostEstimateResponse } from '../http/schemas/CostEstimateSchemas'

/**
 * Prototype の保存操作で区別する存在・関連・算術 failure。HTTP status はここに持たない。
 */
export class CostEstimateStoreError extends AppError {

  public readonly code = 'cost-estimate-store-failure'
  public constructor(
      public readonly kind: 'plan-not-found' | 'not-found' | 'invalid-visit' | 'overflow' | 'inconsistent',
      message: string,
      cause?: unknown
  ) {
    super({ message, cause })
  }
}

const estimates = new Map<string, CostEstimateResponse>()

/**
 * Process-local 見積 persistence。Visit 削除を購読せず historical association を保持する。
 * 全ての検証・clone を終えてから一回の Map mutation で確定する。
 */
export const CostEstimateStore = {
    list(planId: string): CostEstimateResponse[] {
      assertPlan(planId)
      return [...estimates.values()].filter(value => value.plan_id === planId).map(value => structuredClone(value))
    },
    create(planId: string, input: CostEstimateCreateRequest): CostEstimateResponse {
      assertPlan(planId)
      const id = v7()
      if (estimates.has(id)) {
        throw new CostEstimateStoreError('inconsistent', 'Generated estimate ID already exists.')
      }
      const candidate = CostEstimateResponseSchema.parse({
          id,
          plan_id: planId,
          name:    input.name,
          amount:  input.amount,
          visit:   resolveVisit(planId, input.visit_id),
      })
      assertTotal(candidate)
      return commit(candidate)
    },
    update(id: string, changes: CostEstimateUpdateRequest): CostEstimateResponse {
      const current = estimates.get(id)
      if (current === undefined) {
        throw new CostEstimateStoreError('not-found', 'Cost estimate was not found.')
      }
      assertPlan(current.plan_id)
      // 関連を変更しない PATCH は、既に削除された Visit snapshot もそのまま保つ。
      const candidate = CostEstimateResponseSchema.parse({
          ...current,
          ...(Object.hasOwn(changes, 'name') ? { name: changes.name } : {}),
          ...(Object.hasOwn(changes, 'amount') ? { amount: changes.amount } : {}),
          ...(Object.hasOwn(changes, 'visit_id') ? { visit: resolveVisit(current.plan_id, changes.visit_id) } : {}),
      })
      assertTotal(candidate)
      return commit(candidate)
    },
    remove(id: string): void {
      const value = estimates.get(id)
      if (value === undefined) {
        throw new CostEstimateStoreError('not-found', 'Cost estimate was not found.')
      }
      assertPlan(value.plan_id)
      estimates.delete(id)
    },
} as const

function assertPlan(planId: string): void {
  if (TravelPlanStore.findById(planId) === undefined) {
    throw new CostEstimateStoreError('plan-not-found', 'Travel plan was not found.')
  }
}

function resolveVisit(planId: string, visitId: string | null | undefined): CostEstimateResponse['visit'] {
  if (visitId === undefined || visitId === null) {
    return null
  }
  const plan = TravelPlanStore.findById(planId)!
  const visit = plan.visits.find(candidate => candidate.id === visitId)
  if (visit === undefined) {
    throw new CostEstimateStoreError('invalid-visit', 'The visit must be active and belong to this plan.')
  }
  return { id: visit.id, place_id: visit.place_id }
}

function assertTotal(candidate: CostEstimateResponse): void {
  let total = candidate.amount.value
  for (const existing of estimates.values()) {
    if (existing.plan_id === candidate.plan_id && existing.id !== candidate.id) {
      total += existing.amount.value
      if (!Number.isSafeInteger(total)) {
        throw new CostEstimateStoreError('overflow', 'The estimate total exceeds the safe integer range.')
      }
    }
  }
}

function commit(candidate: CostEstimateResponse): CostEstimateResponse {
  const stored = structuredClone(candidate)
  const result = structuredClone(stored)
  estimates.set(stored.id, stored)
  return result
}
