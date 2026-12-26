// Every setting of the v2 coagulation model. "Simplified" marks a real effect
// reduced for teaching; "Numerical" marks a choice about the calculation only.
export const COAGULATION_CONFIG = Object.freeze({
  // Charge the water asks for before any solids, µeq/L. Our assumption.
  chargeDemandBaseUeqL: 12,
  // Added charge demand per suspended solids, µeq/mg. Our assumption.
  chargeDemandPerSolidsUeqMg: 0.5,
  // pH. Simplified: precipitate loses its charge near 8.
  chargeZeroPh: 8.0,
  // pH units below chargeZeroPh per unit of charge per aluminum.
  // Our assumption.
  chargePhSpan: 2.0,
  // µeq of positive charge per µmol of aluminum, at most. Our assumption.
  maxChargePerAluminum: 1.5,
  // Largest overshoot past neutral, relative to demand. Our assumption.
  maxCharge: 1.5,
  // Relative charge over which particles still stick. Our assumption.
  neutralisationWidth: 0.45,
  // Solid aluminum, mg/L as Al, for half sweep capture. Our assumption.
  sweepHalfAluminumMgL: 2.0,
  // mg/L of Al added to that half value per mg/L of solids.
  // Our assumption: more particles to catch.
  sweepHalfPerSolids: 0.015,
  // Fraction of collisions that stick at full efficiency. Our assumption.
  collisionSuccess: 0.4,
  // 1/s. Our assumption, for a floc at the reference point below.
  breakageRatePerS: 0.01,
  // Mixing intensity G, 1/s, that breakageRatePerS describes. Our assumption.
  breakageReferenceG: 40,
  // Floc size, m, that breakageRatePerS describes. Our assumption.
  breakageReferenceDiameterM: 100e-6,
  // Exponent on mixing intensity G, dimensionless. Our assumption.
  breakageMixingPower: 1.8,
  // Exponent on floc size, dimensionless. Our assumption.
  breakageSizePower: 2.0,
  // Fraction per °C. Our assumption, below 20 °C.
  coldWeakeningPerC: 0.015,
  // m. Simplified.
  primaryDiameterM: 2e-6,
  // Dimensionless. Simplified; v1's 2.0 made flocs grow unrealistically fast.
  fractalDimension: 2.3,
  // kg/m³. Our assumption: clay at 2650, less water at 1000.
  particleDensityExcessKgM3: 1650,
  // mL/g. Our assumption: swollen, mostly water.
  precipitateVolumeMlPerG: 25,
  // kg/m³. Our assumption.
  precipitateDensityExcessKgM3: 100,
  // Dimensionless. Our assumption, relative to clay.
  precipitateCloudiness: 0.25,
  // Count. Numerical; enough that almost no mass reaches the top class.
  sizeClasses: 32,
  // s. Numerical; see Task 5.
  stepSeconds: 0.125,
  // s. Simplified.
  rapidMixSeconds: 60,
  // Mixing intensity G, 1/s. Simplified.
  rapidMixG: 300,
  // s. Simplified.
  flocculationSeconds: 1200,
  // s. Simplified.
  settlingSeconds: 1800,
  // m. Simplified; same for jars and tank.
  settlingDepthM: 0.15,
} as const)
