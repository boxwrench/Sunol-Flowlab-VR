export interface EquilibriumConstants {
  readonly kw: number
  readonly k1: number
  readonly k2: number
  readonly beta: readonly [number, number, number, number]
  readonly kSolid: number
}

// SI gas constant, J/(mol K).
const GAS_CONSTANT = 8.314462618
// Thermochemical calorie: 1 kcal in J.
const JOULES_PER_KCAL = 4184
// SI definition of the Celsius scale.
const KELVIN_OFFSET = 273.15
// USGS PHREEQC phreeqc.dat: log K values are given at 25 C.
const REFERENCE_K = 298.15

interface Reaction {
  readonly logK: number // at 25 C
  readonly enthalpyJ: number
}

function reaction(logK: number, enthalpyJ: number): Reaction {
  return Object.freeze({ logK, enthalpyJ })
}

// USGS PHREEQC phreeqc.dat
const WATER = reaction(-14, 56400)
const CO2_TO_BICARBONATE = reaction(-6.352, 2.177 * JOULES_PER_KCAL)
const BICARBONATE_TO_CARBONATE = reaction(-10.329, 3.561 * JOULES_PER_KCAL)
const ALOH = reaction(-5, 11.49 * JOULES_PER_KCAL)
const ALOH2 = reaction(-10.1, 26.9 * JOULES_PER_KCAL)
const ALOH3_DISSOLVED = reaction(-16.9, 39.89 * JOULES_PER_KCAL)
const ALOH4 = reaction(-22.7, 42.3 * JOULES_PER_KCAL)
const ALOH3_SOLID = reaction(10.8, -26.5 * JOULES_PER_KCAL)

// Simplified: van 't Hoff with an enthalpy that does not change with temperature.
function atTemperature({ logK, enthalpyJ }: Reaction, kelvin: number): number {
  return (
    10 **
    (logK -
      (enthalpyJ / (GAS_CONSTANT * Math.LN10)) * (1 / kelvin - 1 / REFERENCE_K))
  )
}

export function equilibriumConstants(
  temperatureC: number,
): EquilibriumConstants {
  const kelvin = temperatureC + KELVIN_OFFSET
  return {
    kw: atTemperature(WATER, kelvin),
    k1: atTemperature(CO2_TO_BICARBONATE, kelvin),
    k2: atTemperature(BICARBONATE_TO_CARBONATE, kelvin),
    beta: [
      atTemperature(ALOH, kelvin),
      atTemperature(ALOH2, kelvin),
      atTemperature(ALOH3_DISSOLVED, kelvin),
      atTemperature(ALOH4, kelvin),
    ],
    kSolid: atTemperature(ALOH3_SOLID, kelvin),
  }
}

export function viscosityPaS(temperatureC: number): number {
  // Our assumption: the common empirical fit for liquid water (Pa s, T in K).
  // Checked against Table 1, page 3 of Filip and Pivokonsky 2026,
  // https://doi.org/10.3390/environments13010040.
  return 2.414e-5 * 10 ** (247.8 / (temperatureC + KELVIN_OFFSET - 140))
}
