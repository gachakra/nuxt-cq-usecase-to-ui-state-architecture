/**
 * CommandExecution の state transition に応じて実行する imperative UI reaction を定義する。
 *
 * success / failure 後の toast、navigation、modal close 等を表現するための contract であり、
 * CommandExecution が既に所有する data / error / status / pending を別 state へ mirror するためには使わない。
 */
export interface CommandExecutionWatcher<Data, Failure extends Error> {

  readonly onFailure?: (failure: Failure) => void

  readonly onSettled?: () => void

  readonly onStarted?: () => void

  readonly onSuccess?: (data: Data) => void
}
