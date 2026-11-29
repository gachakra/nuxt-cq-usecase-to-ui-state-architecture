import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import type { CostEstimate } from '../domain/entities/CostEstimate'
import { CostEstimate as CostEstimateValue } from '../domain/entities/CostEstimate'
import { CostEstimateId } from '../domain/ids/CostEstimateId'
import type { CostEstimateChanges } from '../domain/CostEstimateChanges'
import { Money } from '../../../shared/domain/Money'
import { TravelPlanVisitId } from '../../TravelPlan/domain/ids/TravelPlanVisitId'
import type { CostEstimateRepository } from '../domain/repositories/CostEstimateRepository'
import { useCostEstimateRepository } from '../providers/costEstimateRepository'
import { CostEstimateUpdateUseCaseError } from './errors/CostEstimateUpdateUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * 見積の変更を表す stateless な命令的 Application Operation。Vue lifecycle を所有しない。
 */
class CostEstimateUpdateUseCase implements CommandUseCase<[
  id: CostEstimateId,
  changes: CostEstimateChanges
],
    CostEstimate
> {

  public constructor(private readonly repository: CostEstimateRepository) {}

  @UseCaseErrorTranslation(CostEstimateUpdateUseCaseError.from)
  public async execute(id: CostEstimateId, changes: CostEstimateChanges): Promise<CostEstimate> {

    CostEstimateId.parse(id)

    if (Object.keys(changes).length === 0) {
      throw new RangeError('At least one change is required.')
    }

    const validated: CostEstimateChanges = {
      ...(Object.hasOwn(changes, 'name')
          ? { name: CostEstimateValue.parseName(changes.name ?? '') }
          : {}),
      ...(Object.hasOwn(changes, 'amount')
          ? { amount: Money.create(changes.amount?.amount ?? NaN, changes.amount?.currency) }
          : {}),
      ...(Object.hasOwn(changes, 'visitId')
          ? {
            visitId: changes.visitId === undefined
                         ? undefined
                         : TravelPlanVisitId.parse(changes.visitId),
          }
          : {}),
    }

    return await this.repository.update(id, validated)
  }
}

/**
 * Provider-scoped Port を取得し、呼び出しごとに UseCase を構成する。
 */
export function useCostEstimateUpdateUseCase():
    CommandUseCase<[id: CostEstimateId, changes: CostEstimateChanges], CostEstimate> {

  return new CostEstimateUpdateUseCase(useCostEstimateRepository())
}
