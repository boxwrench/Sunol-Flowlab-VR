# FlowLab v2 Step 1: Chemistry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tested, browser-free chemistry and floc model in which the best treatment comes from the water itself, plus a sourced claim for every readout.

**Architecture:** `src/water` solves pH, alkalinity and aluminum as one charge balance. `src/sim/v2` turns that into a sticking chance and steps a floc size distribution through mixing and settling. `src/references` holds claims and sources. The v1 app keeps running untouched beside it.

**Tech Stack:** TypeScript 6, Vitest 4, Node 24. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-26-flowlab-v2-design.md`, build step 1. Steps 2 to 7 each get their own plan.

## Global Constraints

- Work on branch `v2`. Never push to `main`: it deploys the live site.
- Add nothing to `package.json`. Library upgrades are a separate change.
- `src/water`, `src/sim/v2` and `src/references` import no React, Three.js, DOM or XR code, and never use `Math.random` or the clock.
- Existing v1 source files are not modified. All v1 tests keep passing.
- No allocation inside `stepVessel`.
- No water stores an optimum, best or target dose.
- Cloudiness is a relative scale. Never name or label it NTU.
- pH, mg/L and °C are real units. The waters are invented.
- Every constant carries a comment: its source, or "Our assumption".
- "Not operating guidance" stays true: no text may recommend a dose.

## Decision to know about: size classes instead of individual particles

v1 tracks 500 particles in one tank. v2 needs seven live vessels that agree. Each vessel therefore stores how many flocs exist in each of 32 size classes, where each class has twice the mass of the one before. The renderer later draws representative flocs from those counts. This keeps v1's promises (fixed step, exact mass conservation, repeatable, one clarity record) and needs no random numbers. A seed is only needed later, to place drawn flocs.

## Evidence behind the numbers

A throwaway prototype was run before this plan was written:

- pH matched USGS PHREEQC within 0.10 in 20 of 20 cases, and within 0.03 in 18.
- A time step of 1 s gave a false "best mixing speed". Most of that came from a wrong cap in the pair loop, found in the final review. With the cap fixed, the results tested settle at 0.125 s. Above about 115 mg/L of alum with fast mixing they do not, so the vessel accepts at most 100 mg/L. **The step is 0.125 s and must not be raised to save time** without rerunning Task 5's step-size test.
- All 13 tuned settings were moved up and down 20%. Rerun after the cap fix, added alkalinity helped low-alkalinity water in all 26 cases. Storm water stayed cloudy at 15 mg/L in 25 of them; the exception was `chargeZeroPh` raised 20%. Calm water's narrow window at 15 mg/L is more delicate: it closed in some cases, leaving calm water needing 25 to 35 mg/L. So calm water needing less alum than storm water is a result of these settings, not a firm law.

**One lesson changed.** The design says too much alum makes calm water worse. The model shows something more specific: 15 mg/L works by neutralising charge, 20 mg/L overshoots and turns cloudy again, and 30 mg/L and up works by sweep floc. Beyond that, more alum barely helps while using chemical and alkalinity and making more sludge. This follows the design's rule to change the lesson, not the result.

## Review Focus

1. Dose, temperature or mixing that is not a number, negative or out of range: throw a `RangeError` naming the field, never return `NaN`. (Task 2, Task 4)
2. Alum uses up all the alkalinity: pH stays finite and above 4, and reported alkalinity never goes below 0. (Task 2)
3. Perfectly clear water with no alum: no division by zero, and cloudiness is 0. (Task 4)
4. Uneven headset frames: stepping in any grouping gives the identical result. (Task 4)
5. Stepping after the run has finished: nothing changes. (Task 4)

## Files

| File                              | Responsibility                                               |
| --------------------------------- | ------------------------------------------------------------ |
| `src/water/constants.ts`          | Equilibrium constants with temperature correction; viscosity |
| `src/water/waterState.ts`         | `WaterState`, validation, the four waters                    |
| `src/water/equilibrium.ts`        | pH, alkalinity, dissolved and solid aluminum                 |
| `src/water/fixtures/phreeqc.json` | Reference values from USGS PHREEQC                           |
| `src/sim/v2/config.ts`            | Every tuned setting, labelled as sourced or assumed          |
| `src/sim/v2/attachment.ts`        | Charge neutralisation and sweep capture                      |
| `src/sim/v2/vessel.ts`            | One jar or tank: growth, breakage, settling, clarity         |
| `src/sim/v2/runTrial.ts`          | Runs a whole treatment headlessly; water in, water out       |
| `src/references/claims.ts`        | Claims, sources and labels                                   |
| `tests/v2-boundaries.test.mjs`    | Import and naming rules above                                |

Tests sit beside their files as `*.test.ts`.

---

### Task 1: Branch, rules and boundaries

**Files:**

- Modify: `CLAUDE.md`
- Create: `tests/v2-boundaries.test.mjs`

- [ ] **Step 1: Create the branch and get a clean baseline**

```bash
git switch -c v2
npx --yes npm@11.18.0 ci
npm test && npm run typecheck && npm run lint
```

Expected: all pass. If v1 already fails something, stop and report it.

- [ ] **Step 2: Commit the approved documents**

```bash
git add docs/superpowers docs/narration docs/audio
git commit -m "docs: add approved v2 design, chemistry plan, narration and sound briefs"
```

- [ ] **Step 3: Add a section to the top of `CLAUDE.md`, below the title**

```markdown
## Version 2 authority

Version 2 is authorized by the product owner and governed by
`docs/superpowers/specs/2026-12-26-flowlab-v2-design.md`. It is built on the `v2`
branch in `src/water`, `src/sim/v2` and `src/references`, where the version 1 limits
below on chemistry, jars and replay do not apply. Version 1 code and its rules stay in
force until the owner approves the switch. `main` deploys automatically: never push
version 2 work to it.
```

- [ ] **Step 4: Write `tests/v2-boundaries.test.mjs`**

Read every non-test `.ts` file, recursively, under the three v2 directories. A missing directory counts as empty. Tests:

- `v2 model code stays browser-free`: no source matches `/from ['"](react|three|@react-three)/`, `/Math\.random|Date\.now|performance\.now/` or `/\b(window|document)\./`.
- `v2 never stores an answer`: no source matches `/(optimum|optimal|best|target)Dose/i`.
- `v2 never claims NTU`: no source matches `/\bNTU\b/`.

- [ ] **Step 5: Run and commit**

Run: `npm test`
Expected: PASS, including all v1 tests.

```bash
git add CLAUDE.md tests/v2-boundaries.test.mjs
git commit -m "chore: authorize v2 and add its boundaries"
```

### Task 2: Water chemistry

**Files:**

- Create: `src/water/constants.ts`, `src/water/waterState.ts`, `src/water/equilibrium.ts`, `src/water/fixtures/phreeqc.json`
- Test: `src/water/constants.test.ts`, `src/water/equilibrium.test.ts`

**Interfaces — Produces:**

```ts
export interface WaterState {
  readonly alkalinityMgL: number // as CaCO3, 0 to 500
  readonly ph: number // 4 to 10
  readonly temperatureC: number // 0 to 35
  readonly solidsMgL: number // suspended particles, 0 to 1000
}
export type WaterId = 'calm' | 'storm' | 'lowAlkalinity' | 'cold'
export const WATERS: Readonly<Record<WaterId, WaterState>>
export function validateWater(water: WaterState): void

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
export function solveEquilibrium(
  water: WaterState,
  treatment: Treatment,
): Equilibrium

export interface EquilibriumConstants {
  readonly kw: number
  readonly k1: number
  readonly k2: number
  readonly beta: readonly [number, number, number, number]
  readonly kSolid: number
}
export function equilibriumConstants(temperatureC: number): EquilibriumConstants
export function viscosityPaS(temperatureC: number): number
```

- [ ] **Step 1: Write the waters**

| id              | alkalinity | pH  | °C  | solids |
| --------------- | ---------- | --- | --- | ------ |
| `calm`          | 80         | 7.6 | 18  | 12     |
| `storm`         | 60         | 7.4 | 15  | 150    |
| `lowAlkalinity` | 15         | 7.0 | 16  | 25     |
| `cold`          | 80         | 7.6 | 3   | 12     |

- [ ] **Step 2: Write `fixtures/phreeqc.json`**

Top level: `source` ("USGS PHREEQC, commit ad051df9e511c5d3636386b4cf19fa0f8dd1903d, database phreeqc.dat"), `method` ("Closed to air; Al(OH)3(a) allowed to precipitate; alum as Al2(SO4)3, alkalinity as NaHCO3") and `cases`, one object per row with keys `water, alum, added, ph, dissolvedAl`:

| water         | alum | added | pH   | dissolved Al mg/L |
| ------------- | ---- | ----- | ---- | ----------------- |
| calm          | 0    | 0     | 7.60 | 0.00              |
| calm          | 20   | 0     | 7.04 | 0.24              |
| calm          | 40   | 0     | 6.75 | 0.15              |
| calm          | 80   | 0     | 6.32 | 0.13              |
| calm          | 40   | 40    | 6.97 | 0.22              |
| storm         | 0    | 0     | 7.40 | 0.00              |
| storm         | 20   | 0     | 6.89 | 0.14              |
| storm         | 40   | 0     | 6.58 | 0.10              |
| storm         | 80   | 0     | 6.04 | 0.20              |
| storm         | 40   | 40    | 6.88 | 0.14              |
| lowAlkalinity | 0    | 0     | 7.00 | 0.00              |
| lowAlkalinity | 20   | 0     | 6.00 | 0.21              |
| lowAlkalinity | 40   | 0     | 5.42 | 1.77              |
| lowAlkalinity | 80   | 0     | 5.22 | 5.80              |
| lowAlkalinity | 40   | 40    | 6.55 | 0.11              |
| cold          | 0    | 0     | 7.60 | 0.00              |
| cold          | 20   | 0     | 7.14 | 0.07              |
| cold          | 40   | 0     | 6.87 | 0.05              |
| cold          | 80   | 0     | 6.45 | 0.08              |
| cold          | 40   | 40    | 7.09 | 0.07              |

- [ ] **Step 3: Write the failing tests**

`equilibrium.test.ts`:

```ts
const none = { alumMgL: 0, addedAlkalinityMgL: 0 }

it.each(fixture.cases)('agrees with PHREEQC: $water $alum +$added', (c) => {
  const result = solveEquilibrium(WATERS[c.water as WaterId], {
    alumMgL: c.alum,
    addedAlkalinityMgL: c.added,
  })
  expect(Math.abs(result.ph - c.ph)).toBeLessThanOrEqual(0.12)
  expect(
    Math.abs(result.dissolvedAluminumMgL - c.dissolvedAl),
  ).toBeLessThanOrEqual(Math.max(0.04, 0.1 * c.dissolvedAl))
})

it('uses about half a mg/L of alkalinity per mg/L of alum', () => {
  const after = solveEquilibrium(WATERS.calm, {
    alumMgL: 40,
    addedAlkalinityMgL: 0,
  })
  expect((80 - after.alkalinityMgL) / 40).toBeCloseTo(0.505, 1)
})

it('has least dissolved aluminum inside EPA range at 25 C, and higher when cold', () => {
  // leastSolublePh(t): scan pH 5 to 8 by 0.01 with dissolvedAluminumMgLAt(ph, t)
  expect(leastSolublePh(25)).toBeGreaterThanOrEqual(6.2)
  expect(leastSolublePh(25)).toBeLessThanOrEqual(6.5)
  expect(leastSolublePh(5)).toBeGreaterThan(leastSolublePh(25))
})

it('stays finite when alum uses up all the alkalinity', () => {
  const result = solveEquilibrium(WATERS.lowAlkalinity, {
    ...none,
    alumMgL: 200,
  })
  expect(result.ph).toBeGreaterThan(4)
  expect(result.alkalinityMgL).toBeGreaterThanOrEqual(0)
})

it.each([NaN, -1, Infinity, 201])('rejects an alum dose of %s', (alumMgL) => {
  expect(() => solveEquilibrium(WATERS.calm, { ...none, alumMgL })).toThrow(
    /alumMgL/,
  )
})
```

Export `dissolvedAluminumMgLAt(ph: number, temperatureC: number): number` from `equilibrium.ts` for the solubility test and the later pH chart. It assumes solid is present.

`constants.test.ts`: at 25 °C, `-log10` of `kw`, `k1`, `k2` is 14.000, 6.352, 10.329 (3 decimals), and `viscosityPaS(20)` is between 0.00099 and 0.00102.

- [ ] **Step 4: Run to see them fail**

Run: `npx vitest run src/water`
Expected: FAIL, modules not found.

- [ ] **Step 5: Implement `constants.ts`**

Values at 25 °C from USGS `phreeqc.dat`. Correct each for temperature with van 't Hoff: `log10 K(T) = logK - dH / (R ln 10) * (1/T - 1/298.15)`, `R = 8.314462618`, 1 kcal = 4184 J.

| Constant                     | log K   | dH         |
| ---------------------------- | ------- | ---------- |
| Water, `kw`                  | -14     | 56.4 kJ    |
| CO2 to HCO3, `k1`            | -6.352  | 2.177 kcal |
| HCO3 to CO3, `k2`            | -10.329 | 3.561 kcal |
| AlOH, `beta[0]`              | -5      | 11.49 kcal |
| Al(OH)2, `beta[1]`           | -10.1   | 26.9 kcal  |
| Al(OH)3 dissolved, `beta[2]` | -16.9   | 39.89 kcal |
| Al(OH)4, `beta[3]`           | -22.7   | 42.3 kcal  |
| Al(OH)3(a) solid, `kSolid`   | 10.8    | -26.5 kcal |

Viscosity: `2.414e-5 * 10 ** (247.8 / (T - 140))`, T in kelvin.

- [ ] **Step 6: Implement `equilibrium.ts`**

Alum is Al2(SO4)3·14H2O, 594 g/mol, 2 Al each (EPA 815-R-99-012, page D-1). Alkalinity: 50,000 mg CaCO3 per equivalent. Aluminum: 26.98 g/mol. For hydrogen ion `h`:

```text
bicarbonate share a1 = k1 h / (h² + k1 h + k1 k2)
carbonate share   a2 = k1 k2 / (h² + k1 h + k1 k2)
inorganic carbon  CT = (alk/50000 - kw/h + h) / (a1 + 2 a2), from the raw water, never below 0
species s = [1, b1/h, b2/h², b3/h³, b4/h⁴]
free Al = min(kSolid h³, AlT / sum(s));  dissolved = free * sum(s);  solid = AlT - dissolved
charge on dissolved Al: z = free * (3 + 2 s1 + s2 - s4)
```

Added baking soda raises both CT and alkalinity by `added / 50000`. Solve for pH by 60 bisections between 2 and 12, where this rises steadily with pH:

```text
CT (a1 + 2 a2) + kw/h - h - z  =  (alk + added)/50000 - 3 AlT
```

Reported alkalinity is `max(0, CT (a1 + 2 a2) + kw/h - h) * 50000`. Activity corrections are left out: comment this as **Simplified**.

- [ ] **Step 7: Run and commit**

Run: `npx vitest run src/water`
Expected: PASS.

```bash
git add src/water
git commit -m "feat(water): solve pH, alkalinity and aluminum from equilibrium"
```

### Task 3: Two ways to stick

**Files:**

- Create: `src/sim/v2/config.ts`, `src/sim/v2/attachment.ts`
- Test: `src/sim/v2/attachment.test.ts`

**Interfaces**

- Consumes: `WaterState`, `Equilibrium` from Task 2.
- Produces:

```ts
export const COAGULATION_CONFIG // every value in the table, `as const`
export interface Attachment {
  readonly charge: number // -1 untreated, 0 neutral, capped at 1.5
  readonly neutralisation: number // 0 to 1
  readonly sweep: number // 0 to 1
  readonly efficiency: number // 0 to 1, combined
}
export function solveAttachment(water: WaterState, eq: Equilibrium): Attachment
```

- [ ] **Step 1: Write `config.ts`**

| Name                           | Value   | Basis                                                     |
| ------------------------------ | ------- | --------------------------------------------------------- |
| `chargeDemandBaseUeqL`         | 12      | Our assumption                                            |
| `chargeDemandPerSolidsUeqMg`   | 0.5     | Our assumption                                            |
| `chargeZeroPh`                 | 8.0     | Simplified: precipitate loses its charge near 8           |
| `chargePhSpan`                 | 2.0     | Our assumption                                            |
| `maxChargePerAluminum`         | 1.5     | Our assumption                                            |
| `neutralisationWidth`          | 0.45    | Our assumption                                            |
| `sweepHalfAluminumMgL`         | 2.0     | Our assumption                                            |
| `sweepHalfPerSolids`           | 0.015   | Our assumption: more particles to catch                   |
| `collisionSuccess`             | 0.4     | Our assumption                                            |
| `breakageRatePerS`             | 0.01    | Our assumption, for a 100 µm floc at G = 40               |
| `breakageMixingPower`          | 1.8     | Our assumption                                            |
| `breakageSizePower`            | 2.0     | Our assumption                                            |
| `coldWeakeningPerC`            | 0.015   | Our assumption, below 20 °C                               |
| `primaryDiameterM`             | 2e-6    | Simplified                                                |
| `fractalDimension`             | 2.3     | Simplified; v1's 2.0 made flocs grow unrealistically fast |
| `particleDensityExcessKgM3`    | 1650    | Clay (2650) less water                                    |
| `precipitateVolumeMlPerG`      | 25      | Our assumption: swollen, mostly water                     |
| `precipitateDensityExcessKgM3` | 100     | Our assumption                                            |
| `precipitateCloudiness`        | 0.25    | Our assumption, relative to clay                          |
| `sizeClasses`                  | 32      | Numerical                                                 |
| `stepSeconds`                  | 0.125   | Numerical; see Task 5                                     |
| `rapidMixSeconds`, `rapidMixG` | 60, 300 | Simplified                                                |
| `flocculationSeconds`          | 1200    | Simplified                                                |
| `settlingSeconds`              | 1800    | Simplified                                                |
| `settlingDepthM`               | 0.15    | Simplified; same for jars and tank                        |

- [ ] **Step 2: Write the failing tests**

Helper `attach(id, alum, added = 0)` solves the equilibrium, then the attachment.

- `untreated particles do not stick`: `calm` 0 has `charge` -1 and `efficiency < 0.02`.
- `calm water crosses neutral, then overshoots`: `|charge|` at 15 is below 0.4; `charge` at 20 is above 0.6; `efficiency` at 20 is less than half that at 15.
- `sweep takes over at higher doses`: at `calm` 40, `sweep > 0.6` and `neutralisation < 0.05`.
- `storm water is still undertreated where calm water is not`: `storm` 15 has `charge < -0.5`.
- `clear water with no alum is finite`: solids 0, alum 0 gives finite values.

- [ ] **Step 3: Run to see them fail**

Run: `npx vitest run src/sim/v2/attachment.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 4: Implement `solveAttachment`**

```text
demand  = base + perSolids * solids                               (µeq/L)
supply  = totalAl (µmol/L) * clamp((8.0 - pH) / 2.0, 0, 1.5)
charge  = clamp(supply / demand - 1, -1, 1.5)
neutral = exp(-(charge / 0.45)²)
half    = 2.0 + 0.015 * solids
sweep   = solidAl² / (solidAl² + half²)
efficiency = 1 - (1 - neutral)(1 - sweep)
```

Comment the combination as **Simplified**: the two mechanisms are treated as independent chances.

- [ ] **Step 5: Run and commit**

Run: `npx vitest run src/sim/v2/attachment.test.ts`
Expected: PASS.

```bash
git add src/sim/v2
git commit -m "feat(sim): add charge neutralisation and sweep capture"
```

### Task 4: One vessel, stepped through time

**Files:**

- Create: `src/sim/v2/vessel.ts`
- Test: `src/sim/v2/vessel.test.ts`

**Interfaces**

- Consumes: Tasks 2 and 3.
- Produces:

```ts
export type VesselPhase = 'rapidMix' | 'flocculation' | 'settling' | 'done'
export interface VesselInput {
  readonly water: WaterState
  readonly treatment: Treatment
  readonly mixingG: number // slow-mix intensity at 20 C, 10 to 150 per second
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
}
export function createVessel(input: VesselInput, stepSeconds?: number): Vessel
export function stepVessel(vessel: Vessel, steps: number): void
export function suspendedMass(vessel: Vessel): number // sum of count * 2^class
export function meanFlocMicrons(vessel: Vessel): number // mass-weighted
export function cloudiness(vessel: Vessel): number // relative scale; the one clarity record
```

- [ ] **Step 1: Write the failing tests**

- `conserves mass through growth, breakage and settling`: `storm`, alum 30, G 40, checked at the end of each phase: `(suspendedMass + settledMass) / initialMass` is within 1e-9 of 1.
- `never makes a negative count`: every class is `>= 0` at the end of each phase for `storm` 30 at G 150.
- `is identical however steps are grouped`: 9,600 steps done as one call, and as repeating calls of 1, 7 and 64 until 9,600, give equal `suspended` arrays (`toEqual`).
- `grows flocs`: `calm` 30 at G 40 has `meanFlocMicrons` between 250 and 550 after flocculation, and below 10 at the start.
- `finishes and stays finished`: after 24,480 steps `phase` is `'done'`; 1,000 more change nothing.
- `clear water with no alum stays at zero`: solids 0, alum 0 gives `cloudiness` 0 throughout.
- `rejects bad mixing`: NaN, 9 and 151 throw `/mixingG/`.

- [ ] **Step 2: Run to see them fail**

Run: `npx vitest run src/sim/v2/vessel.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `createVessel`**

```text
hydroxide mg/L = solidAl * 78 / 26.98
clay volume    = solids / 2.65e6              (m³ per m³)
solid volume   = hydroxide * 25 / 1e6
class 0 count  = (clay volume + solid volume) / (pi/6 * d0³); other classes 0
density excess = volume-weighted mean of 1650 and 100
diameter[i]    = d0 * 2^(i / 2.3)
G actual       = G * sqrt(viscosity(20) / viscosity(T)), for both mixing phases
strength       = 1 - 0.015 * max(0, 20 - T)
initialMass    = class 0 count
```

- [ ] **Step 4: Implement `stepVessel`**

Precompute per-class rates when a phase starts, not on every step. In mixing phases, update the counts in place. Taking bounded amounts keeps counts positive at any step size:

```text
for i from n-2 down to 0, for j from i down to 0:
  b = G/6 * (d[i] + d[j])³ * efficiency * collisionSuccess * dt
  if i == j:  x = 0.5 b N[i]² / (1 + b N[i]);  N[i] -= 2x;  N[i+1] += x
  else:       f = 2^(j-i);  x = min(N[j] (1 - exp(-b N[i])), N[i] / f)
              N[j] -= x;  N[i] -= x f;  N[i+1] += x f
for i from 1 to n-1:
  s = 0.01 * (G/40)^1.8 * (d[i]/100 µm)² / strength
  x = N[i] (1 - exp(-s dt));  N[i] -= x;  N[i-1] += 2x
```

The `f` split conserves mass exactly: `x 2^j + x f 2^i = x f 2^(i+1)`.

While settling, there is no growth or breakage. Move `N[i] * (1 - exp(-v dt / depth))` from suspended to settled, where `v = 9.81 * density excess * d0^0.7 * d[i]^1.3 / (18 * viscosity)`.

`cloudiness = suspendedMass / initialMass * (solids + 0.25 * hydroxide)`, or 0 when `initialMass` is 0.

- [ ] **Step 5: Run and commit**

Run: `npx vitest run src/sim/v2/vessel.test.ts`
Expected: PASS.

```bash
git add src/sim/v2
git commit -m "feat(sim): grow, break and settle flocs in one vessel"
```

### Task 5: Proof that the chemistry teaches

**Files:**

- Create: `src/sim/v2/runTrial.ts`
- Test: `src/sim/v2/lessons.test.ts`

**Interfaces — Produces:**

```ts
export interface TrialResult {
  readonly equilibrium: Equilibrium
  readonly attachment: Attachment
  readonly cloudiness: number
  readonly flocMicrons: number // at the end of flocculation
  readonly treatedWater: WaterState // what the next lab would receive
}
export function runTrial(input: VesselInput, stepSeconds?: number): TrialResult
```

- [ ] **Step 1: Write the failing tests**

`cloud(id, alum, added = 0, G = 40)` runs a trial. `CLEAR = 2.5` is one finished-water limit for every water, defined only in this test.

```ts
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
    doses.filter((dose) => cloud('lowAlkalinity', dose, added) <= CLEAR).length
  expect(working(0)).toBeLessThanOrEqual(2)
  expect(working(40)).toBeGreaterThanOrEqual(5)
})
// Changed after the cap fix: the best speed is not inside the range at every dose.
it('mixing: too slow leaves particles behind at modest doses', () => {
  // calm 15, cold 30, storm 25: G 10 is more than 2x cloudier than G 40
})
it('mixing: too fast breaks floc', () => {
  // calm 15, calm 40, cold 30, storm 25, storm 40: G 150 is more than 2x cloudier than G 40
})
it('mixing: at a heavy dose gentle mixing clears best', () => {
  // calm 40, storm 40: G 10 is clearer than G 40
})
it('cold: the same water clears less well than when warm', () => {
  // warm = WATERS.cold at 20 C
  expect(coldCloud(30)).toBeGreaterThan(1.5 * warmCloud(30))
})
it('repeats exactly', () => {
  expect(runTrial(input)).toEqual(runTrial(input))
})
it('does not depend on step size', () => {
  // calm 30 at G 40, calm 30 at G 150, storm 30, 40 and 80 at G 40,
  // storm 30 at G 10, cold 30 at G 40
  // |cloudiness(0.125) - cloudiness(0.0625)| < 0.15 for each
})
```

- [ ] **Step 2: Run to see them fail**

Run: `npx vitest run src/sim/v2/lessons.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `runTrial`**

Create a vessel and step it to `'done'`. `treatedWater` takes pH and alkalinity from the equilibrium, temperature from the input, and `solidsMgL` from `cloudiness`.

- [ ] **Step 4: Run**

Run: `npx vitest run src/sim/v2`
Expected: PASS in under a minute. Values at a 0.125 s step, after the cap fix: calm 15, 20, 30 gave 1.8, 10.8, 1.6; storm 15 and 30 gave 144 and 0.3; calm 30 at G 10 and 150 gave 3.2 and 5.3; cold and warm at 30 gave 2.9 and 1.5. If a lesson fails, compare with these to find the coding error. Do not adjust `config.ts` or a threshold to get a pass: report it.

- [ ] **Step 5: Run everything and commit**

```bash
npm test && npm run typecheck && npm run lint
git add src/sim/v2
git commit -m "test(sim): prove each water teaches its lesson"
```

### Task 6: Claims and sources

**Files:**

- Create: `src/references/claims.ts`
- Modify: `docs/narration/coagulation-lab-script.md`
- Test: `src/references/claims.test.ts`

**Interfaces — Produces:**

```ts
export type ClaimLabel = 'Sourced' | 'Simplified' | 'Our assumption'
export type ReadoutId =
  | 'ph'
  | 'alkalinity'
  | 'dissolvedAluminum'
  | 'solidAluminum'
  | 'charge'
  | 'cloudiness'
  | 'temperature'
  | 'mixing'
export interface Source {
  readonly title: string
  readonly url: string
  readonly publisher: string
}
export interface Claim {
  readonly id: string
  readonly text: string // our own words
  readonly label: ClaimLabel
  readonly sourceId: SourceId | null // null only for 'Our assumption'
  readonly location: string | null // page or section
  readonly checkedOn: string | null // YYYY-MM-DD
}
export const SOURCES: Readonly<Record<SourceId, Source>>
export const CLAIMS: readonly Claim[]
export const READOUT_CLAIMS: Readonly<Record<ReadoutId, readonly string[]>>
```

- [ ] **Step 1: Write the failing tests**

- Every `READOUT_CLAIMS` entry has at least one id, and each id exists in `CLAIMS`.
- Claim ids are unique. Every URL starts with `https://`.
- `Sourced` and `Simplified` claims have a source, location and check date. `Our assumption` claims have a null source.
- No claim has an AWWA source as its only support: `awwa` sources may appear in `SOURCES` but in no claim's `sourceId`.
- No claim text matches `/\b(should|recommended|optimum) dose\b/i`.

- [ ] **Step 2: Run to see them fail**

Run: `npx vitest run src/references`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the claims, opening each source page before recording it**

Already checked on 2026-12-26 against EPA 815-R-99-012, _Enhanced Coagulation and Enhanced Precipitative Softening Guidance Manual_, May 1999:

- Aluminum is least soluble at about pH 6.2 to 6.5, and more soluble above pH 8: page 6-7. **Sourced.**
- Alum's formula weight is 594, with two aluminum atoms: page D-1. The 0.5 mg/L alkalinity per mg/L alum follows by arithmetic (6 equivalents × 50 / 594 = 0.505). **Simplified**, location "Calculated from page D-1".

Also needed: pH and alkalinity meaning (USGS Water Science School), equilibrium constants (USGS PHREEQC database), charge neutralisation and sweep floc (Duan and Gregory 2003, already cited in the post-v1 research document), mixing and floc breakage, cold water. If a page cannot be opened, or does not say what we need, label that claim "Our assumption" and list it in the task report. Never mark a claim Sourced from memory or a search summary.

Use EPA's guidance page as the public link: `https://www.epa.gov/dwreginfo/guidance-manuals-surface-water-treatment-rules`.

- [ ] **Step 4: Check the narration against the claims**

Read each `why-*`, `bench-*`, `water-*`, `book-*` and `tv-*` script. List any line the model or sources contradict in the task report, with a suggested rewording. Change `why-solubility` from Hold to **Record now** if its wording matches page 6-7, and update the clip counts. Do not change already recorded lines without the owner's agreement.

- [ ] **Step 5: Run everything and commit**

```bash
npx prettier --write docs/narration src/water src/sim/v2 src/references tests/v2-boundaries.test.mjs
npm test && npm run typecheck && npm run lint && npm run format:check && npm run build
git add src/references docs/narration
git commit -m "feat(references): add sourced claims for every readout"
```

### Task 7: Something the owner can try

**Files:**

- Create: `chemistry.html`, `src/chemistryPreview.ts`

A plain, temporary page, not the lab. It is replaced by the Chemistry bench in build step 3.

- [ ] **Step 1: Build the page**

Controls: water, alum (0 to 100), added alkalinity (0 to 100), mixing (10 to 150). Show every readout from `runTrial`, each with its claim text and label. Draw one SVG line of cloudiness against alum dose (0 to 100 by 5) for the chosen water and mixing. Compute the line one dose per animation frame, so the controls stay responsive. Show the text "Invented waters. For learning, not for running a plant."

`chemistry.html` is not a build entry, so it never reaches the public site.

- [ ] **Step 2: Check it in a real browser**

Run: `npm run dev`, then open `http://localhost:5173/chemistry.html`.
Expected: no console errors. Calm water at 15, 20 and 30 mg/L reads about 1.8, 10.8 and 1.6. The v1 app at `/` still works.

- [ ] **Step 3: Confirm it is not published, then commit**

Run: `npm run build && test ! -e dist/chemistry.html && echo absent`
Expected: `absent`

```bash
npx prettier --write chemistry.html src/chemistryPreview.ts
npm run typecheck && npm run lint
git add chemistry.html src/chemistryPreview.ts
git commit -m "feat: add temporary chemistry preview page"
```

## Done when

- Every test, typecheck, lint, format check and build passes on `v2`, including v1's.
- The owner has tried the preview page.
- The final report lists every "Our assumption" claim and any narration line to re-record.
