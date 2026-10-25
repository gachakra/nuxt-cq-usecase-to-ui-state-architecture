import type { StoredPlace } from '../persistence/StoredPlace'

/**
 * read-only Place の固定 Seed。再起動で ID を生成し直さず、外部 Provider ID を使わない。
 */
export const PlaceSeeds: readonly StoredPlace[] = [
  { id: '01a16700-0000-7000-8000-000000000001', name: '清水寺', locality: '京都市東山区' },
  { id: '01a16700-0000-7000-8000-000000000002', name: '伏見稲荷大社', locality: '京都市伏見区' },
  { id: '01a16700-0000-7000-8000-000000000003', name: '地中美術館', locality: '香川県直島町' },
]
