export type UiError = {
  fieldErrors?: Readonly<Record<string, string>>
  message: string
  retryable: boolean
  severity: 'info' | 'warning' | 'error'
}

