/**
 * Raw application input accepted by TravelPlanRenameUseCase.
 *
 * Validation belongs to the UseCase boundary and is applied before the
 * repository receives a domain value.
 */
export interface TravelPlanRenameInput {
  readonly title: string
}
