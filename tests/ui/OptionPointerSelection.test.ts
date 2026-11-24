// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest'

import { OptionPointerSelection } from '~/ui/support/interaction/OptionPointerSelection'

const firstOption = { label: 'first' }
const secondOption = { label: 'second' }

function pointerSample(overrides: Partial<PointerEvent> = {}) {

  return {
    pointerId:   1,
    pointerType: 'mouse',
    isPrimary:   true,
    button:      0,
    clientX:     100,
    clientY:     100,
    timeStamp:   10,
    ...overrides,
  }
}

function pointerClick(overrides: PointerEventInit = {}): PointerEvent {

  return new PointerEvent('click', {
    pointerId:   1,
    pointerType: 'mouse',
    button:      0,
    detail:      1,
    ...overrides,
  })
}

describe('OptionPointerSelection', () => {
  it('accepts the primary click once after a matching release', () => {
    const selection = new OptionPointerSelection()
    expect(selection.begin(firstOption, pointerSample())).toBe(true)
    expect(selection.pressedOption).toBe(firstOption)
    expect(selection.isAwaitingClick).toBe(true)

    // Mouse は押下時間の制限を受けず、8px までの移動で Click を受理する。
    expect(selection.release(firstOption, pointerSample({ clientX: 108, timeStamp: 1010 }))).toBe(false)
    expect(selection.isAwaitingClick).toBe(true)
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(true)
    expect(selection.isAwaitingClick).toBe(false)
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(false)
  })

  it('does not accept a click before the tracked pointer releases', () => {
    const selection = new OptionPointerSelection()
    selection.begin(firstOption, pointerSample())
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(false)

    selection.begin(firstOption, pointerSample())
    expect(selection.acceptClick(firstOption, new MouseEvent('click'))).toBe(false)
  })

  it('still accepts a compatible MouseEvent after release', () => {
    const selection = new OptionPointerSelection()
    selection.begin(firstOption, pointerSample())
    selection.release(firstOption, pointerSample())

    expect(selection.acceptClick(firstOption, new MouseEvent('click', { detail: 1 }))).toBe(true)
  })

  it('cancels once movement exceeds 8px, even if release returns to the starting position', () => {
    const selection = new OptionPointerSelection()
    selection.begin(firstOption, pointerSample())
    selection.move(pointerSample({ clientX: 106, clientY: 106 }))

    expect(selection.isAwaitingClick).toBe(false)
    expect(selection.release(firstOption, pointerSample())).toBe(true)
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(false)
  })

  it.each(['touch', 'pen'])('rejects a %s hold at 500ms and accepts release just before it', (pointerType) => {
    const selection = new OptionPointerSelection()
    selection.begin(firstOption, pointerSample({ pointerType }))
    expect(selection.release(firstOption, pointerSample({ pointerType, timeStamp: 510 }))).toBe(true)
    expect(selection.acceptClick(firstOption, pointerClick({ pointerType }))).toBe(false)

    selection.begin(firstOption, pointerSample({ pointerType }))
    expect(selection.release(firstOption, pointerSample({ pointerType, timeStamp: 509 }))).toBe(false)
    expect(selection.acceptClick(firstOption, pointerClick({ pointerType }))).toBe(true)
  })

  it('ignores foreign movement, cancellation, release and clicks without consuming the primary press', () => {
    const selection = new OptionPointerSelection()
    selection.begin(firstOption, pointerSample())
    selection.move(pointerSample({ pointerId: 2, clientX: 180 }))
    expect(selection.cancel(2)).toBe(false)
    expect(selection.release(firstOption, pointerSample({ pointerId: 2 }))).toBe(false)
    expect(selection.acceptClick(firstOption, pointerClick({ pointerId: 2 }))).toBe(false)
    expect(selection.pressedOption).toBe(firstOption)

    selection.release(firstOption, pointerSample())
    expect(selection.acceptClick(firstOption, pointerClick({ pointerType: 'touch' }))).toBe(false)
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(true)
  })

  it('rejects release outside the pressed option even without a pointermove event', () => {
    const selection = new OptionPointerSelection()
    selection.begin(firstOption, pointerSample())
    expect(selection.release(undefined, pointerSample())).toBe(true)
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(false)

    selection.begin(firstOption, pointerSample())
    expect(selection.release(firstOption, pointerSample({ clientX: 109 }))).toBe(true)
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(false)
  })

  it('neither confirms another option nor reuses its click for the pressed option', () => {
    const selection = new OptionPointerSelection()
    selection.begin(firstOption, pointerSample())
    selection.release(firstOption, pointerSample())

    expect(selection.acceptClick(secondOption, pointerClick())).toBe(false)
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(false)
  })

  it('rejects secondary clicks and ignores press attempts from secondary buttons or nonprimary pointers', () => {
    const selection = new OptionPointerSelection()
    expect(selection.begin(firstOption, pointerSample({ button: 2 }))).toBe(false)
    expect(selection.acceptClick(firstOption, pointerClick({ button: 2 }))).toBe(false)
    expect(selection.begin(firstOption, pointerSample({ isPrimary: false }))).toBe(false)
    expect(selection.pressedOption).toBeUndefined()
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(false)

    selection.begin(firstOption, pointerSample())
    expect(selection.release(firstOption, pointerSample({ button: 2 }))).toBe(false)
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(false)
  })

  it('rejects a click after matching cancellation and after resetting the press', () => {
    const selection = new OptionPointerSelection()
    selection.begin(firstOption, pointerSample({ pointerType: 'touch' }))
    expect(selection.cancel(1)).toBe(true)
    expect(selection.isAwaitingClick).toBe(false)
    expect(selection.acceptClick(firstOption, pointerClick({ pointerType: 'touch' }))).toBe(false)

    selection.begin(firstOption, pointerSample())
    selection.release(firstOption, pointerSample())
    selection.reset()
    expect(selection.pressedOption).toBeUndefined()
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(false)
  })

  it('accepts keyboard-like clicks without an outstanding press while distinguishing a pointer click with detail 0', () => {
    const selection = new OptionPointerSelection()
    expect(selection.acceptClick(firstOption, new MouseEvent('click'))).toBe(true)
    expect(selection.acceptClick(firstOption, pointerClick({ detail: 0, pointerType: '' }))).toBe(true)
    expect(selection.acceptClick(firstOption, pointerClick({ detail: 0 }))).toBe(false)

    selection.begin(firstOption, pointerSample())
    selection.cancel()
    expect(selection.acceptClick(firstOption, new MouseEvent('click'))).toBe(false)
  })

  it('keeps separate instances isolated', () => {
    const selection = new OptionPointerSelection()
    const anotherSelection = new OptionPointerSelection()
    selection.begin(firstOption, pointerSample())
    selection.release(firstOption, pointerSample())

    expect(anotherSelection.pressedOption).toBeUndefined()
    expect(anotherSelection.acceptClick(firstOption, pointerClick())).toBe(false)
    expect(selection.acceptClick(firstOption, pointerClick())).toBe(true)
  })
})
