/**
 * Application-side contract for an operation that changes state.
 *
 * Commands expose only imperative input/output behavior. Pending, success,
 * and error state belong to CommandExecution in the CQ execution framework.
 */
export interface CommandUseCase<Input, Output> {
  execute(input: Input): Promise<Output>
}
