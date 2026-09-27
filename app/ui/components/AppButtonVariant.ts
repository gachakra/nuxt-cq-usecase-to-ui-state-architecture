/**
 * Visual variants supported by the shared AppButton component.
 */
export const AppButtonVariant = {
  Primary: 'primary',
  Secondary: 'secondary',
} as const

/**
 * Literal values exposed by the AppButtonVariant runtime namespace.
 */
export type AppButtonVariant = typeof AppButtonVariant[
  keyof typeof AppButtonVariant
]
