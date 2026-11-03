import type { CostEstimateRepository } from '../../domain/repositories/CostEstimateRepository'
import type { CostEstimate } from '../../domain/entities/CostEstimate'
import type { CostEstimateInput } from '../../domain/CostEstimateInput'
import type { CostEstimateChanges } from '../../domain/CostEstimateChanges'
import type { CostEstimateId } from '../../domain/ids/CostEstimateId'
import type { TravelPlanId } from '../../../TravelPlan/domain/ids/TravelPlanId'
import { DomainInvariantError } from '../../../../shared/errors/DomainInvariantError'
import { CostEstimateRepositoryError } from '../errors/CostEstimateRepositoryError'
import { CostEstimateMapper } from '../mappers/CostEstimateMapper'
import { CostEstimateCreateRequestSchema, CostEstimateUpdateRequestSchema, CostEstimateResponseSchema } from '../schemas/CostEstimateSchemas'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'

/**
 * Domain persistence port の HTTP adapter。複合 Budget Query と実体を二重化しない。
 */
export class CostEstimateHttpApi implements CostEstimateRepository {

  public constructor(private readonly client: HttpApiClient) {}

  public async list(planId: TravelPlanId): Promise<readonly CostEstimate[]> {
    try {
      const response = await this.client.request(`/api/travel-plans/${encodeURIComponent(planId)}/cost-estimates`, {
          method:         HttpMethod.Get,
          responseSchema: CostEstimateResponseSchema.array(),
      })
      const estimates = response.map(CostEstimateMapper.toDomain)
      if (estimates.some(estimate => estimate.planId !== planId)) {
        throw new DomainInvariantError('inconsistent-estimate-response', 'Response belongs to a different plan.')
      }
      return estimates
    }
    catch (error) { throw CostEstimateRepositoryError.from(error) }
  }

  public async create(input: CostEstimateInput): Promise<CostEstimate> {
    try {
      const response = await this.client.request(`/api/travel-plans/${encodeURIComponent(input.planId)}/cost-estimates`, {
          method:         HttpMethod.Post,
          body:           CostEstimateMapper.toCreateRequest(input),
          requestSchema:  CostEstimateCreateRequestSchema,
          responseSchema: CostEstimateResponseSchema,
      })

      const estimate = CostEstimateMapper.toDomain(response)

      if (estimate.planId !== input.planId) {
        throw new DomainInvariantError('inconsistent-estimate-response', 'Created response belongs to a different plan.')
      }
      return estimate
    }
    catch (error) { throw CostEstimateRepositoryError.from(error) }
  }

  public async update(id: CostEstimateId, changes: CostEstimateChanges): Promise<CostEstimate> {
    try {
      const response = await this.client.request(`/api/cost-estimates/${encodeURIComponent(id)}`, {
          method:         HttpMethod.Patch,
          body:           CostEstimateMapper.toUpdateRequest(changes),
          requestSchema:  CostEstimateUpdateRequestSchema,
          responseSchema: CostEstimateResponseSchema,
      })
      const estimate = CostEstimateMapper.toDomain(response)

      if (estimate.id !== id) {
        throw new DomainInvariantError('inconsistent-estimate-response', 'Updated response belongs to a different estimate.')
      }
      return estimate
    }
    catch (error) { throw CostEstimateRepositoryError.from(error) }
  }

  public async remove(id: CostEstimateId): Promise<void> {
    try {
      await this.client.request(
          `/api/cost-estimates/${encodeURIComponent(id)}`,
          { method: HttpMethod.Delete }
      )
    }
    catch (error) { throw CostEstimateRepositoryError.from(error) }
  }
}
