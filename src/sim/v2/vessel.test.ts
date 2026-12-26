import { describe, expect, it } from 'vitest'
import { WATERS, type WaterId } from '../../water/waterState'
import {
  cloudiness,
  createVessel,
  meanFlocMicrons,
  stepVessel,
  suspendedMass,
} from './vessel'

const RAPID_MIX_STEPS = 480
const FLOCCULATION_STEPS = 9600
const SETTLING_STEPS = 14400
const PHASE_STEPS = [RAPID_MIX_STEPS, FLOCCULATION_STEPS, SETTLING_STEPS]
const ALL_STEPS = 24480

function vesselFor(id: WaterId, alumMgL: number, mixingG: number) {
  return createVessel({
    water: WATERS[id],
    treatment: { alumMgL, addedAlkalinityMgL: 0 },
    mixingG,
  })
}

describe('stepVessel', () => {
  it('conserves mass through growth, breakage and settling', () => {
    const vessel = vesselFor('storm', 30, 40)

    for (const steps of PHASE_STEPS) {
      stepVessel(vessel, steps)
      const total = suspendedMass(vessel) + vessel.settledMass
      expect(Math.abs(total / vessel.initialMass - 1)).toBeLessThan(1e-9)
    }
    expect(vessel.settledMass).toBeGreaterThan(0)
  })

  it('never makes a negative count', () => {
    const vessel = vesselFor('storm', 30, 150)

    for (const steps of PHASE_STEPS) {
      stepVessel(vessel, steps)
      expect(vessel.suspended.every((count) => count >= 0)).toBe(true)
    }
  })

  it('is identical however steps are grouped', () => {
    const together = vesselFor('storm', 30, 40)
    const grouped = vesselFor('storm', 30, 40)
    const sizes = [1, 7, 64]

    stepVessel(together, 9600)
    for (let call = 0; grouped.stepIndex < 9600; call += 1) {
      const size = sizes[call % sizes.length]!
      stepVessel(grouped, Math.min(size, 9600 - grouped.stepIndex))
    }

    expect(grouped.stepIndex).toBe(together.stepIndex)
    expect(grouped.suspended).toEqual(together.suspended)
  })

  it('grows flocs', () => {
    const vessel = vesselFor('calm', 30, 40)
    expect(meanFlocMicrons(vessel)).toBeLessThan(10)

    stepVessel(vessel, RAPID_MIX_STEPS + FLOCCULATION_STEPS)

    expect(meanFlocMicrons(vessel)).toBeGreaterThan(250)
    expect(meanFlocMicrons(vessel)).toBeLessThan(550)
  })

  it('changes phase on the step that ends each one', () => {
    const vessel = vesselFor('calm', 30, 40)
    expect(vessel.phase).toBe('rapidMix')

    stepVessel(vessel, RAPID_MIX_STEPS - 1)
    expect(vessel.phase).toBe('rapidMix')
    stepVessel(vessel, 1)
    expect(vessel.phase).toBe('flocculation')

    stepVessel(vessel, FLOCCULATION_STEPS - 1)
    expect(vessel.phase).toBe('flocculation')
    expect(vessel.settledMass).toBe(0)
    stepVessel(vessel, 1)
    expect(vessel.phase).toBe('settling')

    stepVessel(vessel, SETTLING_STEPS - 1)
    expect(vessel.phase).toBe('settling')
    stepVessel(vessel, 1)
    expect(vessel.phase).toBe('done')
  })

  it('finishes and stays finished', () => {
    const vessel = vesselFor('calm', 30, 40)
    stepVessel(vessel, ALL_STEPS)
    expect(vessel.phase).toBe('done')
    const suspended = vessel.suspended.slice()
    const settledMass = vessel.settledMass

    stepVessel(vessel, 1000)

    expect(vessel.phase).toBe('done')
    expect(vessel.stepIndex).toBe(ALL_STEPS)
    expect(vessel.suspended).toEqual(suspended)
    expect(vessel.settledMass).toBe(settledMass)
  })

  it('clear water with no alum stays at zero', () => {
    const vessel = createVessel({
      water: { ...WATERS.calm, solidsMgL: 0 },
      treatment: { alumMgL: 0, addedAlkalinityMgL: 0 },
      mixingG: 40,
    })
    expect(cloudiness(vessel)).toBe(0)

    for (const steps of PHASE_STEPS) {
      stepVessel(vessel, steps)
      expect(cloudiness(vessel)).toBe(0)
      expect(meanFlocMicrons(vessel)).toBe(0)
      expect(vessel.settledMass).toBe(0)
    }
  })

  it('rejects bad step counts', () => {
    const vessel = vesselFor('calm', 30, 40)

    for (const steps of [-1, 0.5, Number.NaN, Infinity]) {
      expect(() => stepVessel(vessel, steps)).toThrow(RangeError)
      expect(() => stepVessel(vessel, steps)).toThrow(/steps/)
    }
    expect(vessel.stepIndex).toBe(0)
  })
})

describe('createVessel', () => {
  it('rejects bad mixing', () => {
    for (const mixingG of [Number.NaN, 9, 151]) {
      expect(() => vesselFor('calm', 30, mixingG)).toThrow(/mixingG/)
    }
  })

  it('rejects a bad step length', () => {
    const { input } = vesselFor('calm', 30, 40)

    for (const stepSeconds of [0, -1, Number.NaN, Infinity]) {
      expect(() => createVessel(input, stepSeconds)).toThrow(RangeError)
      expect(() => createVessel(input, stepSeconds)).toThrow(/stepSeconds/)
    }
  })
})
