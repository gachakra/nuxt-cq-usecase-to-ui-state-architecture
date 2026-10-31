import type { BudgetQuery } from '../../usecases/queries/BudgetQuery'
import type { BudgetOverview } from '../../usecases/outputs/BudgetOverview'
import type { TravelPlanId } from '../../../../kernel/TravelPlan/domain/ids/TravelPlanId'
import { DomainInvariantError } from '../../../../shared/errors/DomainInvariantError'
import { BudgetQueryError } from '../errors/BudgetQueryError'
import { BudgetMapper } from '../mappers/BudgetMapper'
import { BudgetOverviewResponseSchema } from '../schemas/BudgetSchemas'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'

/**
 * Server projection を一回取得する Application Read Port の具象。Repository ではない。
 */
export class BudgetHttpQuery implements BudgetQuery {

  public constructor(private readonly client: HttpApiClient) {}

  public async findOverview(planId: TravelPlanId): Promise<BudgetOverview> {
    try {
      const response = await this.client.request(`/api/travel-plans/${encodeURIComponent(planId)}/budget`, {
          method:         HttpMethod.Get,
          responseSchema: BudgetOverviewResponseSchema,
      })
      const overview = BudgetMapper.toOverview(response)
      if (overview.plan.id !== planId) throw new DomainInvariantError('inconsistent-budget-response', 'Response belongs to a different plan.')
      return overview
    }
    catch (error) { throw BudgetQueryError.from(error) }
  }
}
