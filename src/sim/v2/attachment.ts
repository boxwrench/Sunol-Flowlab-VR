import type { Equilibrium } from '../../water/equilibrium'
import type { WaterState } from '../../water/waterState'
import { COAGULATION_CONFIG as config } from './config'

export interface Attachment {
  readonly charge: number // -1 untreated, 0 neutral, capped at 1.5
  readonly neutralisation: number // 0 to 1
  readonly sweep: number // 0 to 1
  readonly efficiency: number // 0 to 1, combined
}

const UMOL_PER_MOL = 1e6

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

export function solveAttachment(
  water: WaterState,
  eq: Equilibrium,
): Attachment {
  const demandUeqL =
    config.chargeDemandBaseUeqL +
    config.chargeDemandPerSolidsUeqMg * water.solidsMgL
  const chargePerAluminum = clamp(
    (config.chargeZeroPh - eq.ph) / config.chargePhSpan,
    0,
    config.maxChargePerAluminum,
  )
  const supplyUeqL = eq.totalAluminumMolL * UMOL_PER_MOL * chargePerAluminum
  const charge = clamp(supplyUeqL / demandUeqL - 1, -1, config.maxCharge)
  const neutralisation = Math.exp(-((charge / config.neutralisationWidth) ** 2))

  const half =
    config.sweepHalfAluminumMgL + config.sweepHalfPerSolids * water.solidsMgL
  const solidSquared = eq.solidAluminumMgL ** 2
  const sweep = solidSquared / (solidSquared + half ** 2)

  // Simplified: the two mechanisms are treated as independent chances.
  const efficiency = 1 - (1 - neutralisation) * (1 - sweep)

  return { charge, neutralisation, sweep, efficiency }
}
