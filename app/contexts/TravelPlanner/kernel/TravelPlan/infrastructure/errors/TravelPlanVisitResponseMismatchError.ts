/**
 * Visit 追加の成功応答が要求した Place を指さないことを表す内部 technical failure。
 *
 * DTO と request の相関違反であり、Domain の Visit / Place invariant や
 * ユーザー入力の不備とは区別する。応答 trace は外側の ApiResponseMappingError が保持する。
 */
export class TravelPlanVisitResponseMismatchError extends Error {

  public constructor() {

    super('Visit response refers to a different place.')
    this.name = new.target.name
  }
}
