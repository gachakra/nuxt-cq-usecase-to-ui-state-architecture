/**
 * Application-side contract for a read operation.
 *
 * A QueryUseCase remains imperative and framework-independent. Reactive Nuxt
 * execution policy is added later by the CQ execution framework. Query input
 * is supplied for every invocation so refresh can rebuild it from current state.
 */
export interface QueryUseCase<Query, Output> {
  execute(query: Query): Promise<Output>
}
