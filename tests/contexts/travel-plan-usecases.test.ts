import { describe, expect, it } from 'vitest'
import { createTravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/travel-plan-title'
import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/travel-plan'
import { createTravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/travel-plan-id'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/travel-plan-repository'
import { TravelPlanRepositoryError } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/travel-plan-repository-error'
import { GetTravelPlanQueryUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/get-travel-plan/get-travel-plan-query-use-case'
import { GetTravelPlanQueryUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/get-travel-plan/get-travel-plan-query-use-case-error'
import { RenameTravelPlanCommandUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/rename-travel-plan/rename-travel-plan-command-use-case'
import { RenameTravelPlanCommandUseCaseError } from '~/contexts/Travel/kernel/TravelPlan/usecases/rename-travel-plan/rename-travel-plan-command-use-case-error'

const plan: TravelPlan = {
  destination: '直島',
  endDate: '2026-10-14',
  highlights: ['美術館'],
  id: createTravelPlanId('demo'),
  startDate: '2026-10-11',
  status: 'draft',
  title: createTravelPlanTitle('秋の旅'),
}

describe('travel plan use cases', () => {
  it('returns a plan through the query use case', async () => {
    const repository = repositoryStub()
    const useCase = new GetTravelPlanQueryUseCase(repository, plan.id)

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
    const useCase = new GetTravelPlanQueryUseCase(repository, plan.id)

    const failure = await useCase.execute().catch(error => error)

    expect(failure).toBeInstanceOf(GetTravelPlanQueryUseCaseError)
    expect(failure.code).toBe('TRAVEL_PLAN_UNAVAILABLE')
    expect(failure.traceId).toBe('trace-123')
    expect(failure.cause).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.cause.cause).toBe(transportError)
  })

  it('maps invalid command input to a use-case-specific error', async () => {
    const useCase = new RenameTravelPlanCommandUseCase(repositoryStub(), plan.id)

    const failure = await useCase.execute({ title: '   ' }).catch(error => error)

    expect(failure).toBeInstanceOf(RenameTravelPlanCommandUseCaseError)
    expect(failure.code).toBe('INVALID_TITLE')
    expect(failure.cause.code).toBe('INVALID_TRAVEL_PLAN_TITLE')
  })
})

function repositoryStub(
  overrides: Partial<TravelPlanRepository> = {},
): TravelPlanRepository {
  return {
    findById: async () => plan,
    rename: async (_id, title) => ({ ...plan, title }),
    ...overrides,
  }
}

