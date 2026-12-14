import { BudgetQueryError } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/errors/BudgetQueryError'
import { ReadPortErrorTranslation } from '~/framework/error/ReadPortErrorTranslation'
import { ReadPortError } from '~/framework/error/ReadPortError'
import { describe, expect, it } from 'vitest'

import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'
import { TravelPlanFindUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { TravelPlanRenameUseCaseError, TravelPlanRenameUseCaseErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'
import { RepositoryErrorTranslation } from '~/framework/error/RepositoryErrorTranslation'
import { UseCaseErrorTranslation } from '~/framework/error/UseCaseErrorTranslation'
import { AppError } from '~/framework/error/AppError'
import { RepositoryError } from '~/framework/error/RepositoryError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import { UiError } from '~/framework/error/UiError'

class TestRepository {
  public constructor(
      private readonly request: (id: string) => Promise<string>,
  ) {}

  @RepositoryErrorTranslation(TravelPlanRepositoryError.from)
  public async find(id: string): Promise<string> {
    return this.request(id)
  }
}

class TestFindUseCase {
  public constructor(
      private readonly repository: TestRepository,
      private readonly prefix: string,
  ) {}

  @UseCaseErrorTranslation(TravelPlanFindUseCaseError.from)
  public async execute(id: string, suffix: string): Promise<string> {
    return this.prefix + await this.repository.find(id) + suffix
  }

  @UseCaseErrorTranslation(TravelPlanFindUseCaseError.from)
  public executeSync(input: string): string {
    if (input === '') {
      throw new RangeError('bad synchronous input')
    }
    return this.prefix + input
  }
}

/** Command UseCaseと同じ複数引数・入力Validation・Repository failureの組合せを検証する。 */
class TestRenameCommand {
  public constructor(
      private readonly update: (id: string, title: string) => Promise<string>,
  ) {}

  @UseCaseErrorTranslation(TravelPlanRenameUseCaseError.from)
  public async execute(id: string, title: string): Promise<string> {
    if (title.trim() === '') {
      throw new TravelPlanInvariantError(TravelPlanInvariantErrorCode.InvalidTitleLength)
    }
    return this.update(id, title)
  }
}

class TestReadPort {

  public constructor(private readonly request: (id: string) => Promise<string>) {}

  @ReadPortErrorTranslation(BudgetQueryError.from)
  public async findOverview(id: string): Promise<string> {
    return this.request(id)
  }
}

describe('UseCaseErrorTranslation / RepositoryErrorTranslation / ReadPortErrorTranslation standard method decorators', () => {
  it('Read Port の固有 Error・cause・traceId・正常値を保持し、Repository Error と区別する', async () => {
    const success = new TestReadPort(async id => id)
    await expect(success.findOverview('id')).resolves.toBe('id')

    const original = Object.assign(new Error('private read failure'), { traceId: 'trace-read-port' })
    const port = new TestReadPort(async () => { throw original })
    const failure = await port.findOverview('id').catch(error => error)
    expect(failure).toBeInstanceOf(BudgetQueryError)
    expect(failure).toBeInstanceOf(ReadPortError)
    expect(failure).toBeInstanceOf(AppError)
    expect(failure).not.toBeInstanceOf(RepositoryError)
    expect(failure).not.toBeInstanceOf(UseCaseError)
    expect(failure.cause).toBe(original)
    expect(failure.traceId).toBe('trace-read-port')

    const mapped = BudgetQueryError.from(original)
    const retry = new TestReadPort(async () => { throw mapped })
    await expect(retry.findOverview('id')).rejects.toBe(mapped)
  })

  it('this binding、複数引数、正常時の戻り値を保持する', async () => {
    const useCase = new TestFindUseCase(
        new TestRepository(async id => id.toUpperCase()),
        'prefix-',
    )
    await expect(useCase.execute('abc', '-suffix')).resolves.toBe('prefix-ABC-suffix')
    expect(useCase.executeSync('value')).toBe('prefix-value')
  })

  it('Repository → UseCaseのPromise rejectionを各Concrete Errorで分類し、original causeとtraceIdを保持する', async () => {
    const original = Object.assign(new Error('private HTTP failure'), { traceId: 'trace-decorator' })
    const repository = new TestRepository(async () => { throw original })
    const useCase = new TestFindUseCase(repository, '')

    const failure = await useCase.execute('id', '').catch(error => error)
    expect(failure).toBeInstanceOf(TravelPlanFindUseCaseError)
    expect(failure).toBeInstanceOf(UseCaseError)
    expect(failure).toBeInstanceOf(AppError)
    expect(failure.cause).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.cause).toBeInstanceOf(RepositoryError)
    expect(failure.cause.cause).toBe(original)
    expect(failure.traceId).toBe('trace-decorator')
    expect(UiError.from(failure).userMessage).not.toContain('private HTTP failure')
  })

  it('同期throwも変換し、非Error値はConcrete Converterがoriginal causeへ保持する', async () => {
    const useCase = new TestFindUseCase(new TestRepository(async id => id), 'prefix-')
    expect(() => useCase.executeSync('')).toThrow(TravelPlanFindUseCaseError)
    try {
      useCase.executeSync('')
    }
    catch (failure) {
      expect(failure).toBeInstanceOf(TravelPlanFindUseCaseError)
      expect((failure as TravelPlanFindUseCaseError).cause).toBeInstanceOf(RangeError)
    }

    const thrown = { privateDetail: 'not Error' }
    const repository = new TestRepository(async () => { throw thrown })
    const failure = await repository.find('x').catch(error => error)
    expect(failure).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.cause).toBe(thrown)
  })

  it('Command-like methodのvalidationと非同期failureも同じError意味変換境界で扱う', async () => {
    const command = new TestRenameCommand(async (id, title) => id + ':' + title)
    await expect(command.execute('id', '新しいタイトル')).resolves.toBe('id:新しいタイトル')
    const invalid = await command.execute('id', '').catch(error => error)
    expect(invalid).toBeInstanceOf(TravelPlanRenameUseCaseError)
    expect(invalid.code).toBe(TravelPlanRenameUseCaseErrorCode.InvalidTitle)
    expect(invalid.cause).toBeInstanceOf(TravelPlanInvariantError)
    expect(invalid.cause.code).toBe(TravelPlanInvariantErrorCode.InvalidTitleLength)

    const technical = new Error('transport rejected')
    const failedCommand = new TestRenameCommand(async () => { throw technical })
    const failure = await failedCommand.execute('id', '有効').catch(error => error)
    expect(failure).toBeInstanceOf(TravelPlanRenameUseCaseError)
    expect(failure.cause).toBe(technical)
  })

  it('すでにRepositoryErrorの場合は具体Converterのidentity policyを尊重する', async () => {
    const original = new Error('failure')
    const converted = TravelPlanRepositoryError.from(original)
    const repository = new TestRepository(async () => { throw converted })
    const failure = await repository.find('x').catch(error => error)
    expect(failure).toBe(converted)
    expect(failure.cause).toBe(original)
  })
})
