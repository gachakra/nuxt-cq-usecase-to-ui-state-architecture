import { defineEventHandler, readBody, setResponseStatus } from 'h3'

import { TravelPlanCreateRequestSchema } from '../../contexts/TravelPlanner/http/schemas/TravelPlanCreateRequestSchema'
import { TravelPlanResponseSchema } from '../../contexts/TravelPlanner/http/schemas/TravelPlanResponseSchema'
import { createTracedHttpError } from '../../contexts/TravelPlanner/http/createTracedHttpError'
import { TravelPlanHttpErrorCode } from '../../contexts/TravelPlanner/http/TravelPlanHttpErrorCode'
import { TravelPlanStore } from '../../contexts/TravelPlanner/persistence/TravelPlanStore'
import { assertTravelPlanCollectionPath } from '../../contexts/TravelPlanner/http/assertTravelPlanCollectionPath'
import { TravelPlanPlaceNotFoundError } from '../../contexts/TravelPlanner/persistence/TravelPlanPlaceNotFoundError'

/**
 * 入力を完全に検証した後だけ ID を発行・保存する。invalid POST は Map を変更しない。
 * id / status は client に指定させず、発行済み ID を持つ作成結果を201で返す。
 */
export default defineEventHandler(async (event) => {
  assertTravelPlanCollectionPath(event)
  const body = await readBody(event)
  const parsed = TravelPlanCreateRequestSchema.safeParse(body)
  if (!parsed.success) {
    throw createTracedHttpError(event, {
        code:          TravelPlanHttpErrorCode.InvalidCreateRequest,
        error:         parsed.error,
        publicMessage: 'The travel plan creation request is invalid.',
        statusCode:    422,
        statusMessage: 'Invalid request',
    })
  }

  try {
    const created = TravelPlanStore.create(parsed.data)
    const response = TravelPlanResponseSchema.parse(created)
    setResponseStatus(event, 201)
    return response
  }
  catch (error) {
    if (error instanceof TravelPlanPlaceNotFoundError) {
      throw createTracedHttpError(event, {
          code:          TravelPlanHttpErrorCode.PlaceNotFound,
          error,
          publicMessage: 'A selected place was not found.',
          statusCode:    404,
          statusMessage: 'Place not found',
      })
    }
    throw error
  }
})
