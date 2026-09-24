import { describe, expect, it } from 'vitest'

import { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/TravelPlanTitle'
import { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/Travel/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanRepositoryError } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanFindUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/TravelPlanFindUseCase'
import { TravelPlanRenameUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/TravelPlanRenameUseCase'
import { TravelPlanFindUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import { TravelPlanFindUseCaseErrorCode } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseErrorCode'
import { TravelPlanRenameUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'
import { TravelPlanRenameUseCaseErrorCode } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseErrorCode'

const plan = TravelPlan.new({
  destination: '直島',
  endDate: '2026-10-14',
  highlights: ['美術館'],
  id: TravelPlanId.parse('demo'),
  startDate: '2026-10-11',
  status: TravelPlanStatus.Draft,
  title: TravelPlanTitle.parse('秋の旅'),
})

describe('TravelPlan UseCases', () => {
  it('returns a plan through the query UseCase', async () => {
    const repository = repositoryStub()
    const useCase = new TravelPlanFindUseCase(repository, plan.id)

    await expect(useCase.execute()).resolves.toEqual({ plan })
  })

  it('keeps the repository failure as the cause of a query failure', async () => {
    const transportError = Object.assign(new Error('offline'), {
      data: { traceId: 'trace-123' },
      statusCode: 503,
    })
    const repository = repositoryStub({
      findById: async () => {
        throw TravelPlanRepositoryError.from(transportError)
      },
    })
    const useCase = new TravelPlanFindUseCase(repository, plan.id)

    const failure = await useCase.execute().catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanFindUseCaseError)
    expect(failure.code).toBe(TravelPlanFindUseCaseErrorCode.Unavailable)
    expect(failure.traceId).toBe('trace-123')
    expect(failure.cause).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.cause.cause).toBe(transportError)
  })

  it('maps invalid command input to a UseCase-specific error', async () => {
    const useCase = new TravelPlanRenameUseCase(repositoryStub(), plan.id)

    const failure = await useCase.execute({ title: '   ' }).catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanRenameUseCaseError)
    expect(failure.code).toBe(TravelPlanRenameUseCaseErrorCode.InvalidTitle)
    expect(failure.cause.code).toBe('INVALID_TRAVEL_PLAN_TITLE')
  })
})

function repositoryStub(
  overrides: Partial<TravelPlanRepository> = {},
): TravelPlanRepository {
  return {
    findById: async () => plan,
    rename: async (_id, title) => TravelPlan.copy(plan, { title }),
    ...overrides,
  }
}
