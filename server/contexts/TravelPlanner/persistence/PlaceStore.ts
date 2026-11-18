import { PlaceSeeds } from '../seeds/PlaceSeeds'
import type { StoredPlace } from './StoredPlace'

const places = new Map(PlaceSeeds.map(place => [place.id, structuredClone(place)]))

/**
 * process 内の read-only prototype persistence。Query / SSR request state とは別の保存層。
 * 返却 object / collection はコピーし、caller に保存値を変更させない。
 */
export const PlaceStore = {
    list(): StoredPlace[] {
      return [...places.values()].map(place => structuredClone(place))
    },

    findById(id: string): StoredPlace | undefined {
      const place = places.get(id)
      return place === undefined ? undefined : structuredClone(place)
    },
} as const
