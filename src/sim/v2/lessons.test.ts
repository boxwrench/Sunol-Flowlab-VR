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

  it('storm water: going well past a working dose neither helps nor hurts much', () => {
    for (const alum of [40, 60, 80]) {
      expect(cloud('storm', alum), `alum ${alum}`).toBeLessThan(1)
    }
  })

  it('low alkalinity: adding alkalinity widens the range that works', () => {
    const doses = [5, 10, 15, 20, 25, 30, 40, 50, 60, 80]
    const working = (added: number) =>
      doses.filter((dose) => cloud('lowAlkalinity', dose, added) <= CLEAR)
        .length

    expect(working(0)).toBeLessThanOrEqual(2)
    expect(working(40)).toBeGreaterThanOrEqual(5)
  })

  it('mixing: too slow leaves particles behind at modest doses', () => {
    for (const [id, alum] of [
      ['calm', 15],
      ['cold', 30],
      ['storm', 25],
    ] as const) {
      expect(cloud(id, alum, 0, 10), `${id} ${alum}`).toBeGreaterThan(
        2 * cloud(id, alum, 0, 40),
      )
    }
  })

  it('mixing: too fast breaks floc', () => {
    for (const [id, alum] of [
      ['calm', 15],
      ['calm', 40],
      ['cold', 30],
      ['storm', 25],
      ['storm', 40],
    ] as const) {
      expect(cloud(id, alum, 0, 150), `${id} ${alum}`).toBeGreaterThan(
        2 * cloud(id, alum, 0, 40),
      )
    }
  })

  it('mixing: at a heavy dose gentle mixing clears best', () => {
    for (const id of ['calm', 'storm'] as const) {
      expect(cloud(id, 40, 0, 10), id).toBeLessThan(cloud(id, 40, 0, 40))
    }
  })

  it('cold: the same water clears less well than when warm', () => {
    const warmWater = { ...WATERS.cold, temperatureC: 20 }
    const warm = runTrial(inputFor(warmWater, 30)).cloudiness

    expect(cloud('cold', 30)).toBeGreaterThan(1.5 * warm)
  })

  it('cold: the same water needs more alum than when warm', () => {
    const lowestClear = (water: WaterState) =>
      [25, 28, 30, 32, 35, 38, 40].find(
        (alum) => runTrial(inputFor(water, alum)).cloudiness <= CLEAR,
      )
    const warm = lowestClear({ ...WATERS.cold, temperatureC: 20 })
    const cold = lowestClear(WATERS.cold)

    expect(warm).toBeDefined()
    expect(cold).toBeDefined()
    expect(cold!).toBeGreaterThan(warm!)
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
      inputFor(WATERS.storm, 40),
      inputFor(WATERS.storm, 80),
      inputFor(WATERS.storm, 30, 0, 10),
      inputFor(WATERS.cold, 30),
      // The heaviest dose the vessel accepts, where growth is hardest to step.
      inputFor(WATERS.calm, 100, 0, 150),
      inputFor(WATERS.storm, 100, 0, 100),
    ]

    for (const input of cases) {
      const coarse = runTrial(input, 0.125)
      const fine = runTrial(input, 0.0625)

      // Equal results would mean the step length was never passed on.
      expect(coarse.cloudiness).not.toBe(fine.cloudiness)
      expect(Math.abs(coarse.cloudiness - fine.cloudiness)).toBeLessThan(0.15)
      expect(coarse.flocMicrons / fine.flocMicrons).toBeGreaterThan(0.9)
      expect(coarse.flocMicrons / fine.flocMicrons).toBeLessThan(1.1)
    }
  })
})
