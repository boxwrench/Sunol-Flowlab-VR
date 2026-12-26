import { equilibriumConstants, type EquilibriumConstants } from './constants'
import { assertInRange, validateWater, type WaterState } from './waterState'

export interface Treatment {
  readonly alumMgL: number // 0 to 200
  readonly addedAlkalinityMgL: number // as CaCO3, added as baking soda, 0 to 200
}

export interface Equilibrium {
  readonly ph: number
  readonly alkalinityMgL: number
  readonly dissolvedAluminumMgL: number // as Al
  readonly solidAluminumMgL: number // as Al
  readonly totalAluminumMolL: number
}

// EPA 815-R-99-012 p. D-1: alum is Al2(SO4)3.14H2O.
const ALUM_G_PER_MOL = 594
const AL_PER_ALUM = 2
// Standard equivalent weight of CaCO3: 50,000 mg per equivalent.
const CACO3_MG_PER_EQUIVALENT = 50000
// Standard atomic weight of aluminum.
const AL_G_PER_MOL = 26.98
const MG_PER_G = 1000
// Our assumption: the pH search bracket covers every accepted input.
const LOWEST_PH = 2
const HIGHEST_PH = 12
// Our assumption: enough halvings to reach double precision.
const BISECTIONS = 60

// Simplified: activity corrections are left out, so concentrations stand in
// for activities throughout.

// Al3+ and its four hydrolysis products, each relative to free Al3+.
function aluminumSpecies(
  h: number,
  [b1, b2, b3, b4]: EquilibriumConstants['beta'],
) {
  return [1, b1 / h, b2 / h ** 2, b3 / h ** 3, b4 / h ** 4] as const
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

// Equivalents of bicarbonate and carbonate per mole of inorganic carbon.
function carbonCharge(h: number, { k1, k2 }: EquilibriumConstants): number {
  const denominator = h * h + k1 * h + k1 * k2
  const bicarbonate = (k1 * h) / denominator
  const carbonate = (k1 * k2) / denominator
  return bicarbonate + 2 * carbonate
}

// Free and dissolved aluminum, and the charge carried by the dissolved part.
function aluminumAt(h: number, total: number, k: EquilibriumConstants) {
  const species = aluminumSpecies(h, k.beta)
  const speciesSum = sum(species)
  const free = Math.min(k.kSolid * h ** 3, total / speciesSum)
  const [, s1, s2, , s4] = species
  return {
    dissolved: free * speciesSum,
    charge: free * (3 + 2 * s1 + s2 - s4),
  }
}

/** Dissolved aluminum, as Al, when the solid is present. */
export function dissolvedAluminumMgLAt(
  ph: number,
  temperatureC: number,
): number {
  const k = equilibriumConstants(temperatureC)
  const h = 10 ** -ph
  const molL = k.kSolid * h ** 3 * sum(aluminumSpecies(h, k.beta))
  return molL * AL_G_PER_MOL * MG_PER_G
}

export function solveEquilibrium(
  water: WaterState,
  treatment: Treatment,
): Equilibrium {
  validateWater(water)
  // Our assumption: these limits bound what the model accepts.
  assertInRange('alumMgL', treatment.alumMgL, 0, 200)
  assertInRange('addedAlkalinityMgL', treatment.addedAlkalinityMgL, 0, 200)

  const k = equilibriumConstants(water.temperatureC)
  const rawH = 10 ** -water.ph
  const rawAlkalinity = water.alkalinityMgL / CACO3_MG_PER_EQUIVALENT
  const added = treatment.addedAlkalinityMgL / CACO3_MG_PER_EQUIVALENT
  // validateWater has rejected real negatives, so this only removes rounding.
  const rawCarbon = Math.max(
    0,
    (rawAlkalinity - k.kw / rawH + rawH) / carbonCharge(rawH, k),
  )
  // Simplified: closed to air, so inorganic carbon changes only with the dose.
  const carbon = rawCarbon + added
  const totalAluminum =
    (treatment.alumMgL / MG_PER_G / ALUM_G_PER_MOL) * AL_PER_ALUM
  const alkalinityAt = (h: number) => carbon * carbonCharge(h, k) + k.kw / h - h

  // Charge balance: each Al arrives with sulfate that takes 3 equivalents.
  const target = rawAlkalinity + added - 3 * totalAluminum
  let low = LOWEST_PH
  let high = HIGHEST_PH
  for (let step = 0; step < BISECTIONS; step += 1) {
    const middle = (low + high) / 2
    const h = 10 ** -middle
    if (alkalinityAt(h) - aluminumAt(h, totalAluminum, k).charge < target) {
      low = middle
    } else {
      high = middle
    }
  }

  const ph = (low + high) / 2
  const h = 10 ** -ph
  const { dissolved } = aluminumAt(h, totalAluminum, k)
  const mgPerMol = AL_G_PER_MOL * MG_PER_G
  return {
    ph,
    alkalinityMgL: Math.max(0, alkalinityAt(h)) * CACO3_MG_PER_EQUIVALENT,
    dissolvedAluminumMgL: dissolved * mgPerMol,
    // Rounding can leave a tiny negative when nothing has precipitated.
    solidAluminumMgL: Math.max(0, totalAluminum - dissolved) * mgPerMol,
    totalAluminumMolL: totalAluminum,
  }
}
