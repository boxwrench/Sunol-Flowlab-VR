import { viscosityPaS } from '../../water/constants'
import {
  solveEquilibrium,
  type Equilibrium,
  type Treatment,
} from '../../water/equilibrium'
import { assertInRange, type WaterState } from '../../water/waterState'
import { solveAttachment, type Attachment } from './attachment'
import { COAGULATION_CONFIG as config } from './config'

export type VesselPhase = 'rapidMix' | 'flocculation' | 'settling' | 'done'

export interface VesselInput {
  readonly water: WaterState
  readonly treatment: Treatment
  readonly mixingG: number // slow-mix intensity at 20 C, 10 to 150 per second
}

interface MixingRates {
  readonly collisions: Float64Array // m³ per step, at [i * CLASSES + j], j <= i
  readonly broken: Float64Array // fraction breaking per step, per class
}

interface VesselRates {
  readonly rapidMixEnd: number // step index at which each phase ends
  readonly flocculationEnd: number
  readonly settlingEnd: number
  readonly rapidMix: MixingRates
  readonly flocculation: MixingRates
  readonly settled: Float64Array // fraction settling per step, per class
}

export interface Vessel {
  readonly input: VesselInput
  readonly equilibrium: Equilibrium
  readonly attachment: Attachment
  readonly diametersM: Float64Array // per size class
  readonly suspended: Float64Array // flocs per m³ per class; mutated by stepVessel
  readonly initialMass: number
  settledMass: number // in primary-particle units, like initialMass
  phase: VesselPhase
  stepIndex: number
  readonly rates: VesselRates // internal: precomputed so stepping never allocates
}

const CLASSES = config.sizeClasses
// Each class has twice the mass of the one before, in primary particles.
const CLASS_MASS = Float64Array.from({ length: CLASSES }, (_, i) => 2 ** i)

// Our assumption: these limits bound what the model accepts.
// Above about 115 mg/L of alum with fast mixing, the shipped time step is too
// coarse and flocs grow without limit, so the vessel stops below that.
const HIGHEST_ALUM_MG_L = 100
const LOWEST_MIXING_G = 10
const HIGHEST_MIXING_G = 150
// Standard formula weight of Al(OH)3, g/mol.
const HYDROXIDE_G_PER_MOL = 78
// Standard atomic weight of aluminum, g/mol.
const AL_G_PER_MOL = 26.98
// Clay, 2650 kg/m³, in g/m³; mg/L is the same as g/m³.
const CLAY_G_PER_M3 = 2.65e6
// Unit conversions.
const ML_PER_M3 = 1e6
const MICRONS_PER_M = 1e6
// Standard gravity, rounded, m/s².
const GRAVITY = 9.81
// Our assumption: mixing G is stated, and flocs are full strength, at 20 °C.
const REFERENCE_C = 20
// Numerical: how far from whole a step count may be through rounding.
const STEP_COUNT_TOLERANCE = 1e-9

function hydroxideMgL(equilibrium: Equilibrium): number {
  return (equilibrium.solidAluminumMgL * HYDROXIDE_G_PER_MOL) / AL_G_PER_MOL
}

function mixingRates(
  g: number,
  diametersM: Float64Array,
  efficiency: number,
  strength: number,
  stepSeconds: number,
): MixingRates {
  const collisions = new Float64Array(CLASSES * CLASSES)
  const broken = new Float64Array(CLASSES)
  for (let i = 0; i < CLASSES; i += 1) {
    const diameter = diametersM[i]!
    for (let j = 0; j <= i; j += 1) {
      collisions[i * CLASSES + j] =
        (g / 6) *
        (diameter + diametersM[j]!) ** 3 *
        efficiency *
        config.collisionSuccess *
        stepSeconds
    }
    const perSecond =
      (config.breakageRatePerS *
        (g / config.breakageReferenceG) ** config.breakageMixingPower *
        (diameter / config.breakageReferenceDiameterM) **
          config.breakageSizePower) /
      strength
    broken[i] = 1 - Math.exp(-perSecond * stepSeconds)
  }
  return { collisions, broken }
}

function settlingFractions(
  diametersM: Float64Array,
  densityExcess: number,
  viscosity: number,
  stepSeconds: number,
): Float64Array {
  // Stokes settling, with density falling as a fractal floc grows.
  const primaryPower = 3 - config.fractalDimension
  const sizePower = config.fractalDimension - 1
  return diametersM.map((diameter) => {
    const metersPerSecond =
      (GRAVITY *
        densityExcess *
        config.primaryDiameterM ** primaryPower *
        diameter ** sizePower) /
      (18 * viscosity)
    return (
      1 - Math.exp((-metersPerSecond * stepSeconds) / config.settlingDepthM)
    )
  })
}

function wholeSteps(phaseSeconds: number, stepSeconds: number): number {
  const exact = phaseSeconds / stepSeconds
  const steps = Math.round(exact)
  if (Math.abs(exact - steps) > STEP_COUNT_TOLERANCE * exact) {
    throw new RangeError(
      `stepSeconds must divide every phase into whole steps, got ${stepSeconds}`,
    )
  }
  return steps
}

function phaseAt(stepIndex: number, rates: VesselRates): VesselPhase {
  if (stepIndex < rates.rapidMixEnd) return 'rapidMix'
  if (stepIndex < rates.flocculationEnd) return 'flocculation'
  if (stepIndex < rates.settlingEnd) return 'settling'
  return 'done'
}

export function createVessel(
  input: VesselInput,
  stepSeconds: number = config.stepSeconds,
): Vessel {
  assertInRange('mixingG', input.mixingG, LOWEST_MIXING_G, HIGHEST_MIXING_G)
  assertInRange('alumMgL', input.treatment.alumMgL, 0, HIGHEST_ALUM_MG_L)
  if (!Number.isFinite(stepSeconds) || stepSeconds <= 0) {
    throw new RangeError(
      `stepSeconds must be positive and finite, got ${stepSeconds}`,
    )
  }

  const { water, treatment, mixingG } = input
  const equilibrium = solveEquilibrium(water, treatment)
  const attachment = solveAttachment(water, equilibrium)

  const clayVolume = water.solidsMgL / CLAY_G_PER_M3
  const precipitateVolume =
    (hydroxideMgL(equilibrium) * config.precipitateVolumeMlPerG) / ML_PER_M3
  const volume = clayVolume + precipitateVolume
  const initialMass = volume / ((Math.PI / 6) * config.primaryDiameterM ** 3)
  // Clear water has nothing to settle, so its density excess is left at zero.
  const densityExcess =
    volume === 0
      ? 0
      : (clayVolume * config.particleDensityExcessKgM3 +
          precipitateVolume * config.precipitateDensityExcessKgM3) /
        volume

  const suspended = new Float64Array(CLASSES)
  suspended[0] = initialMass
  const diametersM = CLASS_MASS.map(
    (mass) => config.primaryDiameterM * mass ** (1 / config.fractalDimension),
  )

  // The same stirring power gives a lower G in colder, thicker water.
  const viscosity = viscosityPaS(water.temperatureC)
  const gScale = Math.sqrt(viscosityPaS(REFERENCE_C) / viscosity)
  const strength =
    1 - config.coldWeakeningPerC * Math.max(0, REFERENCE_C - water.temperatureC)
  const ratesAt = (g: number) =>
    mixingRates(
      g * gScale,
      diametersM,
      attachment.efficiency,
      strength,
      stepSeconds,
    )

  const rapidMixEnd = wholeSteps(config.rapidMixSeconds, stepSeconds)
  const flocculationEnd =
    rapidMixEnd + wholeSteps(config.flocculationSeconds, stepSeconds)
  const rates: VesselRates = {
    rapidMixEnd,
    flocculationEnd,
    settlingEnd:
      flocculationEnd + wholeSteps(config.settlingSeconds, stepSeconds),
    rapidMix: ratesAt(config.rapidMixG),
    flocculation: ratesAt(mixingG),
    settled: settlingFractions(
      diametersM,
      densityExcess,
      viscosity,
      stepSeconds,
    ),
  }

  return {
    input,
    equilibrium,
    attachment,
    diametersM,
    suspended,
    initialMass,
    settledMass: 0,
    phase: phaseAt(0, rates),
    stepIndex: 0,
    rates,
  }
}

function mixOnce(counts: Float64Array, rates: MixingRates): void {
  const collisions = rates.collisions
  const broken = rates.broken

  // Growth. Each update is used by the pairs after it, so the order matters.
  // Bounded amounts keep every count positive at any step length.
  for (let i = CLASSES - 2; i >= 0; i -= 1) {
    for (let j = i; j >= 0; j -= 1) {
      const larger = counts[i]!
      const smaller = counts[j]!
      if (larger === 0 || smaller === 0) continue
      const rate = collisions[i * CLASSES + j]! * larger
      if (i === j) {
        const pairs = (0.5 * rate * larger) / (1 + rate)
        counts[i] = larger - 2 * pairs
        counts[i + 1]! += pairs
      } else {
        // Splitting the merged floc between classes conserves mass exactly.
        const share = CLASS_MASS[j]! / CLASS_MASS[i]!
        // Each joining floc uses only that share of a larger one.
        const joined = Math.min(smaller * (1 - Math.exp(-rate)), larger / share)
        counts[j] = smaller - joined
        counts[i] = larger - joined * share
        counts[i + 1]! += joined * share
      }
    }
  }

  // Breakage: a floc splits into two of the class below.
  for (let i = 1; i < CLASSES; i += 1) {
    const lost = counts[i]! * broken[i]!
    counts[i]! -= lost
    counts[i - 1]! += 2 * lost
  }
}

/** Moves flocs out of suspension and returns the mass that settled. */
function settleOnce(counts: Float64Array, settled: Float64Array): number {
  let mass = 0
  for (let i = 0; i < CLASSES; i += 1) {
    const lost = counts[i]! * settled[i]!
    counts[i]! -= lost
    mass += lost * CLASS_MASS[i]!
  }
  return mass
}

/** Runs up to `steps` steps, stopping at the end. Allocates nothing. */
export function stepVessel(vessel: Vessel, steps: number): void {
  if (!Number.isInteger(steps) || steps < 0) {
    throw new RangeError(`steps must be a non-negative integer, got ${steps}`)
  }
  const rates = vessel.rates
  for (let step = 0; step < steps && vessel.phase !== 'done'; step += 1) {
    if (vessel.phase === 'settling') {
      vessel.settledMass += settleOnce(vessel.suspended, rates.settled)
    } else {
      mixOnce(
        vessel.suspended,
        vessel.phase === 'rapidMix' ? rates.rapidMix : rates.flocculation,
      )
    }
    vessel.stepIndex += 1
    vessel.phase = phaseAt(vessel.stepIndex, rates)
  }
}

/** Suspended mass in primary particles per m³. */
export function suspendedMass(vessel: Vessel): number {
  let mass = 0
  for (let i = 0; i < CLASSES; i += 1) {
    mass += vessel.suspended[i]! * CLASS_MASS[i]!
  }
  return mass
}

/** Mass-weighted mean floc diameter, or 0 when nothing is suspended. */
export function meanFlocMicrons(vessel: Vessel): number {
  let mass = 0
  let weighted = 0
  for (let i = 0; i < CLASSES; i += 1) {
    const classMass = vessel.suspended[i]! * CLASS_MASS[i]!
    mass += classMass
    weighted += classMass * vessel.diametersM[i]!
  }
  return mass === 0 ? 0 : (weighted / mass) * MICRONS_PER_M
}

/** Relative scale: the one record of how clear the water is. */
export function cloudiness(vessel: Vessel): number {
  if (vessel.initialMass === 0) return 0
  return (
    (suspendedMass(vessel) / vessel.initialMass) *
    (vessel.input.water.solidsMgL +
      config.precipitateCloudiness * hydroxideMgL(vessel.equilibrium))
  )
}
