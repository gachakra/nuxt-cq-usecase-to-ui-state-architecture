import { RepositoryErrorTranslation } from '~/framework/error/RepositoryErrorTranslation'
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
import { HttpResponseMapping } from '~/support/Http/HttpResponseMapping'

/**
 * Domain persistence port の HTTP adapter。複合 Budget Query と実体を二重化しない。
 */
export class CostEstimateHttpApi implements CostEstimateRepository {

  public constructor(private readonly apiClient: HttpApiClient) {}

  @RepositoryErrorTranslation(CostEstimateRepositoryError.from)
  public async list(planId: TravelPlanId): Promise<readonly CostEstimate[]> {

    const response = await this.apiClient.request(
        `/api/travel-plans/${encodeURIComponent(planId)}/cost-estimates`, {
          method:         HttpMethod.Get,
          responseSchema: CostEstimateResponseSchema.array(),
        })

    return HttpResponseMapping.apply(response, (data: typeof response.data) => {
      const estimates = data.map(CostEstimateMapper.toDomain)

      if (estimates.some(estimate => estimate.planId !== planId)) {
        throw new DomainInvariantError('inconsistent-estimate-response', 'Response belongs to a different plan.')
      }
      return estimates
    })
  }

  @RepositoryErrorTranslation(CostEstimateRepositoryError.from)
  public async create(input: CostEstimateInput): Promise<CostEstimate> {

    const response = await this.apiClient.request(
        `/api/travel-plans/${encodeURIComponent(input.planId)}/cost-estimates`, {
          method:         HttpMethod.Post,
          body:           CostEstimateMapper.toCreateRequest(input),
          requestSchema:  CostEstimateCreateRequestSchema,
          responseSchema: CostEstimateResponseSchema,
        })

    return HttpResponseMapping.apply(response, (data: typeof response.data) => {
      const estimate = CostEstimateMapper.toDomain(data)

      if (estimate.planId !== input.planId) {
        throw new DomainInvariantError('inconsistent-estimate-response', 'Created response belongs to a different plan.')
      }
      return estimate
    })
  }

  @RepositoryErrorTranslation(CostEstimateRepositoryError.from)
  public async update(id: CostEstimateId, changes: CostEstimateChanges): Promise<CostEstimate> {

    const response = await this.apiClient.request(
        `/api/cost-estimates/${encodeURIComponent(id)}`, {
          method:         HttpMethod.Patch,
          body:           CostEstimateMapper.toUpdateRequest(changes),
          requestSchema:  CostEstimateUpdateRequestSchema,
          responseSchema: CostEstimateResponseSchema,
        })

    return HttpResponseMapping.apply(response, (data: typeof response.data) => {
      const estimate = CostEstimateMapper.toDomain(data)

      if (estimate.id !== id) {
        throw new DomainInvariantError('inconsistent-estimate-response', 'Updated response belongs to a different estimate.')
      }
      return estimate
    })
  }

  @RepositoryErrorTranslation(CostEstimateRepositoryError.from)
  public async remove(id: CostEstimateId): Promise<void> {

    await this.apiClient.request(
        `/api/cost-estimates/${encodeURIComponent(id)}`,
        { method: HttpMethod.Delete }
    )
  }
}
