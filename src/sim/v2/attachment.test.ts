import { describe, expect, it } from 'vitest'
import { solveEquilibrium, type Equilibrium } from '../../water/equilibrium'
import { WATERS, type WaterId, type WaterState } from '../../water/waterState'
import { solveAttachment } from './attachment'

function attach(id: WaterId, alum: number, added = 0) {
  const water = WATERS[id]
  const equilibrium = solveEquilibrium(water, {
    alumMgL: alum,
    addedAlkalinityMgL: added,
  })
  return solveAttachment(water, equilibrium)
}

describe('solveAttachment', () => {
  it('untreated particles do not stick', () => {
    const untreated = attach('calm', 0)

    expect(untreated.charge).toBe(-1)
    expect(untreated.efficiency).toBeLessThan(0.02)
  })

  it('calm water crosses neutral, then overshoots', () => {
    const near = attach('calm', 15)
    const over = attach('calm', 20)

    expect(Math.abs(near.charge)).toBeLessThan(0.4)
    expect(over.charge).toBeGreaterThan(0.6)
    expect(over.efficiency).toBeLessThan(near.efficiency / 2)
  })

  it('sweep takes over at higher doses', () => {
    const high = attach('calm', 40)

    expect(high.sweep).toBeGreaterThan(0.6)
    expect(high.neutralisation).toBeLessThan(0.05)
  })

  it('storm water is still undertreated where calm water is not', () => {
    expect(attach('storm', 15).charge).toBeLessThan(-0.5)
  })

  it('clear water with no alum is finite', () => {
    const water = { ...WATERS.calm, solidsMgL: 0 }
    const equilibrium = solveEquilibrium(water, {
      alumMgL: 0,
      addedAlkalinityMgL: 0,
    })
    const values = Object.values(solveAttachment(water, equilibrium))

    expect(values.every(Number.isFinite)).toBe(true)
  })

  it('pins the full arithmetic', () => {
    // The water's pH differs from the treated pH: only the latter counts.
    const water: WaterState = {
      alkalinityMgL: 80,
      ph: 7.6,
      temperatureC: 18,
      solidsMgL: 20,
    }
    const solve = (ph: number, totalMicromolL: number, solidsMgL = 20) => {
      const equilibrium: Equilibrium = {
        ph,
        alkalinityMgL: 50,
        dissolvedAluminumMgL: 0.1,
        solidAluminumMgL: 2.3,
        totalAluminumMolL: totalMicromolL * 1e-6,
      }
      return solveAttachment({ ...water, solidsMgL }, equilibrium)
    }

    // demand 12 + 0.5 * 20 = 22, supply 88 * 0.5 = 44, charge 44 / 22 - 1 = 1.
    // half 2 + 0.015 * 20 = 2.3, equal to the solid, so sweep is one half.
    const middle = solve(7, 88)
    expect(middle.charge).toBeCloseTo(1, 10)
    expect(middle.neutralisation).toBeCloseTo(0.007166975, 8) // e^-(1/0.45)^2
    expect(middle.sweep).toBeCloseTo(0.5, 10)
    expect(middle.efficiency).toBeCloseTo(0.503583488, 8) // 1 - (1 - n) / 2

    // Supply cap: charge per aluminum stops at 1.5, so 22 * 1.5 / 22 - 1.
    const acidic = solve(4, 22)
    expect(acidic.charge).toBeCloseTo(0.5, 10)
    expect(acidic.neutralisation).toBeCloseTo(0.29096046, 7) // e^-(0.5/0.45)^2

    // No solids: demand is 12 alone, supply 36 * 0.5 = 18.
    expect(solve(7, 36, 0).charge).toBeCloseTo(0.5, 10)

    // Below the supply cap: (8 - 6) / 2 = 1 per aluminum, so 33 / 22 - 1.
    expect(solve(6, 33).charge).toBeCloseTo(0.5, 10)

    // Charge cap: 176 * 0.5 / 22 - 1 = 3, held at 1.5.
    expect(solve(7, 176).charge).toBe(1.5)
  })
})
