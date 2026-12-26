import { equilibriumConstants } from './constants'

export interface WaterState {
  readonly alkalinityMgL: number // as CaCO3, 0 to 500
  readonly ph: number // 4 to 10
  readonly temperatureC: number // 0 to 35
  readonly solidsMgL: number // suspended particles, 0 to 1000
}

export type WaterId = 'calm' | 'storm' | 'lowAlkalinity' | 'cold'

// Our assumption: all four waters are invented for teaching.
export const WATERS: Readonly<Record<WaterId, WaterState>> = Object.freeze({
  calm: Object.freeze({
    alkalinityMgL: 80,
    ph: 7.6,
    temperatureC: 18,
    solidsMgL: 12,
  }),
  storm: Object.freeze({
    alkalinityMgL: 60,
    ph: 7.4,
    temperatureC: 15,
    solidsMgL: 150,
  }),
  lowAlkalinity: Object.freeze({
    alkalinityMgL: 15,
    ph: 7.0,
    temperatureC: 16,
    solidsMgL: 25,
  }),
  cold: Object.freeze({
    alkalinityMgL: 80,
    ph: 7.6,
    temperatureC: 3,
    solidsMgL: 12,
  }),
})

export function assertInRange(
  name: string,
  value: number,
  minimum: number,
  maximum: number,
): void {
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new RangeError(
      `${name} must be from ${minimum} to ${maximum}, got ${value}`,
    )
  }
}

// Our assumption: this much below zero, in equivalents per liter, is rounding.
const ROUNDING_EQUIVALENTS_PER_L = 1e-12

// Our assumption: these limits bound what the model accepts.
export function validateWater(water: WaterState): void {
  assertInRange('alkalinityMgL', water.alkalinityMgL, 0, 500)
  assertInRange('ph', water.ph, 4, 10)
  assertInRange('temperatureC', water.temperatureC, 0, 35)
  assertInRange('solidsMgL', water.solidsMgL, 0, 1000)

  // Hydroxide alone gives a high pH some alkalinity. Less than that would mean
  // a negative amount of inorganic carbon.
  const h = 10 ** -water.ph
  const { kw } = equilibriumConstants(water.temperatureC)
  // 50,000 mg CaCO3 per equivalent (standard equivalent weight).
  const carbonEquivalents = water.alkalinityMgL / 50000 - kw / h + h
  if (carbonEquivalents < -ROUNDING_EQUIVALENTS_PER_L) {
    throw new RangeError(
      `alkalinityMgL ${water.alkalinityMgL} is too low for pH ${water.ph}`,
    )
  }
}
