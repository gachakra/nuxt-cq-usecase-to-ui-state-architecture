/**
 * Presentation-level severity understood by shared UI error treatments.
 */
export const UiErrorSeverity = {
  Error: 'error',
  Info: 'info',
  Warning: 'warning',
} as const

/**
 * Literal values exposed by the UiErrorSeverity runtime namespace.
 */
export type UiErrorSeverity = typeof UiErrorSeverity[
  keyof typeof UiErrorSeverity
]
