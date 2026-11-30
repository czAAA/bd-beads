import { describe, expect, it } from 'vitest'
import { nearestQuarterTurn, settledOrientation, shownTurnTowards, turnedOrientation, tiltOf } from './canvasOrientation'

describe('the Canvas orientation (ticket 0672)', () => {
  it('turns by any angle, kept within one turn clockwise from upright', () => {
    expect(turnedOrientation(0, 30)).toBe(30)
    expect(turnedOrientation(350, 20)).toBe(10)
    expect(turnedOrientation(10, -25)).toBe(345)
    expect(turnedOrientation(270, 90)).toBe(0)
    expect(turnedOrientation(30, 720)).toBe(30)
  })

  it('reads as the quarter turn it is nearest, which exports, sizes as seen and the rows as seen go by', () => {
    expect(nearestQuarterTurn(0)).toBe(0)
    expect(nearestQuarterTurn(30)).toBe(0)
    expect(nearestQuarterTurn(50)).toBe(90)
    expect(nearestQuarterTurn(200)).toBe(180)
    expect(nearestQuarterTurn(300)).toBe(270)
    expect(nearestQuarterTurn(340)).toBe(0)
  })

  it('leans off that quarter turn by under half of one, either way', () => {
    expect(tiltOf(90)).toBe(0)
    expect(tiltOf(30)).toBe(30)
    expect(tiltOf(50)).toBe(-40)
    expect(tiltOf(340)).toBe(-20)
  })

  it('snaps to a quarter turn within 10° of it when the fingers lift, and stays put further off', () => {
    expect(settledOrientation(8)).toBe(0)
    expect(settledOrientation(352)).toBe(0)
    expect(settledOrientation(98)).toBe(90)
    expect(settledOrientation(262)).toBe(270)
    expect(settledOrientation(15)).toBe(15)
    expect(settledOrientation(135)).toBe(135)
  })

  it('snaps to the first base\'s quarter turns it is within 10° of, the same rule for every layer (ticket 1190)', () => {
    expect(settledOrientation(50, [45, 0])).toBe(45)
    expect(settledOrientation(140, [45, 0])).toBe(135)
    expect(settledOrientation(354, [45, 0])).toBe(0)
    expect(settledOrientation(70, [45, 0])).toBe(70)
  })
})

describe('a turn shown as it goes (ticket 1082)', () => {
  it('goes on clockwise a quarter at a time, from 270 on to a whole turn rather than unwinding', () => {
    expect(shownTurnTowards(0, 90)).toBe(90)
    expect(shownTurnTowards(270, 0)).toBe(360)
    expect(shownTurnTowards(360, 90)).toBe(450)
    expect(shownTurnTowards(0, 180)).toBe(180)
  })

  it('takes the shorter way to an angle a twist settled on, its lean included', () => {
    expect(shownTurnTowards(0, 350)).toBe(-10)
    expect(shownTurnTowards(450, 117)).toBe(477)
  })
})
