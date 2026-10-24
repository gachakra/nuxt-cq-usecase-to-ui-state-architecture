import { AppError } from '../../../../app/framework/error/AppError'

/**
 * 一括保存で参照された Place が存在しないことを表す。HTTP status と公開文言は route が所有する。
 */
export class TravelPlanPlaceNotFoundError extends AppError {

  public readonly code = 'TRAVEL_PLAN_PLACE_NOT_FOUND'

  public constructor(placeId: string) {
    super({ message: `The place ${JSON.stringify(placeId)} does not exist.` })
  }
}
