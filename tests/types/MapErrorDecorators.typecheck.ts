import { BudgetQueryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetQueryError'
import { MapReadPortError } from '~/framework/error/MapReadPortError'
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

  @MapReadPortError(BudgetQueryError.from)
  public async findOverview(id: string): Promise<string> {
    return this.prefix + id
  }

  // @ts-expect-error Read Port Error は Repository Error と区別する。
  @MapRepositoryError(BudgetQueryError.from)
  public async wrongReadPortAsRepository(): Promise<void> {}

  // @ts-expect-error Repository Error は Read Port Error と区別する。
  @MapReadPortError(TravelPlanRepositoryError.from)
  public async wrongRepositoryAsReadPort(): Promise<void> {}

  // @ts-expect-error UseCase Error は Read Port Error と区別する。
  @MapReadPortError(TravelPlanFindUseCaseError.from)
  public async wrongUseCaseAsReadPort(): Promise<void> {}

  // @ts-expect-error Read Port Error は UseCase Error と区別する。
  @MapUseCaseError(BudgetQueryError.from)
  public async wrongReadPortAsUseCase(): Promise<void> {}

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
