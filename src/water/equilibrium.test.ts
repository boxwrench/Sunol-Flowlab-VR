import { describe, expect, it } from 'vitest'
import { equilibriumConstants } from './constants'
import { dissolvedAluminumMgLAt, solveEquilibrium } from './equilibrium'
import fixture from './fixtures/phreeqc.json'
import { validateWater, WATERS, type WaterId } from './waterState'

const none = { alumMgL: 0, addedAlkalinityMgL: 0 }

function leastSolublePh(temperatureC: number): number {
  let bestPh = 5
  for (let step = 500; step <= 800; step += 1) {
    const ph = step / 100
    if (
      dissolvedAluminumMgLAt(ph, temperatureC) <
      dissolvedAluminumMgLAt(bestPh, temperatureC)
    )
      bestPh = ph
  }
  return bestPh
}

describe('water equilibrium', () => {
  it.each(fixture.cases)('agrees with PHREEQC: $water $alum +$added', (c) => {
    const result = solveEquilibrium(WATERS[c.water as WaterId], {
      alumMgL: c.alum,
      addedAlkalinityMgL: c.added,
    })
    expect(Math.abs(result.ph - c.ph)).toBeLessThanOrEqual(0.12)
    expect(
      Math.abs(result.dissolvedAluminumMgL - c.dissolvedAl),
    ).toBeLessThanOrEqual(Math.max(0.04, 0.1 * c.dissolvedAl))
  })

  it('uses about half a mg/L of alkalinity per mg/L of alum', () => {
    const after = solveEquilibrium(WATERS.calm, {
      alumMgL: 40,
      addedAlkalinityMgL: 0,
    })
    expect((80 - after.alkalinityMgL) / 40).toBeCloseTo(0.505, 1)
  })

  it('has least dissolved aluminum inside EPA range at 25 C, and higher when cold', () => {
    expect(leastSolublePh(25)).toBeGreaterThanOrEqual(6.2)
    expect(leastSolublePh(25)).toBeLessThanOrEqual(6.5)
    expect(leastSolublePh(5)).toBeGreaterThan(leastSolublePh(25))
  })

  it('stays finite when alum uses up all the alkalinity', () => {
    const result = solveEquilibrium(WATERS.lowAlkalinity, {
      ...none,
      alumMgL: 200,
    })
    expect(result.ph).toBeGreaterThan(4)
    expect(result.alkalinityMgL).toBeGreaterThanOrEqual(0)
  })

  it('accounts for all the aluminum that was dosed', () => {
    const result = solveEquilibrium(WATERS.calm, { ...none, alumMgL: 40 })
    const totalMolL = (40 / 1000 / 594) * 2
    expect(result.totalAluminumMolL).toBeCloseTo(totalMolL, 12)
    expect(result.solidAluminumMgL).toBeGreaterThan(0)
    expect(result.dissolvedAluminumMgL + result.solidAluminumMgL).toBeCloseTo(
      totalMolL * 26.98 * 1000,
      9,
    )
  })

  // Solved separately from the same published constants. A carbonate factor of
  // 1 would give 7.38, and the wrong Al(OH)4 charge sign 9.83.
  it('counts carbonate twice and Al(OH)4 as negative at high pH', () => {
    const water = {
      ...WATERS.calm,
      alkalinityMgL: 200,
      ph: 10,
      temperatureC: 25,
    }
    const result = solveEquilibrium(water, { ...none, alumMgL: 40 })
    expect(result.ph).toBeCloseTo(9.6012, 3)
  })

  it.each([
    WATERS.calm,
    WATERS.storm,
    WATERS.lowAlkalinity,
    WATERS.cold,
    { ...WATERS.calm, ph: 4 },
    { ...WATERS.calm, ph: 10, alkalinityMgL: 200 },
    { ...WATERS.calm, temperatureC: 0, alkalinityMgL: 500 },
    { ...WATERS.calm, temperatureC: 35, ph: 6, alkalinityMgL: 5 },
  ])('leaves untreated water as it was: %o', (water) => {
    const result = solveEquilibrium(water, none)
    expect(Math.abs(result.ph - water.ph)).toBeLessThanOrEqual(1e-6)
    expect(
      Math.abs(result.alkalinityMgL / water.alkalinityMgL - 1),
    ).toBeLessThanOrEqual(1e-6)
  })

  it.each([10, 8])('rejects alkalinity too low to exist at pH %s', (ph) => {
    const water = { ...WATERS.calm, ph, alkalinityMgL: 0 }
    const message = /alkalinityMgL.*too low for pH/
    expect(() => validateWater(water)).toThrow(RangeError)
    expect(() => validateWater(water)).toThrow(message)
    expect(() => solveEquilibrium(water, none)).toThrow(message)
  })

  it.each([0, 18, 25, 35])('accepts pure water at %s C', (temperatureC) => {
    const neutralPh = -Math.log10(
      Math.sqrt(equilibriumConstants(temperatureC).kw),
    )
    const water = {
      ...WATERS.calm,
      alkalinityMgL: 0,
      ph: neutralPh,
      temperatureC,
    }
    expect(solveEquilibrium(water, none).ph).toBeCloseTo(neutralPh, 6)
  })

  it.each([
    { alkalinityMgL: 0, ph: 7 },
    { alkalinityMgL: 500 },
    { ph: 4 },
    { ph: 10 },
    { ph: 4, alkalinityMgL: 0 },
    { temperatureC: 0 },
    { temperatureC: 35 },
    { solidsMgL: 0 },
    { solidsMgL: 1000 },
  ])('stays finite and non-negative at the limits: %o', (change) => {
    const water = { ...WATERS.calm, ...change }
    for (const alumMgL of [0, 200]) {
      for (const addedAlkalinityMgL of [0, 200]) {
        const result = solveEquilibrium(water, { alumMgL, addedAlkalinityMgL })
        for (const value of Object.values(result)) {
          expect(Number.isFinite(value)).toBe(true)
          expect(value).toBeGreaterThanOrEqual(0)
        }
      }
    }
  })

  it.each([NaN, -1, Infinity, 201])('rejects an alum dose of %s', (alumMgL) => {
    expect(() => solveEquilibrium(WATERS.calm, { ...none, alumMgL })).toThrow(
      /alumMgL/,
    )
  })

  it.each([NaN, -1, Infinity, 201])(
    'rejects added alkalinity of %s',
    (addedAlkalinityMgL) => {
      const treatment = { ...none, addedAlkalinityMgL }
      expect(() => solveEquilibrium(WATERS.calm, treatment)).toThrow(RangeError)
      expect(() => solveEquilibrium(WATERS.calm, treatment)).toThrow(
        /addedAlkalinityMgL/,
      )
    },
  )

  it.each([
    ['alkalinityMgL', [NaN, -1, Infinity, 501]],
    ['ph', [NaN, 3.9, Infinity, 10.1]],
    ['temperatureC', [NaN, -0.1, -Infinity, 35.1]],
    ['solidsMgL', [NaN, -1, Infinity, 1001]],
  ] as const)('rejects a bad %s', (field, values) => {
    for (const value of values) {
      const water = { ...WATERS.calm, [field]: value }
      expect(() => validateWater(water)).toThrow(RangeError)
      expect(() => validateWater(water)).toThrow(field)
      expect(() => solveEquilibrium(water, none)).toThrow(field)
    }
  })
})
