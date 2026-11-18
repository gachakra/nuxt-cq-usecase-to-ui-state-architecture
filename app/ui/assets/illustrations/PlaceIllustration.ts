import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import chichuArtMuseum from '~/ui/assets/illustrations/chichu-art-museum.svg'
import fushimiInari from '~/ui/assets/illustrations/fushimi-inari.svg'
import journeyLandscape from '~/ui/assets/illustrations/journey-landscape.svg'
import kiyomizuDera from '~/ui/assets/illustrations/kiyomizu-dera.svg'

const illustrationsBySeedId: ReadonlyMap<string, string> = new Map([
  ['01a16700-0000-7000-8000-000000000001', kiyomizuDera],
  ['01a16700-0000-7000-8000-000000000002', fushimiInari],
  ['01a16700-0000-7000-8000-000000000003', chichuArtMuseum],
])

/**
 * Place List が利用する固定 Illustration の選択。Server の固定 Seed ID に対応する。
 * 表示名や所在地が変わっても同じ ID なら同じ絵を選び、未知の ID には汎用の風景を表示する。
 */
export const PlaceIllustration = {
    forPlaceId(id: PlaceId): string {
      return illustrationsBySeedId.get(id) ?? journeyLandscape
    },
} as const
