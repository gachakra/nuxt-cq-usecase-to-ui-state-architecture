import { describe, expect, it } from 'vitest'

import { TravelPlanRepositoryError } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanFindUseCaseError } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { MapRepositoryError } from '~/framework/error/MapRepositoryError'
import { MapUseCaseError } from '~/framework/error/MapUseCaseError'
import { AppError } from '~/framework/error/AppError'
import { RepositoryError } from '~/framework/error/RepositoryError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import { UiError } from '~/framework/error/UiError'

class TestRepository {
  public constructor(
      private readonly request: (id: string) => Promise<string>,
  ) {}

  @MapRepositoryError(TravelPlanRepositoryError.from)
  public async find(id: string): Promise<string> {
    return this.request(id)
  }
}

class TestFindUseCase {
  public constructor(
      private readonly repository: TestRepository,
      private readonly prefix: string,
  ) {}

  @MapUseCaseError(TravelPlanFindUseCaseError.from)
  public async execute(id: string, suffix: string): Promise<string> {
    return this.prefix + await this.repository.find(id) + suffix
  }

  @MapUseCaseError(TravelPlanFindUseCaseError.from)
  public executeSync(input: string): string {
    if (input === '') {
      throw new RangeError('bad synchronous input')
    }
    return this.prefix + input
  }
}

describe('MapUseCaseError / MapRepositoryError standard method decorators', () => {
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

  it('すでにRepositoryErrorの場合は具体Converterのidentity policyを尊重する', async () => {
    const original = new Error('failure')
    const converted = TravelPlanRepositoryError.from(original)
    const repository = new TestRepository(async () => { throw converted })
    const failure = await repository.find('x').catch(error => error)
    expect(failure).toBe(converted)
    expect(failure.cause).toBe(original)
  })
})
