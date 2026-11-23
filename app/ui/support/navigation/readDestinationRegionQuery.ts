import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'

/**
 * Create の初期値として、URL の反復可能な region query から有効な Region ID を読み取る。
 * 外部から与えられる URL を信頼せず、既知の地域を初出順で一度ずつ取り込む。
 */
export function readDestinationRegionQuery(query: unknown): RegionId[] {

  const entries = Array.isArray(query) ? query : [query]
  return [...new Set(entries.filter(RegionId.isValid))]
}
