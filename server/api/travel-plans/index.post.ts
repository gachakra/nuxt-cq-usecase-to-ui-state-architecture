import { defineEventHandler, readBody, setResponseStatus } from 'h3'

import { TravelPlanCreateServerRequestSchema } from '../../schemas/TravelPlanCreateServerRequestSchema'
import { TravelPlanServerResponseSchema } from '../../schemas/TravelPlanServerResponseSchema'
import { createTracedHttpError } from '../../utils/createTracedHttpError'
import { TravelPlanHttpErrorCode } from '../../utils/TravelPlanHttpErrorCode'
import { TravelPlanStore } from '../../utils/TravelPlanStore'
import { assertTravelPlanCollectionPath } from '../../utils/assertTravelPlanCollectionPath'

/**
 * 入力を完全に検証した後だけ ID を発行・保存する。invalid POST は Map を変更しない。
 * id / status は client に指定させず、発行済み ID を持つ作成結果を201で返す。
 */
export default defineEventHandler(async (event) => {
  assertTravelPlanCollectionPath(event)
  const body = await readBody(event)
  const parsed = TravelPlanCreateServerRequestSchema.safeParse(body)
  if (!parsed.success) {
    throw createTracedHttpError(event, {
      code: TravelPlanHttpErrorCode.InvalidCreateRequest,
      error: parsed.error,
      publicMessage: 'The travel plan creation request is invalid.',
      statusCode: 422,
      statusMessage: 'Invalid request',
    })
  }

  const created = TravelPlanStore.create(parsed.data)
  const response = TravelPlanServerResponseSchema.parse(created)
  setResponseStatus(event, 201)
  return response
})
