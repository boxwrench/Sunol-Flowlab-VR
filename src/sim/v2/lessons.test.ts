import { describe, expect, it } from 'vitest'
import {
  validateWater,
  WATERS,
  type WaterId,
  type WaterState,
} from '../../water/waterState'
import { runTrial } from './runTrial'
import {
  cloudiness,
  createVessel,
  meanFlocMicrons,
  stepVessel,
  type VesselInput,
} from './vessel'

// One finished-water limit for every water, on the relative cloudiness scale.
const CLEAR = 2.5

const WATER_IDS = Object.keys(WATERS) as WaterId[]

function inputFor(
  water: WaterState,
  alumMgL: number,
  addedAlkalinityMgL = 0,
  mixingG = 40,
): VesselInput {
  return { water, treatment: { alumMgL, addedAlkalinityMgL }, mixingG }
}

function cloud(id: WaterId, alum: number, added = 0, mixingG = 40): number {
  return runTrial(inputFor(WATERS[id], alum, added, mixingG)).cloudiness
}

function alkalinity(id: WaterId, alum: number): number {
  return runTrial(inputFor(WATERS[id], alum)).treatedWater.alkalinityMgL
}

describe('the lessons', () => {
  it('calm water: works, overshoots, then sweeps', () => {
    expect(cloud('calm', 5)).toBeGreaterThan(10)
    expect(cloud('calm', 15)).toBeLessThan(CLEAR)
    expect(cloud('calm', 20)).toBeGreaterThan(8)
    expect(cloud('calm', 30)).toBeLessThan(CLEAR)
  })

  it('calm water: doubling a good dose gains little and costs alkalinity', () => {
    expect(cloud('calm', 40) - cloud('calm', 80)).toBeLessThan(1)
    expect(alkalinity('calm', 40) - alkalinity('calm', 80)).toBeGreaterThan(15)
  })

  it('storm water: the dose that clears calm water fails', () => {
    expect(cloud('storm', 15)).toBeGreaterThan(100)
    expect(cloud('storm', 30)).toBeLessThan(CLEAR)
  })

  it('low alkalinity: adding alkalinity widens the range that works', () => {
    const doses = [5, 10, 15, 20, 25, 30, 40, 50, 60, 80]
    const working = (added: number) =>
      doses.filter((dose) => cloud('lowAlkalinity', dose, added) <= CLEAR)
        .length

    expect(working(0)).toBeLessThanOrEqual(2)
    expect(working(40)).toBeGreaterThanOrEqual(5)
  })

  it('mixing: best speed is inside the range', () => {
    const middle = cloud('calm', 30, 0, 40)

    expect(cloud('calm', 30, 0, 10)).toBeGreaterThan(2 * middle)
    expect(cloud('calm', 30, 0, 150)).toBeGreaterThan(2 * middle)
  })

  it('cold: the same water clears less well than when warm', () => {
    const warmWater = { ...WATERS.cold, temperatureC: 20 }
    const warm = runTrial(inputFor(warmWater, 30)).cloudiness

    expect(cloud('cold', 30)).toBeGreaterThan(1.5 * warm)
  })

  it('no water stores an answer', () => {
    for (const id of WATER_IDS) {
      expect(Object.keys(WATERS[id]).sort()).toEqual([
        'alkalinityMgL',
        'ph',
        'solidsMgL',
        'temperatureC',
      ])
    }
  })
})

describe('runTrial', () => {
  it('reports the finished vessel and the water it hands on', () => {
    const vessel = createVessel(inputFor(WATERS.calm, 30))
    stepVessel(vessel, vessel.rates.flocculationEnd)
    const flocMicrons = meanFlocMicrons(vessel)
    stepVessel(vessel, vessel.rates.settlingEnd)

    expect(runTrial(vessel.input)).toEqual({
      equilibrium: vessel.equilibrium,
      attachment: vessel.attachment,
      cloudiness: cloudiness(vessel),
      flocMicrons,
      treatedWater: {
        alkalinityMgL: vessel.equilibrium.alkalinityMgL,
        ph: vessel.equilibrium.ph,
        temperatureC: WATERS.calm.temperatureC,
        solidsMgL: cloudiness(vessel),
      },
    })
  })

  it('hands on water the next lab accepts', () => {
    for (const id of WATER_IDS) {
      for (const alum of [0, 15, 40, 80]) {
        for (const added of [0, 40]) {
          const { treatedWater } = runTrial(inputFor(WATERS[id], alum, added))

          expect(
            () => validateWater(treatedWater),
            `${id}, alum ${alum}, added ${added}`,
          ).not.toThrow()
        }
      }
    }
  })

  it('repeats exactly', () => {
    const input = inputFor(WATERS.storm, 30)

    expect(runTrial(input)).toEqual(runTrial(input))
  })

  it('does not depend on step size', () => {
    const cases = [
      inputFor(WATERS.calm, 30),
      inputFor(WATERS.calm, 30, 0, 150),
      inputFor(WATERS.storm, 30),
      inputFor(WATERS.cold, 30),
    ]

    for (const input of cases) {
      const coarse = runTrial(input, 0.125).cloudiness
      const fine = runTrial(input, 0.0625).cloudiness

      expect(Math.abs(coarse - fine)).toBeLessThan(0.15)
    }
  })
})
