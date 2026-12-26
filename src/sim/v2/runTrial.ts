import type { Equilibrium } from '../../water/equilibrium'
import type { WaterState } from '../../water/waterState'
import type { Attachment } from './attachment'
import {
  cloudiness,
  createVessel,
  meanFlocMicrons,
  stepVessel,
  type VesselInput,
} from './vessel'

export interface TrialResult {
  readonly equilibrium: Equilibrium
  readonly attachment: Attachment
  readonly cloudiness: number
  readonly flocMicrons: number // at the end of flocculation
  readonly treatedWater: WaterState // what the next lab would receive
}

/** Runs one whole treatment, from rapid mix to the end of settling. */
export function runTrial(
  input: VesselInput,
  stepSeconds?: number,
): TrialResult {
  const vessel = createVessel(input, stepSeconds)
  stepVessel(vessel, vessel.rates.flocculationEnd)
  const flocMicrons = meanFlocMicrons(vessel)
  // stepVessel stops at the end, so this covers all of settling.
  stepVessel(vessel, vessel.rates.settlingEnd)

  const { equilibrium, attachment } = vessel
  const finalCloudiness = cloudiness(vessel)
  // treatedWater does not yet carry dissolved aluminum or excess acidity, and
  // extreme inputs can fall outside validateWater's limits. Settle both when a
  // second lab needs them.
  return {
    equilibrium,
    attachment,
    cloudiness: finalCloudiness,
    flocMicrons,
    treatedWater: {
      alkalinityMgL: equilibrium.alkalinityMgL,
      ph: equilibrium.ph,
      temperatureC: input.water.temperatureC,
      // Simplified: the relative cloudiness scale stands in for solids.
      solidsMgL: finalCloudiness,
    },
  }
}
