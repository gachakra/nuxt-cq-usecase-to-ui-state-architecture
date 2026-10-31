import type { BudgetSettingRepository } from '../../domain/repositories/BudgetSettingRepository'
import type { BudgetSetting } from '../../domain/BudgetSetting'
import type { TravelPlanId } from '../../../../kernel/TravelPlan/domain/ids/TravelPlanId'
import type { Money } from '../../../../shared/domain/Money'
import { DomainInvariantError } from '../../../../shared/errors/DomainInvariantError'
import { BudgetSettingRepositoryError } from '../errors/BudgetSettingRepositoryError'
import { BudgetMapper } from '../mappers/BudgetMapper'
import { BudgetLimitRequestSchema, BudgetSettingResponseSchema } from '../schemas/BudgetSchemas'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'

/**
 * 任意上限の保存 Port。集計・複合取得は BudgetQuery の adapter が所有する。
 */
export class BudgetSettingHttpApi implements BudgetSettingRepository {

  public constructor(private readonly client: HttpApiClient) {}

  public async find(planId: TravelPlanId): Promise<BudgetSetting> {
    try {
      const response = await this.client.request(`/api/travel-plans/${encodeURIComponent(planId)}/budget/limit`, {
          method:         HttpMethod.Get,
          responseSchema: BudgetSettingResponseSchema,
      })
      const setting = BudgetMapper.toSetting(response)
      if (setting.planId !== planId) throw new DomainInvariantError('inconsistent-budget-setting-response', 'Response belongs to a different plan.')
      return setting
    }
    catch (error) { throw BudgetSettingRepositoryError.from(error) }
  }

  public async setLimit(planId: TravelPlanId, limit: Money | undefined): Promise<BudgetSetting> {
    try {
      const response = await this.client.request(`/api/travel-plans/${encodeURIComponent(planId)}/budget/limit`, {
          method:         HttpMethod.Put,
          body:           { limit: limit === undefined ? null : { value: limit.amount, currency: limit.currency } },
          requestSchema:  BudgetLimitRequestSchema,
          responseSchema: BudgetSettingResponseSchema,
      })
      const setting = BudgetMapper.toSetting(response)
      if (setting.planId !== planId) throw new DomainInvariantError('inconsistent-budget-setting-response', 'Response belongs to a different plan.')
      return setting
    }
    catch (error) { throw BudgetSettingRepositoryError.from(error) }
  }
}
