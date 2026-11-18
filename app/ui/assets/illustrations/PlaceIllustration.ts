import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import chichuArtMuseum from '~/ui/assets/illustrations/chichu-art-museum.svg'
import dazaifuTenmangu from '~/ui/assets/illustrations/dazaifu-tenmangu.svg'
import fujiLake from '~/ui/assets/illustrations/fuji-lake.svg'
import fushimiInari from '~/ui/assets/illustrations/fushimi-inari.svg'
import islandSea from '~/ui/assets/illustrations/island-sea.svg'
import itsukushimaShrine from '~/ui/assets/illustrations/itsukushima-shrine.svg'
import journeyLandscape from '~/ui/assets/illustrations/journey-landscape.svg'
import kenrokuen from '~/ui/assets/illustrations/kenrokuen.svg'
import kiyomizuDera from '~/ui/assets/illustrations/kiyomizu-dera.svg'
import sapporoOdoriPark from '~/ui/assets/illustrations/sapporo-odori-park.svg'
import shuriCastle from '~/ui/assets/illustrations/shuri-castle.svg'

const illustrationsBySeedId: ReadonlyMap<string, string> = new Map([
  ['01a16700-0000-7000-8000-000000000001', kiyomizuDera],
  ['01a16700-0000-7000-8000-000000000002', fushimiInari],
  ['01a16700-0000-7000-8000-000000000003', chichuArtMuseum],
  ['01a16700-0000-7000-8000-000000000004', kenrokuen],
  ['01a16700-0000-7000-8000-000000000005', sapporoOdoriPark],
  ['01a16700-0000-7000-8000-000000000006', shuriCastle],
  ['01a16700-0000-7000-8000-000000000007', itsukushimaShrine],
  ['01a16700-0000-7000-8000-000000000008', dazaifuTenmangu],
  ['01a16700-0000-7000-8000-000000000009', fujiLake],
  // 海辺の Spot には特定の名所を描かない風景を共有する。
  ['01a16700-0000-7000-8000-000000000010', islandSea],
  ['01a16700-0000-7000-8000-000000000011', islandSea],
])

/**
 * Spot の固定 Seed ID から表示用 Illustration を解決する。
 * 一覧の各 Spot は未割当でも描画できる。Plan Card は割当の有無を区別し、後続の Visit を確認できる。
 */
export const PlaceIllustration = {
    fallback: journeyLandscape,

    findForPlaceId(id: PlaceId): string | undefined {
      return illustrationsBySeedId.get(id)
    },

    forPlaceId(id: PlaceId): string {
      return illustrationsBySeedId.get(id) ?? journeyLandscape
    },
} as const
