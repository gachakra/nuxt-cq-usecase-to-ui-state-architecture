/**
 * QueryUseCase を Nuxt AsyncData へ適応するときの execution policy。
 *
 * `server` / `lazy` は Nuxt と同じ vocabulary を使用し、UseCase boundary へ漏らさない。
 * default も Nuxt と揃えて `server: true` / `lazy: false` とする。
 *
 * `server: true` の Query Output は Nuxt payload を通って browser へ渡り得るため、
 * serialize 可能であり、かつ browser へ公開してよい Domain / Application representation
 * でなければならない。CQ Execution はその representation を Presentation 用に変換しない。
 */
export interface QueryExecutionOptions {

  readonly key?: string

  readonly lazy?: boolean

  readonly server?: boolean
}
