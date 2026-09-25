/**
 * Application-side contract for a read operation.
 *
 * A QueryUseCase remains imperative and framework-independent. Reactive Nuxt
 * execution policy is added later by the CQ execution framework.
 */
export interface QueryUseCase<Output> {
  execute(): Promise<Output>
}
