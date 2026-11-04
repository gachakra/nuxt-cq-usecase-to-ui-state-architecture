import type { Place } from '../entities/Place'

/**
 * 登録済みの場所を取得する窓口。HTTP / DTO と Application の語彙を分離する。
 * 初回 Slice は read-only とし、作成・編集や外部 Provider 検索を提供しない。
 */
export interface PlaceRepository {

  list(): Promise<readonly Place[]>
}
