import { defineEventHandler } from 'h3'

import { assertPlaceCollectionPath } from '../../contexts/TravelPlanner/http/assertPlaceCollectionPath'
import { PlaceResponseSchema } from '../../contexts/TravelPlanner/http/schemas/PlaceResponseSchema'
import { PlaceStore } from '../../contexts/TravelPlanner/persistence/PlaceStore'

/**
 * 登録済み Place の一覧。外部サービス検索や Client Domain の再利用は行わない。
 */
export default defineEventHandler((event) => {
  assertPlaceCollectionPath(event)
  return PlaceResponseSchema
      .array()
      .parse(PlaceStore.list())
})
