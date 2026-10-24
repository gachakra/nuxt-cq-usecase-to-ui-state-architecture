import { TravelPlanDemoIds } from '../../../../shared/demo/TravelPlanDemoIds'
import type { StoredTravelPlan } from '../persistence/StoredTravelPlan'
import { StoredTravelPlanStatus } from '../persistence/StoredTravelPlanStatus'

/**
 * Prototype の固定5件。ID と値は再起動後も一定で、description の absence / null / 具体値、
 * 空の highlights と異なる status を含む。Store が clone して所有し、取得で書き換えない。
 */
export const TravelPlanSeeds: readonly StoredTravelPlan[] = [
  {
    id: TravelPlanDemoIds.Naoshima,
    title: '島とアートをめぐる秋休み',
    destination: '瀬戸内・直島',
    start_date: '2026-10-11',
    end_date: '2026-10-14',
    highlights: ['朝のフェリー', '地中美術館', '海辺の夕食'],
    status: StoredTravelPlanStatus.Draft,
  },
  {
    id: TravelPlanDemoIds.Kyoto,
    title: '秋の京都を歩く',
    destination: '京都',
    start_date: '2026-11-01',
    end_date: '2026-11-03',
    description: '紅葉と町家の喫茶店を楽しむ旅。',
    highlights: ['朝の散歩', '町家カフェ'],
    status: StoredTravelPlanStatus.Ready,
  },
  {
    id: TravelPlanDemoIds.Hokkaido,
    title: '雪景色の週末',
    destination: '北海道・札幌',
    start_date: '2027-01-20',
    end_date: '2027-01-22',
    description: null,
    highlights: [],
    status: StoredTravelPlanStatus.Draft,
  },
  {
    id: TravelPlanDemoIds.Kanazawa,
    title: '金沢の日帰り小旅行',
    destination: '金沢',
    start_date: '2026-10-11',
    end_date: '2026-10-11',
    description: '日程は同日。気になる場所はこれから決める。',
    highlights: [],
    status: StoredTravelPlanStatus.Ready,
  },
  {
    id: TravelPlanDemoIds.Okinawa,
    title: '冬の海を眺める',
    destination: '沖縄・那覇',
    start_date: '2027-02-10',
    end_date: '2027-02-13',
    highlights: ['市場の朝ごはん'],
    status: StoredTravelPlanStatus.Draft,
  },
].map(plan => ({ ...plan, visits: [] }))
