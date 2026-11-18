// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanVisitId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanVisitId'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { PlaceIllustration } from '~/ui/assets/illustrations/PlaceIllustration'
import chichuArtMuseum from '~/ui/assets/illustrations/chichu-art-museum.svg'
import dazaifuTenmangu from '~/ui/assets/illustrations/dazaifu-tenmangu.svg'
import fujiLake from '~/ui/assets/illustrations/fuji-lake.svg'
import fushimiInari from '~/ui/assets/illustrations/fushimi-inari.svg'
import islandSea from '~/ui/assets/illustrations/island-sea.svg'
import itsukushimaShrine from '~/ui/assets/illustrations/itsukushima-shrine.svg'
import kenrokuen from '~/ui/assets/illustrations/kenrokuen.svg'
import kiyomizuDera from '~/ui/assets/illustrations/kiyomizu-dera.svg'
import sapporoOdoriPark from '~/ui/assets/illustrations/sapporo-odori-park.svg'
import shuriCastle from '~/ui/assets/illustrations/shuri-castle.svg'
import TravelPlanListCard from '~/ui/components/TravelPlanListCard.vue'

function seedId(suffix: string): PlaceId {
  return PlaceId.parse(`01a16700-0000-7000-8000-000000000${suffix}`)
}

const planId = TravelPlanId.parse('01a162e1-5b04-708d-b034-8f69ae651789')

function planWithVisits(...placeIds: PlaceId[]): TravelPlan {
  return TravelPlan.create({
      id:                   planId,
      title:                TravelPlanTitle.parse('秋の旅'),
      destinationRegionIds: [RegionId.Kansai, RegionId.Chugoku],
      startDate:            '2026-10-11',
      endDate:              '2026-10-14',
      status:               TravelPlanStatus.Ready,
      highlights:           [],
      visits:               placeIds.map((placeId, index) => ({
          id:           TravelPlanVisitId.parse(`01a162e1-5b04-708d-b034-8f69ae65178${index}`),
          placeId,
          travelPlanId: planId,
      })),
  })
}

describe('Spot と Plan Card の Illustration', () => {
  it.each([
    ['001', kiyomizuDera],
    ['002', fushimiInari],
    ['003', chichuArtMuseum],
    ['004', kenrokuen],
    ['005', sapporoOdoriPark],
    ['006', shuriCastle],
    ['007', itsukushimaShrine],
    ['008', dazaifuTenmangu],
    ['009', fujiLake],
    ['010', islandSea],
    ['011', islandSea],
  ])('固定 Spot ID %s の割当を表示に使用する', (suffix, asset) => {
    expect(PlaceIllustration.findForPlaceId(seedId(suffix))).toBe(asset)
    expect(PlaceIllustration.forPlaceId(seedId(suffix))).toBe(asset)
  })

  it('未割当 Spot に一覧用の既定画像を返し、割当検索では区別する', () => {
    expect(PlaceIllustration.findForPlaceId(seedId('012'))).toBeUndefined()
    expect(PlaceIllustration.forPlaceId(seedId('012'))).toBe(PlaceIllustration.fallback)
  })

  it('Plan Card は未割当の Visit を飛ばし、取得済みの登録順が変わると表示を更新する', async () => {

    const unassigned = seedId('012')
    const kenrokuenId = seedId('004')
    const odori = seedId('005')
    const wrapper = mount(TravelPlanListCard, {
        props:  { plan: planWithVisits(unassigned, kenrokuenId, odori) },
        global: { stubs: { RouterLink: { template: '<a><slot/></a>' } } },
    })

    const cover = wrapper.get('img')
    expect(cover.attributes('src')).toBe(kenrokuen)
    expect(wrapper.text()).toContain('関西・中国')

    await wrapper.setProps({ plan: planWithVisits(odori, kenrokuenId) })
    expect(cover.attributes('src')).toBe(sapporoOdoriPark)

    await wrapper.setProps({ plan: planWithVisits(unassigned) })
    expect(cover.attributes('src')).toBe(PlaceIllustration.fallback)

    await wrapper.setProps({ plan: planWithVisits() })
    expect(cover.attributes('src')).toBe(PlaceIllustration.fallback)
  })
})
