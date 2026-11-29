import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import { CostEstimateId } from '../domain/ids/CostEstimateId'
import type { CostEstimateRepository } from '../domain/repositories/CostEstimateRepository'
import { useCostEstimateRepository } from '../providers/costEstimateRepository'
import { CostEstimateRemoveUseCaseError } from './errors/CostEstimateRemoveUseCaseError'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'

/**
 * 見積の削除を表す stateless な命令的 Application Operation。Vue lifecycle を所有しない。
 */
class CostEstimateRemoveUseCase implements CommandUseCase<[id: CostEstimateId], void> {

  public constructor(private readonly dependency: CostEstimateRepository) {}

  @UseCaseErrorTranslation(CostEstimateRemoveUseCaseError.from)
  public async execute(id: CostEstimateId): Promise<void> {

    CostEstimateId.parse(id)

    return await this.dependency.remove(id)
  }
}

/**
 * Provider-scoped Port を取得し、呼び出しごとに UseCase を構成する。
 */
export function useCostEstimateRemoveUseCase():
    CommandUseCase<[id: CostEstimateId], void> {

  return new CostEstimateRemoveUseCase(useCostEstimateRepository())
}
