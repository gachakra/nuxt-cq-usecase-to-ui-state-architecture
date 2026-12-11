import { isKeyboardClick } from '~/ui/support/interaction/isKeyboardClick'

const MAX_CLICK_MOVEMENT = 8
const MAX_TAP_DURATION = 500

type PointerPosition = Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'>
type PointerButton = PointerPosition & Pick<PointerEvent, 'button' | 'timeStamp'>
type PointerStart = PointerButton & Pick<PointerEvent, 'isPrimary' | 'pointerType'>

type OptionPress<Option> = {
  readonly option: Option
  readonly pointerId: number
  readonly pointerType: string
  readonly clientX: number
  readonly clientY: number
  readonly startedAt: number
  phase: 'pressed' | 'released' | 'cancelled'
}

/**
 * 一つの候補の Pointer 操作を記録し、一致する解放後の Click を確定できるか判定する。
 * 押下位置からの移動と Touch / Pen の押下時間を追跡する。候補の特定、確定時の処理、
 * Focus、イベント登録、候補一覧を閉じた際の reset は caller が所有する。
 */
export class OptionPointerSelection<Option extends object> {

  private press?: OptionPress<Option>

  get pressedOption(): Option | undefined {
    return this.press?.option
  }

  /**
   * 有効な押下から Click までの間は true。解放直後でも Click を待つ状態を含む。
   */
  get isAwaitingClick(): boolean {
    return this.press !== undefined && this.press.phase !== 'cancelled'
  }

  /**
   * 主 Pointer の主ボタンだけを記録する。既存の押下があれば新しい押下へ切り替える。
   */
  begin(option: Option, event: PointerStart): boolean {

    if (!event.isPrimary || event.button !== 0) {
      return false
    }

    this.press = {
      option,
      pointerId:   event.pointerId,
      pointerType: event.pointerType,
      clientX:     event.clientX,
      clientY:     event.clientY,
      startedAt:   event.timeStamp,
      phase:       'pressed',
    }
    return true
  }

  move(event: PointerPosition): void {

    const press = this.press
    if (press?.phase === 'pressed' && press.pointerId === event.pointerId && hasMoved(press, event)) {
      press.phase = 'cancelled'
    }
  }

  /**
   * 一致する主ボタンの解放を処理し、キャンセルとして扱う場合に true を返す。
   * 候補外での解放は option に undefined を渡す。
   */
  release(option: Option | undefined, event: PointerButton): boolean {

    const press = this.press
    if (press === undefined || press.pointerId !== event.pointerId || event.button !== 0) {
      return false
    }

    if (press.phase === 'cancelled'
        || press.option !== option
        || hasMoved(press, event)
        || (press.pointerType !== 'mouse' && event.timeStamp - press.startedAt >= MAX_TAP_DURATION)) {
      press.phase = 'cancelled'
      return true
    }

    press.phase = 'released'
    return false
  }

  /**
   * 一致する押下を、後から届く Click も拒否できるようキャンセル状態で保持する。
   * Pointer 識別子がない通知では、現在の押下全体をキャンセルする。
   */
  cancel(pointerId?: number): boolean {

    const press = this.press
    if (press === undefined || (pointerId !== undefined && press.pointerId !== pointerId)) {
      return false
    }

    press.phase = 'cancelled'
    return true
  }

  /**
   * 一致する解放が済んだ候補の Click を一度だけ受理する。
   * Pointer 操作の記録がなければ Keyboard 相当の Click も受理できる。
   */
  acceptClick(option: Option, event: MouseEvent): boolean {

    if (event.button !== 0) {
      return false
    }

    const press = this.press
    if (press === undefined) {
      return isKeyboardClick(event)
    }

    // Click に Pointer 由来の情報がある場合、別の押下の Click では記録を消費しない。
    if ('pointerType' in event
        && event.pointerType !== ''
        && (event.pointerType !== press.pointerType || ('pointerId' in event && event.pointerId !== press.pointerId))) {
      return false
    }

    this.reset()
    return press.option === option && press.phase === 'released'
  }

  reset(): void {
    this.press = undefined
  }
}

function hasMoved(start: PointerPosition, current: PointerPosition): boolean {

  const deltaX = current.clientX - start.clientX
  const deltaY = current.clientY - start.clientY

  return Math.hypot(deltaX, deltaY) > MAX_CLICK_MOVEMENT
}
