/**
 * Create / 全 Content 保存で共有する Application 入力。生の title を持ち、Domain / Form / DTO ではない。
 * description は own property を必須とし、undefined は明示的な値なし。POST ingress の省略可とは別契約。
 * 共通の型を使っても UseCase / Error / Execution / Page の lifetime は別々に所有する。
 */
export interface TravelPlanInput {

  readonly description: string | undefined

  readonly destination: string

  readonly endDate: string

  readonly highlights: readonly string[]

  readonly startDate: string

  readonly title: string
}
