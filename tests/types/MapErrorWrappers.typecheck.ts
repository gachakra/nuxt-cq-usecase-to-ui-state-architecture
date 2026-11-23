import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanFindUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { MapRepositoryError } from '~/framework/error/MapRepositoryError'
import { MapUseCaseError } from '~/framework/error/MapUseCaseError'
import { AppError } from '~/framework/error/AppError'

// Runtime transform不要の明示Wrapperについて、同期/非同期、戻り値とConverter制約を検査する。
class CheckedErrorWrapperUse {
  public constructor(private readonly prefix: string) {}

  public find(id: string, multiplier: number): Promise<string> {
    return MapUseCaseError.run(
        TravelPlanFindUseCaseError.from,
        async () => this.prefix + id.repeat(multiplier),
    )
  }

  public fetch(id: string): Promise<string> {
    return MapRepositoryError.run(
        TravelPlanRepositoryError.from,
        async () => this.prefix + id,
    )
  }

  public sync(input: string): string {
    return MapUseCaseError.run(TravelPlanFindUseCaseError.from, () => this.prefix + input)
  }

  public invalidConverters(): void {
    // @ts-expect-error Repository Error ConverterはUseCase Errorのnominal契約を満たさない。
    MapUseCaseError.run(TravelPlanRepositoryError.from, async () => '')

    // @ts-expect-error UseCase Error ConverterはRepository Errorのnominal契約を満たさない。
    MapRepositoryError.run(TravelPlanFindUseCaseError.from, () => '')

    // @ts-expect-error AppErrorだけではUseCase Errorとして広すぎる。
    MapUseCaseError.run((error: unknown): AppError => TravelPlanFindUseCaseError.from(error), () => '')
  }
}

void CheckedErrorWrapperUse
