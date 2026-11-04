import { AppError } from '../../../../app/framework/error/AppError'

/**
 * 全体更新で既存 Visit の所属・Place の改変・削除済み ID の再利用を検出する Server 保存エラー。
 * HTTP status と安全な文言は route boundary が所有する。
 */
export class TravelPlanVisitInvalidError extends AppError {

  public readonly code = 'invalid-travel-plan-visit'

  public constructor() {
    super({ message: 'A retained visit must belong to the current plan and retain its place.' })
  }
}
