import { randomUUID } from 'node:crypto'
import {
  defineEventHandler,
  getRequestHeader,
  setResponseHeader,
} from 'h3'

import { TraceId } from '../../app/support/Tracing/TraceId'

/**
 * Establishes the correlation identifier shared by server logs and responses.
 */
export default defineEventHandler((event) => {
  const incomingTraceId = getRequestHeader(event, 'x-trace-id')
  const traceId = TraceId.tryParse(incomingTraceId)
      ?? TraceId.parse(randomUUID())

  event.context.traceId = traceId
  setResponseHeader(
      event,
      'x-trace-id',
      traceId
  )
})
