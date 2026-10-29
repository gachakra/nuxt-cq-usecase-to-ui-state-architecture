import { getRequestURL } from 'h3'
import type { H3Event } from 'h3'

import { createTracedHttpError } from './createTracedHttpError'

/**
 * H3 の早期 decode による collection alias を raw pathname の完全一致で拒否する。
 */
export function assertPlaceCollectionPath(event: H3Event): void {
  if (!/^\/api\/places\/?$/.test(getRequestURL(event).pathname)) {
    throw createTracedHttpError(event, {
        subject:       'Place',
        code:          'INVALID_PLACE_COLLECTION_PATH',
        error:         new Error('Unexpected raw Place collection path.'),
        publicMessage: 'The place request path is invalid.',
        statusCode:    400,
        statusMessage: 'Invalid request path',
    })
  }
}
