import { Uuids } from '~/support/Uuid/Uuids'

declare const placeIdBrand: unique symbol

/**
 * 訪問可能な Spot の内部識別子。RegionId / TravelPlanId や外部 Provider の ID と区別する。
 * Brand は静的な取り違え防止であり、存在確認は Server が所有する。
 */
export type PlaceId = string & { readonly [placeIdBrand]: 'PlaceId' }

/**
 * 小文字 canonical UUID v7 の形式だけを検証する Place 公開契約。
 * ID の生成、登録済みかの確認、trim / case 補正は行わない。
 */
export const PlaceId = {
    /**
     * version / variant / 小文字表記を検査する。Seed の登録有無は調べない。
     */
    isValid(value: unknown): value is PlaceId {

      return Uuids.isCanonicalV7(value)
    },

    /**
     * 外部文字列を検証する。正形式の未知 ID も受理し、不正形式は RangeError とする。
     */
    parse(value: string): PlaceId {

      if (!PlaceId.isValid(value)) {
        throw new RangeError('Place ID must be a lowercase canonical UUID v7.')
      }

      return value
    },
} as const
