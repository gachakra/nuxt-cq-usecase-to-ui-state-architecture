/**
 * 状態変更を行う Application Operation の契約。
 *
 * `Inputs` は各 UseCase が要求する位置引数の tuple とする。UseCase は命令的な
 * 入出力のみを持ち、pending / success / error の状態は CommandExecution が所有する。
 */
export interface CommandUseCase<Inputs extends unknown[], Output> {
  execute(...inputs: Inputs): Promise<Output>
}
