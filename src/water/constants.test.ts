import { describe, expect, it } from 'vitest'
import { equilibriumConstants, viscosityPaS } from './constants'

describe('water constants', () => {
  it('matches the PHREEQC values at 25 C', () => {
    const { kw, k1, k2 } = equilibriumConstants(25)
    expect(-Math.log10(kw)).toBeCloseTo(14.0, 3)
    expect(-Math.log10(k1)).toBeCloseTo(6.352, 3)
    expect(-Math.log10(k2)).toBeCloseTo(10.329, 3)
  })

  it('gives the viscosity of water at 20 C', () => {
    expect(viscosityPaS(20)).toBeGreaterThanOrEqual(0.00099)
    expect(viscosityPaS(20)).toBeLessThanOrEqual(0.00102)
  })
})
