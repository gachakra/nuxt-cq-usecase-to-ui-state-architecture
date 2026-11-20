import type { StoredPlace } from '../persistence/StoredPlace'
import { StoredRegionId } from '../persistence/StoredRegionId'

/**
 * 国内 Region に所属する Spot の固定 Seed。再起動で ID を生成し直さず、外部 Provider ID を使わない。
 */
export const PlaceSeeds: readonly StoredPlace[] = [
  { id: '01a16700-0000-7000-8000-000000000001', name: '清水寺', locality: '京都市東山区', region_id: StoredRegionId.Kansai },
  { id: '01a16700-0000-7000-8000-000000000002', name: '伏見稲荷大社', locality: '京都市伏見区', region_id: StoredRegionId.Kansai },
  { id: '01a16700-0000-7000-8000-000000000003', name: '地中美術館', locality: '香川県直島町', region_id: StoredRegionId.Shikoku },
  { id: '01a16700-0000-7000-8000-000000000004', name: '兼六園', locality: '石川県金沢市', region_id: StoredRegionId.Chubu },
  { id: '01a16700-0000-7000-8000-000000000005', name: '大通公園', locality: '札幌市中央区', region_id: StoredRegionId.Hokkaido },
  { id: '01a16700-0000-7000-8000-000000000006', name: '首里城', locality: '沖縄県那覇市', region_id: StoredRegionId.Okinawa },
  { id: '01a16700-0000-7000-8000-000000000007', name: '厳島神社', locality: '広島県廿日市市', region_id: StoredRegionId.Chugoku },
  { id: '01a16700-0000-7000-8000-000000000008', name: '太宰府天満宮', locality: '福岡県太宰府市', region_id: StoredRegionId.Kyushu },
  { id: '01a16700-0000-7000-8000-000000000009', name: '河口湖', locality: '山梨県富士河口湖町', region_id: StoredRegionId.Chubu },
  { id: '01a16700-0000-7000-8000-000000000010', name: '赤かぼちゃ', locality: '香川県直島町', region_id: StoredRegionId.Shikoku },
  { id: '01a16700-0000-7000-8000-000000000011', name: '松島・五大堂', locality: '宮城県松島町', region_id: StoredRegionId.Tohoku },
  { id: '01a16700-0000-7000-8000-000000000012', name: '小樽運河', locality: '北海道小樽市', region_id: StoredRegionId.Hokkaido },
  { id: '01a16700-0000-7000-8000-000000000013', name: '弘前城', locality: '青森県弘前市', region_id: StoredRegionId.Tohoku },
  { id: '01a16700-0000-7000-8000-000000000014', name: '浅草寺', locality: '東京都台東区', region_id: StoredRegionId.Kanto },
  { id: '01a16700-0000-7000-8000-000000000015', name: '高徳院（鎌倉大仏）', locality: '神奈川県鎌倉市', region_id: StoredRegionId.Kanto },
  { id: '01a16700-0000-7000-8000-000000000016', name: '姫路城', locality: '兵庫県姫路市', region_id: StoredRegionId.Kansai },
  { id: '01a16700-0000-7000-8000-000000000017', name: '東大寺', locality: '奈良県奈良市', region_id: StoredRegionId.Kansai },
  { id: '01a16700-0000-7000-8000-000000000018', name: '大阪城', locality: '大阪市中央区', region_id: StoredRegionId.Kansai },
  { id: '01a16700-0000-7000-8000-000000000019', name: '岡山後楽園', locality: '岡山市北区', region_id: StoredRegionId.Chugoku },
  { id: '01a16700-0000-7000-8000-000000000020', name: '出雲大社', locality: '島根県出雲市', region_id: StoredRegionId.Chugoku },
  { id: '01a16700-0000-7000-8000-000000000021', name: '鳥取砂丘', locality: '鳥取県鳥取市', region_id: StoredRegionId.Chugoku },
  { id: '01a16700-0000-7000-8000-000000000022', name: '倉敷美観地区', locality: '岡山県倉敷市', region_id: StoredRegionId.Chugoku },
  { id: '01a16700-0000-7000-8000-000000000023', name: '栗林公園', locality: '香川県高松市', region_id: StoredRegionId.Shikoku },
  { id: '01a16700-0000-7000-8000-000000000024', name: '金刀比羅宮', locality: '香川県琴平町', region_id: StoredRegionId.Shikoku },
  { id: '01a16700-0000-7000-8000-000000000025', name: '熊本城', locality: '熊本市中央区', region_id: StoredRegionId.Kyushu },
]
