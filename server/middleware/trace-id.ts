import { randomUUID } from 'node:crypto'

export default defineEventHandler((event) => {
  const incomingTraceId = getRequestHeader(event, 'x-trace-id')
  const traceId = incomingTraceId?.trim() || randomUUID()

  event.context.traceId = traceId
  setResponseHeader(event, 'x-trace-id', traceId)
})

