import { Loggers } from '~/support/Logging/Loggers'

interface ExecutionFailure {

  readonly error: Error

  readonly useCase: object
}

interface QueryFailure extends ExecutionFailure {
  readonly key: string
}

interface CommandFailure extends ExecutionFailure {
  readonly invocationId: number
}

/**
 * CQ Execution の terminal failure と watcher reaction の logging vocabulary。
 *
 * failure は error、callback dispatch は debug とする初回 policy を所有する。
 * Context-specific severity classification、sink、cause formatting は所有しない。
 * すべての public operation は best-effort / no-throw。metadata の取得や
 * low-level Logger の失敗も Execution の state / completion / reaction を変えない。
 */
export const ExecutionLogger = {

  /**
   * createExecutionError() が生成した wrapper を、そのまま terminal failure として観測する。
   */
  queryFailed(failure: QueryFailure): void {
    try {
      Loggers.error(failure.error, {
        title: 'Query execution failed',
        metadata: {
          boundary: 'QueryExecution',
          useCase: useCaseName(failure.useCase),
          key: failure.key,
        },
      })
    }
    catch {
      // Logging failure によって AsyncData へ渡す Error を置き換えない。
    }
  },

  /**
   * 一つの invocation の failure を観測する。ID は各 Execution 内だけの連番であり、
   * result ordering / invalidation / public completion の識別には使用しない。
   */
  commandFailed(failure: CommandFailure): void {
    try {
      Loggers.error(failure.error, {
        title: 'Command execution failed',
        metadata: {
          boundary: 'CommandExecution',
          useCase: useCaseName(failure.useCase),
          invocationId: failure.invocationId,
        },
      })
    }
    catch {
      // sink の成否と無関係に、この invocation は通常どおり settle する。
    }
  },

  /**
   * current runtime で Query callback を呼び出す直前の dispatch を記録する。
   * hydration の初期同期も含み、callback の成功や Query の再通信を意味しない。
   */
  queryReaction(key: string, reaction: 'dataUpdated' | 'failure'): void {
    try {
      Loggers.debug({
        title: `query.watch.${reaction}`,
        metadata: { boundary: 'QueryExecution', key },
      })
    }
    catch {
      // reaction logging が UI callback の実行を妨げない。
    }
  },

  /**
   * Command callback dispatch を記録する。初回は individual invocation と厳密に相関させず、
   * public completion を logging のために拡張しない。Error trace は再出力しない。
   */
  commandReaction(reaction: 'success' | 'failure'): void {
    try {
      Loggers.debug({
        title: `command.watch.${reaction}`,
        metadata: { boundary: 'CommandExecution' },
      })
    }
    catch {
      // reaction logging が UI callback の実行を妨げない。
    }
  },
} as const

/**
 * class 名は trusted debug output の表示名に限り、stable な集計 identity にしない。
 */
function useCaseName(useCase: object): string {
  try {
    const name = useCase.constructor?.name
    return name && name !== 'Object' ? name : 'AnonymousUseCase'
  }
  catch {
    // display name の取得だけが失敗した場合も、Error trace 自体の観測は続ける。
    return 'AnonymousUseCase'
  }
}
