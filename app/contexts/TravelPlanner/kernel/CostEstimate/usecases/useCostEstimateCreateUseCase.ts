import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import type { CostEstimate } from '../domain/entities/CostEstimate'
import { CostEstimate as CostEstimateValue } from '../domain/entities/CostEstimate'
import type { CostEstimateInput } from '../domain/CostEstimateInput'
import { Money } from '../../../shared/domain/Money'
import { TravelPlanId } from '../../TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '../../TravelPlan/domain/ids/TravelPlanVisitId'
import type { CostEstimateRepository } from '../domain/repositories/CostEstimateRepository'
import { useCostEstimateRepository } from '../providers/costEstimateRepository'
import { CostEstimateCreateUseCaseError } from './errors/CostEstimateCreateUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * 見積の登録を表す stateless な命令的 Application Operation。Vue lifecycle を所有しない。
 */
class CostEstimateCreateUseCase implements CommandUseCase<[input: CostEstimateInput], CostEstimate> {

  public constructor(private readonly repository: CostEstimateRepository) {}

  @UseCaseErrorTranslation(CostEstimateCreateUseCaseError.from)
  public async execute(input: CostEstimateInput): Promise<CostEstimate> {

    const validated = {
      ...input,
      planId: TravelPlanId.parse(input.planId),
      name: CostEstimateValue.parseName(input.name),
      amount: Money.create(
            input.amount?.amount ?? NaN,
            input.amount?.currency
      ),
      ...(input.visitId === undefined
            ? {}
            : { visitId: TravelPlanVisitId.parse(input.visitId) }),
    }

    return await this.repository.create(validated)
  }
}

/**
 * Provider-scoped Port を取得し、呼び出しごとに UseCase を構成する。
 */
export function useCostEstimateCreateUseCase():
    CommandUseCase<[input: CostEstimateInput], CostEstimate> {

  return new CostEstimateCreateUseCase(useCostEstimateRepository())
}
