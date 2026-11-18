import { TravelPlanDemoIds } from '../../../../shared/demo/TravelPlanDemoIds'
import type { StoredTravelPlan } from '../persistence/StoredTravelPlan'
import { StoredRegionId } from '../persistence/StoredRegionId'
import { StoredTravelPlanStatus } from '../persistence/StoredTravelPlanStatus'

/**
 * Prototype の固定5件。ID と値は再起動後も一定で、description の absence / null / 具体値、
 * 空の highlights と異なる status を含む。Store が clone して所有し、取得で書き換えない。
 */
export const TravelPlanSeeds: readonly StoredTravelPlan[] = [
  {
      id:                     TravelPlanDemoIds.Naoshima,
      status:                 StoredTravelPlanStatus.Draft,
      title:                  '島とアートをめぐる秋休み',
      destination_region_ids: [StoredRegionId.Shikoku],
      start_date:             '2026-10-11',
      end_date:               '2026-10-14',
      highlights:             ['朝のフェリー', '地中美術館', '海辺の夕食'],
  },
  {
      id:                     TravelPlanDemoIds.Kyoto,
      status:                 StoredTravelPlanStatus.Ready,
      title:                  '秋の京都を歩く',
      destination_region_ids: [StoredRegionId.Kansai],
      start_date:             '2026-11-01',
      end_date:               '2026-11-03',
      description:            '紅葉と町家の喫茶店を楽しむ旅。',
      highlights:             ['朝の散歩', '町家カフェ'],
  },
  {
      id:                     TravelPlanDemoIds.Hokkaido,
      status:                 StoredTravelPlanStatus.Draft,
      title:                  '雪景色の週末',
      destination_region_ids: [StoredRegionId.Hokkaido],
      start_date:             '2027-01-20',
      end_date:               '2027-01-22',
      description:            null,
      highlights:             [],
  },
  {
      id:                     TravelPlanDemoIds.Kanazawa,
      status:                 StoredTravelPlanStatus.Ready,
      title:                  '金沢の日帰り小旅行',
      destination_region_ids: [StoredRegionId.Chubu],
      start_date:             '2026-10-11',
      end_date:               '2026-10-11',
      description:            '日程は同日。気になる場所はこれから決める。',
      highlights:             [],
  },
  {
      id:                     TravelPlanDemoIds.Okinawa,
      status:                 StoredTravelPlanStatus.Draft,
      title:                  '冬の海を眺める',
      destination_region_ids: [StoredRegionId.Okinawa],
      start_date:             '2027-02-10',
      end_date:               '2027-02-13',
      highlights:             ['市場の朝ごはん'],
  },
].map(plan => ({ ...plan, visits: [] }))
