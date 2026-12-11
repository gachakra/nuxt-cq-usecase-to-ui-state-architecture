/** 選択した地域を検索枠内に置くか、検索欄の下に並べるかを呼び出し側が選ぶ。 */
export const RegionPickerLayout = {
  Inline:  'inline',
  Stacked: 'stacked',
} as const

export type RegionPickerLayout = typeof RegionPickerLayout[keyof typeof RegionPickerLayout]
