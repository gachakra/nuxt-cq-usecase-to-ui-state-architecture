/**
 * TypeScript の number literal key と JavaScript の対応する string key を同じ property として扱う。
 * 数値に変換できるだけの別名（例: '01'）を同一視しない。
 */
type SourcePropertyKey<Source, Key> = Key extends keyof Source
    ? Key
    : Key extends `${infer Numeric extends number}`
        ? `${Numeric}` extends Key
            ? Numeric extends keyof Source ? Numeric : never
            : never
        : Key extends number
            ? `${Key}` extends keyof Source ? `${Key}` : never
            : never

/**
 * null prototype の結果に存在しない Object.prototype の標準 member を隠す。
 * union の場合は分岐ごとに標準 member を判定する。keyof を union 全体に適用すると、
 * 特定の分岐にだけ存在する mapper の key まで隠してしまうため。
 * mapper が指定された同名 key は、変換結果の型をそのまま使用する。
 */
type OwnPropertyMapping<Output extends object> = Output extends unknown
    ? Partial<Output> & {
      [Key in Exclude<keyof Object, keyof Output>]?: never
    }
    : never

/**
 * JavaScript object の構造・Property Presence を扱う domain-agnostic utility。
 */
export const Objects = {
  /**
   * string key の field を持つ object として検査可能かを判定する。
   *
   * @param value 検査対象の unknown value。
   * @returns null と Array を除く object なら true。field value は unknown のまま保持する。
   */
  isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object'
        && value !== null
        && !Array.isArray(value)
  },

  /**
   * 指定した mapper に対応する source の own property だけを変換し、新しい object を返す。
   *
   * Own は単なる実装上の詳細ではなく、明示的に存在する Property だけを処理するという
   * Semantic Contract の一部である。省略・継承された property は処理せず、結果にも作らない。
   * own property の値が undefined でも mapper を呼び、戻り値が undefined でも key を保持する。
   * 未指定の field はコピーせず、source / mappers 自体は変更しない。mapper の throw はそのまま伝播する。
   * Domain validation や API null への変換など、値の意味は mapper / caller が所有する。
   *
   * Mapper は own key のみを Reflect.ownKeys の順序で処理する。string / symbol（number key は
   * JavaScript の string key）を扱い、non-enumerable property も対象とする。optional mapper の
   * undefined は未指定として扱い、その他の非関数は TypeError とする。対象となる getter は
   * 一度だけ読み、mapper に this は束縛しない。明示的な this を必要とする mapper は型で拒否する。
   * 結果は null prototype の object とし、省略した key を読み出しても Object.prototype の値を返さない。
   * own key は enumerable / writable / configurable な data property として作るため、__proto__ も
   * 通常の data property として扱う。Object.prototype の method が必要な場合は Object.hasOwn 等を使う。
   * source / mappers の構造を getter や mapper が処理中に変更する場合の結果は保証しない。
   *
   * source の型に存在する key（union は共通 key）から mapper の引数型を、mapper の戻り値から
   * 結果型を導出する。required property でも runtime で own とは限らないため、結果は Partial とする。
   * 未マップの Object 標準 member は optional never として表し、暗黙の prototype method 呼び出しを拒否する。
   * 同名 key が mapper の対象なら、その値型を維持する。別の型への拡大代入後までは保証しない。
   * index signature や構造的型付けで消去された余分な key まで静的に検出できるわけではない。
   */
  mapOwnProperties<Source extends object, Output extends object>(
      source: Source,
      mappers: {
        [Key in keyof Output]: [SourcePropertyKey<Source, Key>] extends [never]
            ? never
            : ((this: void, value: Source[SourcePropertyKey<Source, Key>]) => Output[Key]) | undefined
      },
  ): OwnPropertyMapping<Output> {

    const result: OwnPropertyMapping<Output> = Object.create(null)

    for (const key of Reflect.ownKeys(mappers)) {
      if (!Object.hasOwn(source, key)) {
        continue
      }

      const mapper: unknown = Reflect.get(mappers, key)
      if (mapper === undefined) {
        continue
      }
      if (typeof mapper !== 'function') {
        throw new TypeError('Expected an own property mapper.')
      }

      const value: unknown = Reflect.get(source, key)
      const mapped: unknown = Reflect.apply(
          mapper,
          undefined,
          [value],
      )
      Object.defineProperty(
          result,
          key,
          {
            value:        mapped,
            writable:     true,
            enumerable:   true,
            configurable: true,
          },
      )
    }

    return result
  },
} as const
