import { RepositoryErrorTranslation } from '~/framework/error/RepositoryErrorTranslation'
import { ReadPortErrorTranslation } from '~/framework/error/ReadPortErrorTranslation'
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
import { HttpResponseMapping } from '~/support/Http/HttpResponseMapping'

/**
 * BudgetSetting の Domain Repository と BudgetOverview の Application Read Port を
 * 一つの HTTP Adapter で実現する。
 *
 * Port の責務 / 使用側の依存は混合しない。find / setLimit は BudgetSettingRepositoryError、
 * 複合取得は BudgetQueryError へ変換し、各境界固有の Error semantics と cause を保持する。
 * Vue / Nuxt の Reactive State や CQ Execution に依存せず、Promise-based HTTP I/O のみを行う。
 */
export class BudgetHttpApi implements BudgetSettingRepository, BudgetQuery {

  public constructor(private readonly apiClient: HttpApiClient) {}

  /** 上限なしと Plan 不在を区別し、応答を Schema / Mapper / Plan identity の順に検証する。 */
  @RepositoryErrorTranslation(BudgetSettingRepositoryError.from)
  public async find(planId: TravelPlanId): Promise<BudgetSetting> {

    const response = await this.apiClient.request(
        `/api/travel-plans/${encodeURIComponent(planId)}/budget/limit`, {
          method:         HttpMethod.Get,
          responseSchema: BudgetSettingResponseSchema,
        })

    return HttpResponseMapping.apply(response, (data: typeof response.data) => {
      const setting = BudgetMapper.toSetting(data)

      if (setting.planId !== planId) {
        throw new DomainInvariantError(
            'inconsistent-budget-setting-response',
            'Response belongs to a different plan.'
        )
      }
      return setting
    })
  }

  /** undefined は明示解除。保存応答も取得と同じ boundary で検証する。 */
  @RepositoryErrorTranslation(BudgetSettingRepositoryError.from)
  public async setLimit(planId: TravelPlanId, limit: Money | undefined): Promise<BudgetSetting> {

    const response = await this.apiClient.request(
        `/api/travel-plans/${encodeURIComponent(planId)}/budget/limit`, {
          method:         HttpMethod.Put,
          body:           { limit: limit === undefined ? null : { value: limit.amount, currency: limit.currency } },
          requestSchema:  BudgetLimitRequestSchema,
          responseSchema: BudgetSettingResponseSchema,
        })
    return HttpResponseMapping.apply(response, (data: typeof response.data) => {
      const setting = BudgetMapper.toSetting(data)

      if (setting.planId !== planId) {
        throw new DomainInvariantError(
            'inconsistent-budget-setting-response',
            'Response belongs to a different plan.'
        )
      }
      return setting
    })
  }

  /** 一つの Server snapshot を Application Output へ変換し、複合取得固有の失敗を保持する。 */
  @ReadPortErrorTranslation(BudgetQueryError.from)
  public async findOverview(planId: TravelPlanId): Promise<BudgetOverview> {

    const response = await this.apiClient.request(
        `/api/travel-plans/${encodeURIComponent(planId)}/budget`, {
          method:         HttpMethod.Get,
          responseSchema: BudgetOverviewResponseSchema,
        })

    return HttpResponseMapping.apply(response, (data: typeof response.data) => {
      const overview = BudgetMapper.toOverview(data)

      if (overview.plan.id !== planId) {
        throw new DomainInvariantError(
            'inconsistent-budget-response',
            'Response belongs to a different plan.'
        )
      }
      return overview
    })
  }
}
