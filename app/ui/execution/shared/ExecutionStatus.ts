/**
 * Reactive lifecycle shared by QueryExecution and CommandExecution.
 */
export const enum ExecutionStatus {
  Error = 'error',
  Idle = 'idle',
  Pending = 'pending',
  Success = 'success',
}
