import { validate, version } from 'uuid'

declare const travelPlanVisitIdBrand: unique symbol

/**
 * Server が作成時に発行する、小文字 canonical UUID v7 の訪問予定識別子。
 * Brand は他の文字列との取り違えを防ぐ。外部入力は必ず parse / isValid を通す。
 */
export type TravelPlanVisitId = string & {
    readonly [travelPlanVisitIdBrand]: 'TravelPlanVisitId'
}

/**
 * TravelPlan ID の受理形式を所有する。生成・URL encoding・存在確認は担当しない。
 */
export const TravelPlanVisitId = {

    /**
     * version=7 / RFC variant を満たす、小文字 canonical text かを判定する。
     * UUID 標準自体は大文字も許すが、このアプリでは一意な表記のため小文字だけを受理する。
     */
    isValid(value: unknown): value is TravelPlanVisitId {
      return typeof value === 'string'
        && value.length === 36
        && value === value.toLowerCase()
        && validate(value)
        && version(value) === 7
    },

    /**
     * 外部の文字列を検証する。trim / case 変換で別の識別子へ暗黙に補正しない。
     *
     * @throws RangeError 小文字 canonical UUID v7 でない場合。
     */
    parse(value: string): TravelPlanVisitId {

      if (!TravelPlanVisitId.isValid(value)) {
        throw new RangeError(
            'Travel plan visit ID must be a lowercase canonical UUID v7.',
        )
      }

      return value
    },
} as const
