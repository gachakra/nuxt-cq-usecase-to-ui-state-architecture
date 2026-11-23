import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanFindUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { MapRepositoryError } from '~/framework/error/MapRepositoryError'
import { MapUseCaseError } from '~/framework/error/MapUseCaseError'
import { AppError } from '~/framework/error/AppError'

// 実行せず型検証する。Converterの静的な型と標準Method Decoratorのthis/引数/戻り値を固定する。
class CheckedErrorDecoratorUse {
  public constructor(private readonly prefix: string) {}

  @MapUseCaseError(TravelPlanFindUseCaseError.from)
  public async find(id: string, multiplier: number): Promise<string> {
    return this.prefix + id.repeat(multiplier)
  }

  @MapRepositoryError(TravelPlanRepositoryError.from)
  public async fetch(id: string): Promise<string> {
    return this.prefix + id
  }

  // @ts-expect-error Repository ErrorをUseCase Errorへ変換する関数には指定できない。
  @MapUseCaseError(TravelPlanRepositoryError.from)
  public async wrongUseCase(): Promise<void> {}

  // @ts-expect-error UseCase ErrorをRepository Errorへ変換する関数には指定できない。
  @MapRepositoryError(TravelPlanFindUseCaseError.from)
  public async wrongRepository(): Promise<void> {}

  // @ts-expect-error AppErrorへの変換だけではUseCase Errorのnominal契約を満たさない。
  @MapUseCaseError((error: unknown): AppError => TravelPlanFindUseCaseError.from(error))
  public async tooBroad(): Promise<void> {}
}

void CheckedErrorDecoratorUse
