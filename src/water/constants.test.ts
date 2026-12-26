import { describe, expect, it } from 'vitest'
import { equilibriumConstants, viscosityPaS } from './constants'

// log K from the van 't Hoff formula, worked out by hand from the published
// log K and enthalpy of each reaction, not from the code under test.
const expectedLogK = [
  [25, [-14, -6.352, -10.329, -5, -10.1, -16.9, -22.7, 10.8]],
  [
    5,
    [
      -14.710469, -6.46674, -10.516685, -5.605589, -11.517784, -19.002432,
      -24.929453, 12.196702,
    ],
  ],
] as const

describe('water constants', () => {
  it.each(expectedLogK)('has all eight log K values at %s C', (t, expected) => {
    const { kw, k1, k2, beta, kSolid } = equilibriumConstants(t)
    const actual = [kw, k1, k2, ...beta, kSolid]
    expect(actual).toHaveLength(expected.length)
    actual.forEach((value, index) => {
      expect(Math.log10(value)).toBeCloseTo(expected[index], 5)
    })
  })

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
