import type { Place } from '../domain/entities/Place'
import type { PlaceRepository } from '../domain/repositories/PlaceRepository'
import { usePlaceRepository } from '../providers/placeRepository'
import { PlaceListUseCaseError } from './errors/PlaceListUseCaseError'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'

/**
 * Plan に依存せず場所を取得する stateless な Application Query。
 */
class PlaceListUseCase implements QueryUseCase<void, readonly Place[]> {

  public constructor(private readonly repository: PlaceRepository) {}

  public async execute(): Promise<readonly Place[]> {
    try {
      return await this.repository.list()
    }
    catch (error) {
      throw PlaceListUseCaseError.from(error)
    }
  }
}

/**
 * DI は取得境界で完了し、呼び出しごとに新しい操作を構成する。
 */
export function usePlaceListUseCase(): QueryUseCase<void, readonly Place[]> {
  return new PlaceListUseCase(usePlaceRepository())
}
