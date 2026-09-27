/**
 * QueryExecution の意味のある state transition に対する imperative UI reaction を定義する。
 *
 * loading、data、error 等の declarative rendering state を callback 経由で別 state へ複製するための
 * contract ではない。表示に必要な state は QueryExecution の reactive state を直接参照する。
 *
 * この watcher contract は、toast、navigation、focus、scroll 等のように transition を契機として
 * imperative に実行する UI operation だけを表現する。
 */
export interface QueryExecutionWatcher<Data, Failure extends Error> {

  readonly onDataUpdated?: (data: Data) => void

  readonly onFailure?: (failure: Failure) => void

  readonly onSettled?: () => void

  readonly onStarted?: () => void
}
