import { describe, expect, it } from 'vitest'
import {
  createSSRApp,
  defineComponent,
} from 'vue'
import { renderToString } from 'vue/server-renderer'

import { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/Travel/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import {
  TravelPlanRepositoryError,
  TravelPlanRepositoryErrorCode,
} from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { registerTravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/providers/travelPlanRepository'
import type { TravelPlanFindQuery } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanFindQuery'
import type { TravelPlanRenameInput } from '~/contexts/Travel/kernel/TravelPlan/usecases/dto/TravelPlanRenameInput'
import {
  TravelPlanFindUseCaseError,
  TravelPlanFindUseCaseErrorCode,
} from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanFindUseCaseError'
import {
  TravelPlanRenameUseCaseError,
  TravelPlanRenameUseCaseErrorCode,
} from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseError'
import { useTravelPlanFindUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/useTravelPlanFindUseCase'
import { useTravelPlanRenameUseCase } from '~/contexts/Travel/kernel/TravelPlan/usecases/useTravelPlanRenameUseCase'
import type { CommandUseCase } from '~/framework/cq-execution/usecases/CommandUseCase'
import type { QueryUseCase } from '~/framework/cq-execution/usecases/QueryUseCase'
import { AppError } from '~/framework/error/AppError'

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
    const { findUseCase } = await resolveUseCases(repository)

    await expect(findUseCase.execute({ planId: plan.id })).resolves.toBe(plan)
  })

  it('keeps the repository failure as the cause of a query failure', async () => {
    const transportError = Object.assign(new Error('offline'), {
      data: {
        data: { traceId: 'trace-123' },
        statusCode: 503,
      },
      statusCode: 503,
    })
    const repository = repositoryStub({
      findById: async () => {
        throw TravelPlanRepositoryError.from(transportError)
      },
    })
    const { findUseCase } = await resolveUseCases(repository)

    const failure = await findUseCase.execute({ planId: plan.id }).catch(error => error)

    expect(failure).toBeInstanceOf(TravelPlanFindUseCaseError)
    expect(failure).toBeInstanceOf(AppError)
    expect(failure.code).toBe(TravelPlanFindUseCaseErrorCode.Unavailable)
    expect(failure.traceId).toBe('trace-123')
    expect(failure.cause).toBeInstanceOf(TravelPlanRepositoryError)
    expect(failure.cause).toBeInstanceOf(AppError)
    expect(failure.cause.cause).toBe(transportError)
  })

  it('maps invalid command input to a UseCase-specific error', async () => {
    const { renameUseCase } = await resolveUseCases(repositoryStub())

    const failure = await renameUseCase.execute({
      planId: plan.id,
      title: '   ',
    }).catch(error => error)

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

  readonly findUseCase: QueryUseCase<TravelPlanFindQuery, TravelPlan>

  readonly renameUseCase: CommandUseCase<TravelPlanRenameInput, TravelPlan>

  readonly secondFindUseCase: QueryUseCase<TravelPlanFindQuery, TravelPlan>

  readonly secondRenameUseCase: CommandUseCase<TravelPlanRenameInput, TravelPlan>
}

async function resolveUseCases(
  repository: TravelPlanRepository,
): Promise<ResolvedUseCases> {

  let resolved: ResolvedUseCases | undefined

  const Consumer = defineComponent({
    setup() {
      resolved = {
        findUseCase: useTravelPlanFindUseCase(),
        renameUseCase: useTravelPlanRenameUseCase(),
        secondFindUseCase: useTravelPlanFindUseCase(),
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
    findById: async () => plan,
    rename: async (_id, title) => TravelPlan.copy(plan, { title }),
    ...overrides,
  }
}
