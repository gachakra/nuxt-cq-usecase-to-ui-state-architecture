import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { describe, expect, it, vi } from 'vitest'
import {
  createSSRApp,
  defineComponent,
} from 'vue'
import { renderToString } from 'vue/server-renderer'

import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import {
  TravelPlanRepositoryError,
  TravelPlanRepositoryErrorCode,
} from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import {
  TravelPlanFindUseCaseError,
  TravelPlanFindUseCaseErrorCode,
} from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import {
  TravelPlanRenameUseCaseError,
  TravelPlanRenameUseCaseErrorCode,
} from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'
import { useTravelPlanFindUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanRenameUseCase } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/useTravelPlanRenameUseCase'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'
import { AppError } from '~/framework/error/AppError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

const plan = TravelPlan.createWithPlaces({
    destinationRegionIds: ['shikoku'],
    endDate:     '2026-10-14',
    highlights:  ['美術館'],
    visits:      [],
    id:          TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789'),
    startDate:   '2026-10-11',
    status:      TravelPlanStatus.Draft,
    title:       TravelPlanTitle.parse('秋の旅'),
})

describe('TravelPlan UseCases', () => {
  it('returns a plan through the query UseCase', async () => {
    const repository = repositoryStub()
    const findById = vi.spyOn(repository, 'find')
    const { findUseCase } = await resolveUseCases(repository)

    await expect(findUseCase.execute(plan.id)).resolves.toBe(plan)
    expect(findById).toHaveBeenCalledExactlyOnceWith(plan.id)
  })

  it('keeps the repository failure as the cause of a query failure', async () => {
    const transportError = Object.assign(new Error('offline'), {
        data:       {
            data:       { traceId: 'trace-123' },
            statusCode: 503,
        },
        statusCode: 503,
    })
    const repository = repositoryStub({
        find: async () => {
          throw TravelPlanRepositoryError.from(new HttpApiError(transportError, 503))
        },
    })
    const { findUseCase } = await resolveUseCases(repository)

    const failure = await findUseCase
        .execute(plan.id)
        .catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanFindUseCaseError)
    expect(failure).toBeInstanceOf(AppError)
    expect(failure.code).toBe(TravelPlanFindUseCaseErrorCode.Unavailable)
    expect(failure.traceId).toBe('trace-123')
    expect(failure.cause).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.cause).toBeInstanceOf(AppError)
    expect(failure.cause.cause).toBeInstanceOf(HttpApiError)
    expect(failure.cause.cause.cause).toBe(transportError)
  })

  it('maps invalid command input to a UseCase-specific error', async () => {
    const { renameUseCase } = await resolveUseCases(repositoryStub())

    const failure = await renameUseCase
        .execute(plan.id, '   ')
        .catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanRenameUseCaseError)
    expect(failure.code).toBe(TravelPlanRenameUseCaseErrorCode.InvalidTitle)
    expect(failure.cause).toBeInstanceOf(RangeError)
  })

  it('composes a new UseCase instance for each acquisition', async () => {
    const useCases = await resolveUseCases(repositoryStub())

    expect(useCases.findUseCase).not.toBe(useCases.secondFindUseCase)
    expect(useCases.renameUseCase).not.toBe(useCases.secondRenameUseCase)
  })
})

interface ResolvedUseCases {

  readonly findUseCase: QueryUseCase<TravelPlanId, TravelPlan>

  readonly renameUseCase: ReturnType<typeof useTravelPlanRenameUseCase>

  readonly secondFindUseCase: QueryUseCase<TravelPlanId, TravelPlan>

  readonly secondRenameUseCase: ReturnType<typeof useTravelPlanRenameUseCase>
}

async function resolveUseCases(
    repository: TravelPlanRepository,
): Promise<ResolvedUseCases> {

  let resolved: ResolvedUseCases | undefined

  const Consumer = defineComponent({
      setup() {

        resolved = {
            findUseCase:         useTravelPlanFindUseCase(),
            renameUseCase:       useTravelPlanRenameUseCase(),
            secondFindUseCase:   useTravelPlanFindUseCase(),
            secondRenameUseCase: useTravelPlanRenameUseCase(),
        }

        return () => null
      },
  })

  const app = createSSRApp(Consumer)

  registerTravelPlanRepository(
      app,
      {},
      repository,
  )

  await renderToString(app)

  if (resolved === undefined) {
    throw new Error('TravelPlan UseCases were not resolved.')
  }

  return resolved
}

function repositoryStub(
    overrides: Partial<TravelPlanRepository> = {},
): TravelPlanRepository {
  return {
      list:   async () => [plan],
      create: async information => TravelPlan.create({ ...plan, ...information }),
      find:   async () => plan,
      rename: async (_id, title) => TravelPlan.create({ ...plan, title }),
      update: async (
          _id,
          content,
          placeIds
      ) => TravelPlan.create({
          ...content,
          id:     plan.id,
          status: plan.status,
          visits: placeIds.map(visit => ({ id: visit.id ?? TravelPlanVisitId.parse(visit.placeId), travelPlanId: plan.id, placeId: visit.placeId }))
      }),
      ...overrides,
  }
}
