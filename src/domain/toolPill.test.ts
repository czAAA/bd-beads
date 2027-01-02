import { describe, expect, it } from 'vitest'
import { nearestPillEdge, pillInsets, pillPositionForKey, popoverPlacement, pushRecentColor, recentsBeside, expandedPattern, pillBeside, turnedAbout } from './toolPill'

describe('pushRecentColor (ticket 439)', () => {
  it('puts a colour at the front, moves a repeat to the front and keeps eight', () => {
    expect(pushRecentColor(['#111111', '#222222'], '#222222')).toEqual(['#222222', '#111111'])
    const full = ['#000001', '#000002', '#000003', '#000004', '#000005', '#000006', '#000007', '#000008']
    expect(pushRecentColor(full, '#ffffff')).toEqual(['#ffffff', ...full.slice(0, 7)])
  })

  it('keeps colours as lowercase #rrggbb and ignores anything else', () => {
    expect(pushRecentColor([], '#ABCDEF')).toEqual(['#abcdef'])
    expect(pushRecentColor(['#111111'], 'red')).toEqual(['#111111'])
  })
})

describe('recentsBeside', () => {
  it('lists the colours used before the chosen one, at most `count`', () => {
    const recents = ['#111111', '#222222', '#333333', '#444444', '#555555']
    expect(recentsBeside(recents, '#111111', 3)).toEqual(['#222222', '#333333', '#444444'])
    expect(recentsBeside(recents, null, 2)).toEqual(['#111111', '#222222'])
  })
})

describe('nearestPillEdge', () => {
  const area = { left: 10, top: 20, width: 400, height: 300 }

  it('is the edge of the drawing area closest to the pointer', () => {
    expect(nearestPillEdge({ x: 20, y: 150 }, area)).toBe('left')
    expect(nearestPillEdge({ x: 400, y: 150 }, area)).toBe('right')
    expect(nearestPillEdge({ x: 200, y: 30 }, area)).toBe('top')
    expect(nearestPillEdge({ x: 200, y: 310 }, area)).toBe('bottom')
  })
})

describe('pillPositionForKey', () => {
  it('maps the arrow keys to their edge and nothing else', () => {
    expect(['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Enter'].map(pillPositionForKey)).toEqual(['left', 'top', 'right', 'bottom', undefined])
  })
})

describe('popoverPlacement', () => {
  const screen = { width: 800, height: 600 }
  const size = { width: 288, height: 400 }

  it('sits above a bottom pill, centred on the tile, pill-gap away', () => {
    const pill = { left: 300, top: 540, width: 200, height: 48 }
    const tile = { left: 400, top: 544, width: 40, height: 40 }
    expect(popoverPlacement(tile, pill, size, 'bottom', screen, 6, 6)).toEqual({ left: 420 - 144, top: 540 - 6 - 400 })
  })

  it('sits beside a side pill, toward the canvas', () => {
    const left = { left: 6, top: 200, width: 48, height: 200 }
    const tile = { left: 10, top: 300, width: 40, height: 40 }
    expect(popoverPlacement(tile, left, size, 'left', screen, 6, 6).left).toBe(60)
    const right = { left: 746, top: 200, width: 48, height: 200 }
    expect(popoverPlacement(tile, right, size, 'right', screen, 6, 6).left).toBe(746 - 6 - 288)
  })

  it('is clamped float-edge inside the screen along the pill', () => {
    const pill = { left: 0, top: 540, width: 100, height: 48 }
    const tile = { left: 0, top: 544, width: 40, height: 40 }
    expect(popoverPlacement(tile, pill, size, 'bottom', screen, 6, 6).left).toBe(6)
    expect(popoverPlacement({ ...tile, left: 790 }, pill, size, 'top', screen, 6, 6).left).toBe(800 - 288 - 6)
  })

  it('stays inside the screen across the pill when the popover grows tall (Custom color picker open)', () => {
    const tall = { width: 288, height: 580 }
    const bottom = { left: 300, top: 540, width: 200, height: 48 }
    const tile = { left: 400, top: 544, width: 40, height: 40 }
    expect(popoverPlacement(tile, bottom, tall, 'bottom', screen, 6, 6).top).toBe(6)
    const top = { left: 300, top: 6, width: 200, height: 48 }
    expect(popoverPlacement({ ...tile, top: 10 }, top, tall, 'top', screen, 6, 6).top).toBe(600 - 580 - 6)
  })
})

describe('pillInsets (ticket 0850)', () => {
  const area = { width: 1000, height: 800 }

  it('takes the room from the docked edge to the pill\'s far side, and nothing from the other edges', () => {
    expect(pillInsets({ left: 300, top: 736, width: 400, height: 56 }, area, 'bottom')).toEqual({ top: 0, right: 0, bottom: 64, left: 0 })
    expect(pillInsets({ left: 300, top: 8, width: 400, height: 56 }, area, 'top')).toEqual({ top: 64, right: 0, bottom: 0, left: 0 })
    expect(pillInsets({ left: 8, top: 200, width: 56, height: 400 }, area, 'left')).toEqual({ top: 0, right: 0, bottom: 0, left: 64 })
    expect(pillInsets({ left: 936, top: 200, width: 56, height: 400 }, area, 'right')).toEqual({ top: 0, right: 64, bottom: 0, left: 0 })
  })
})

describe('the pill against a tablet’s expanded Frame (ticket 1277)', () => {
  const pattern = { left: 300, top: 200, width: 100, height: 600 }
  const area = { width: 1000, height: 1000 }

  it('stands on its side, centred along it, the gap away', () => {
    const column = { width: 56, height: 400 }
    const row = { width: 400, height: 56 }
    expect(pillBeside('left', pattern, column, area, 8, 4)).toEqual({ left: 236, top: 300 })
    expect(pillBeside('right', pattern, column, area, 8, 4)).toEqual({ left: 408, top: 300 })
    expect(pillBeside('top', pattern, row, area, 8, 4)).toEqual({ left: 150, top: 136 })
    expect(pillBeside('bottom', pattern, row, area, 8, 4)).toEqual({ left: 150, top: 808 })
  })

  it('never leaves its box, however far the pattern runs', () => {
    const filling = { left: 0, top: 0, width: 1000, height: 1000 }
    expect(pillBeside('left', filling, { width: 56, height: 400 }, area, 8, 4)).toEqual({ left: 4, top: 300 })
    expect(pillBeside('bottom', filling, { width: 400, height: 56 }, area, 8, 4)).toEqual({ left: 300, top: 940 })
  })

  it('keeps clear of the controls in the box’s top-left corner (ticket 1562)', () => {
    const corner = { width: 52, height: 136 }
    const filling = { left: 0, top: 0, width: 440, height: 500 }
    const small = { width: 440, height: 500 }
    expect(pillBeside('top', filling, { width: 400, height: 56 }, small, 8, 4, corner)).toEqual({ left: 56, top: 4 })
    expect(pillBeside('left', filling, { width: 56, height: 400 }, small, 8, 4, corner)).toEqual({ left: 4, top: 140 })
    // Clear of the column sideways already, it stays centred.
    expect(pillBeside('left', { left: 200, top: 0, width: 240, height: 500 }, { width: 56, height: 400 }, small, 8, 4, corner)).toEqual({ left: 136, top: 50 })
  })

  it('counts the Frame’s numbers, cut to the window its rows are seen in, in the pill’s box', () => {
    const window = { left: 270, top: 4, right: 54, bottom: 60 }
    const round = { left: 208, top: 4, right: 54, bottom: 60 }
    const size = { width: 1024, height: 1000 }
    expect(expandedPattern({ left: 400, top: 40, width: 100, height: 600 }, { left: 20, top: 15 }, window, round, size)).toEqual({ left: 172, top: 21, width: 120, height: 615 })
    // Zoomed in, the Frame runs off every end: the pattern is the window.
    expect(expandedPattern({ left: -500, top: -500, width: 3000, height: 3000 }, { left: 20, top: 15 }, window, round, size)).toEqual({ left: 62, top: 0, width: 700, height: 936 })
  })

  it('turns a box with the Table about the view’s middle', () => {
    expect(turnedAbout({ left: 10, top: 20, width: 40, height: 10 }, 0, { width: 100, height: 100 })).toEqual({ left: 10, top: 20, width: 40, height: 10 })
    const turned = turnedAbout({ left: 10, top: 20, width: 40, height: 10 }, 90, { width: 100, height: 100 })
    expect([turned.left, turned.top, turned.width, turned.height].map(Math.round)).toEqual([70, 10, 10, 40])
  })
})
