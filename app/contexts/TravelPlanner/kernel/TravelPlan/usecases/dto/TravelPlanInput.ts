/**
 * Create / 全 Content 保存で共有する Application 入力。生の title を持ち、Domain / Form / DTO ではない。
 * description は任意。全 Content 保存では省略 / undefined のどちらも置換後に説明がないことを意味する。
 * HTTP の表現は Infrastructure が所有し、Input に null や PUT の required nullable を持ち込まない。
 * 共通の型を使っても UseCase / Error / Execution / Page の lifetime は別々に所有する。
 */
export interface TravelPlanInput {

  readonly description?: string | undefined

  readonly destination: string

  readonly endDate: string

  readonly highlights: readonly string[]

  readonly startDate: string

  readonly title: string
}
