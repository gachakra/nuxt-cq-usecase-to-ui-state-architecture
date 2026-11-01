import type { BudgetSetting } from '~/contexts/TravelPlanner/capabilities/Budgeting/domain/BudgetSetting'
import type { BudgetSettingRepository } from '~/contexts/TravelPlanner/capabilities/Budgeting/domain/repositories/BudgetSettingRepository'
import type { BudgetOverview } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/outputs/BudgetOverview'
import type { BudgetQuery } from '~/contexts/TravelPlanner/capabilities/Budgeting/usecases/queries/BudgetQuery'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { Money } from '~/contexts/TravelPlanner/shared/domain/Money'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { BudgetQueryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetQueryError'
import { BudgetSettingRepositoryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetSettingRepositoryError'
import { BudgetMapper } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/mappers/BudgetMapper'
import { BudgetLimitRequestSchema, BudgetOverviewResponseSchema, BudgetSettingResponseSchema } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/schemas/BudgetSchemas'
import { HttpApiClient } from '~/support/Http/HttpApiClient'
import { HttpMethod } from '~/support/Http/HttpMethod'

/**
 * BudgetSetting の Domain Repository と BudgetOverview の Application Read Port を
 * 一つの HTTP Adapter で実現する。
 *
 * Port の責務 / 使用側の依存は混合しない。保存操作は BudgetSettingRepositoryError、
 * 複合取得は BudgetQueryError へ変換し、各境界固有の Error semantics と cause を保持する。
 * Vue / Nuxt の Reactive State や CQ Execution に依存せず、Promise-based HTTP I/O のみを行う。
 */
export class BudgetHttpApi implements BudgetSettingRepository, BudgetQuery {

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
