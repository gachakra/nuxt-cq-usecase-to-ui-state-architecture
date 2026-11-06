import type { TrackingAdapter } from '../Tracking'
import type { TrackingEvent } from '../TrackingEvent'

/**
 * 初回 Slice の記録先。種類別の件数だけを app instance のメモリに保持し、
 * UI の状態や Nuxt payload に含めず、外部への送信・永続化を行わない。
 */
export class TrackingInMemoryAdapter implements TrackingAdapter {

  private readonly counts = new Map<TrackingEvent, number>()

  record(event: TrackingEvent): void {
    this.counts.set(event, this.count(event) + 1)
  }

  count(event: TrackingEvent): number {
    return this.counts.get(event) ?? 0
  }
}
