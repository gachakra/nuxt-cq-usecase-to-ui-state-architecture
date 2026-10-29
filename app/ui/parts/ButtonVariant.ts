/**
 * 共通 Button の視覚的な選択肢。動作や UseCase の種類は表さない。
 */
export const ButtonVariant = {
    Primary:   'primary',
    Secondary: 'secondary',
} as const

/**
 * Runtime constant と同じ値を受け付ける literal union。
 */
export type ButtonVariant =
    typeof ButtonVariant[
        keyof typeof ButtonVariant
        ]
