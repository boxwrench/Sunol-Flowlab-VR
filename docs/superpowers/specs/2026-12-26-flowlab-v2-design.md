# FlowLab v2: Water Treatment Learning Labs

**Status:** Approved by the owner on 2026-12-26. Nothing here is built yet.

**Marking:** "Owner" means the owner said it or accepted it when shown. "Call"
marks a choice made while writing this document that the owner has not yet seen.

## Why

v1 was a good start, but its best dose is always 5 and its water never changes,
so there is nothing left to learn after one discovery. v2 should be an engaging
simulator that teaches water chemistry, and the framework for further water
chemistry simulations. (Owner)

It is about learning, not about being one cohesive game. Game elements exist to
keep the learner invested. Every lab must be usable individually. (Owner) A
learner must also be able to observe the chemistry on its own, backed by official
references from EPA, AWWA and similar bodies. (Owner)

## Goals

1. Much better graphics, in the bright "Working lab" look. (Owner)
2. The best treatment emerges from chemistry and changes with the water. (Owner)
3. Chemistry can be explored alone, with no score and no treatment run. (Owner)
4. Every teaching claim can be traced to a named source. (Owner)
5. Each lab opens and teaches on its own, with nothing to unlock first. (Owner)
6. Documentation comes alive in VR, and official video has a place. (Owner)
7. The owner's other simulations, such as filtration and UV, can join under one
   shared interface. (Owner)

**Non-goals for this build:** the filtration and UV labs themselves, multiplayer, mobile
layouts, an installable app, organics removal (TOC/UV254), streaming current,
and plant-specific prediction.

**Anti-goals.** v2 has failed, even if it runs, when:

- a learner must finish one lab, or play the game, to reach another;
- a player can score well without understanding why;
- a hidden "correct dose" is written into a water;
- a screen states chemistry as fact with no source or "simplified" label;
- it looks good on a desktop but stutters on a Quest;
- it reads as operating advice for a real plant.

## Approaches

| Approach                      | Trade-off                                           |
| ----------------------------- | --------------------------------------------------- |
| **A. Rebuild core, stay web** | Opens from a link; Quest's browser limits visuals   |
| B. Move to Unity              | Best graphics; near-total rewrite; requires install |
| C. Upgrade v1 in place        | Fastest; fixed curve and coagulation-only code stay |

**Picked: A.** (Owner) Sharing by link suits teaching, and lighting, water,
glass and floc can all improve greatly on the web.

## The experience

### The set of labs

A **glass model of the plant** on the bench is the menu. Touch a station to open
that lab.

```text
source -> COAGULATE -> settle -> FILTER -> UV -> chlorine -> tap
```

- **Every lab stands alone.** It starts with its own prepared water, so nothing
  depends on having done another lab.
- **Labs can also be linked.** Once two exist, an optional **Journey** carries
  one water through them, so poor coagulation shortens the filter run and cloudy
  water weakens UV. It is never required.
- This build ships the coagulation lab. Stations without a lab are visibly
  marked as not available yet.

Each lab offers three ways in, in any order. It is playable seated on Quest or
on desktop. For coagulation they are:

### Chemistry bench: observe only

One beaker, no particles to treat, no score, no timer.

- Choose a water, then add alum or alkalinity in small steps, or undo.
- Watch pH, alkalinity, dissolved aluminum, solid aluminum hydroxide and
  particle charge respond immediately.
- A physical chart plots any one readout against dose, building as you add.
- A **close-up lens** shows what the eye cannot: charged particles repelling,
  losing charge, then being caught in precipitate. It displays model values as a
  labelled illustration, not a literal picture. (Call)
- Each readout has a **Why?** control that opens its explanation and source.

### Free lab: experiment

Jars, tank and all controls are open, with any water. No score.

### Challenge: the optional game

1. **Water arrives.** A short situation, then test the raw water.
2. **Predict and jar test.** Set six doses and one mixing speed. Predict the
   best jar before running all six. (Prediction is a Call: it makes the learner
   commit to a reason, which a guess-and-check game does not.)
3. **Commit** dose, alkalinity and mixing speed for the big tank.
4. **Watch** floc grow, shear, and settle.
5. **Read.** Room lights dim, a beam crosses the tank, and the gauge settles.
6. **Debrief.** What happened, which mechanism dominated, what another dose
   would have done, and the source. Shown before the score.

Score combines clarity, chemical used, jar tests used and prediction accuracy.
There is no time pressure. (Call) A water should take about five minutes.

### Living documents

The reference shelf becomes something to use, not only read. (Owner asked for
this; the specific forms are Calls.)

- Open a book and its diagram rises from the page as a small working 3D model.
  For coagulation: the pH and aluminum chart, particle charge, and a jar tester.
- Diagrams use the same model as the lab, so book and lab cannot disagree.
- Selecting a highlighted term lights up the matching instrument in the room.
- Each page keeps its source and link. Text stays short and readable when seated.

### Lab TV

A wall screen plays short clips, chosen from the TV or from a book page. It never
starts by itself and always has captions.

- YouTube cannot play on a surface inside browser VR. The TV needs a video file
  we host, with the right to use it recorded in the asset provenance document.
- First clips: the owner's narrated demonstration, plus short clips made from
  the simulator. (Call)
- Official videos join the TV when reuse is confirmed. Until then they are
  listed with a link that opens outside VR. Candidate to ask about: the "Jar
  Testing Done Right" video listed by the California Water Boards.
- Narration is supplied by the owner from `docs/narration/coagulation-lab-script.md`,
  one file per clip. (Owner) It can be muted, and always has a text version.
- Video loads only when chosen, so it does not slow the first visit.

### Sound

- Sound effects are original, made by the owner with Codex CLI from
  `docs/audio/sound-effects-brief.md`. (Owner)
- Lab sounds play from app events, placed at the object that makes them. Only the
  Lab TV pieces are timed to video. (Call)
- Effects and narration have separate volume controls, and nothing is conveyed by
  sound alone. There is no failure sound. (Call)

### Four waters

| Water          | Lesson                                                         |
| -------------- | -------------------------------------------------------------- |
| Calm day       | A useful dose range exists; too little and too much both cost  |
| Storm runoff   | More particles change the dose; excess mostly wastes chemical  |
| Low alkalinity | Alum uses up alkalinity and pH falls until alkalinity is added |
| Cold water     | Slower floc growth, slower settling, weaker floc               |

## Chemistry and simulation

The chain replaces v1's fixed bell curve:

```text
water + alum + alkalinity
  -> pH from carbonate equilibrium
  -> dissolved and solid aluminum
  -> charge neutralisation  +  sweep capture
  -> chance that a collision sticks
  -> growth and breakage, both driven by mixing speed
  -> settling -> clarity
```

- **pH:** solved from alkalinity, total inorganic carbon and temperature. Alum
  consumes about 0.5 mg/L alkalinity (as CaCO3) per mg/L. pH is never "dose
  times a number". The beaker is treated as closed to air. (Call)
- **Aluminum:** a small solubility calculation with minimum solubility in the
  range EPA's enhanced coagulation manual gives, about pH 6.2 to 6.5.
- **Two sticking mechanisms**, kept separate and separately visible. Charge
  neutralisation can overshoot and restabilise. Sweep capture depends on solid
  precipitate. The combination is a labelled simplification.
- **Mixing:** faster mixing causes more collisions but lowers the largest floc
  size that survives. Broken floc splits into smaller pieces, conserving mass.
- **Temperature:** changes equilibrium, viscosity, collisions and settling.
- **Jars and tank use the same model.** Jars are no longer static summaries.

**Units (Call, changes the earlier "all values fictional" line):** pH, mg/L and
°C are real units, so learners can compare what they see with EPA material. The
waters are invented. Cloudiness stays a relative scale and is never called NTU,
because the optics are not calibrated.

**Kept from v1:** seeded repeatable results, fixed time step, mass-conserving
merges, one authoritative clarity record, and no React updates or per-frame
allocation in the hot loop.

### Proof the chemistry works

Headless tests run every water across dose, alkalinity and mixing. They must show:

- pH agrees with worked examples from cited sources;
- the useful dose range differs between waters with no per-water optimum stored;
- low-alkalinity water improves when alkalinity is added;
- mixing too slowly leaves particles behind at modest doses, mixing too fast
  breaks floc, and at a heavy dose gentle mixing clears best (changed
  2026-12-26, after the model was corrected);
- cold water needs different handling from the same water when warm;
- mass is conserved and repeated runs are identical.

If a lesson does not emerge, change the model or the lesson, not the result.

## References

Each teaching claim is a record: plain-language text in our own words, source
title, section or page, link, date checked, and one label: **Sourced**,
**Simplified** or **Our assumption**. A test fails if a visible explanation or
readout has no record.

| Source                                                       | Use                                       |
| ------------------------------------------------------------ | ----------------------------------------- |
| EPA Enhanced Coagulation Guidance Manual (EPA 815-R-99-012)  | Alum, pH, alkalinity, jar tests           |
| EPA Drinking Water Treatability Database                     | Process overview and influences           |
| EPA Composite Correction Program handbook (EPA/625/6-91/027) | Mixing, process control                   |
| California Water Boards, Jar Testing Made Easy               | Jar test procedure                        |
| USGS Water Science School                                    | pH, alkalinity and turbidity basics       |
| AWWA M37 and ANSI/AWWA B403                                  | Citation and link to AWWA's own page only |
| Papers listed in the post-v1 research contract               | Model equations                           |

AWWA manuals and standards are copyrighted and sold, and reuse needs permission.
v2 names and links them but does not copy or closely paraphrase their contents.
No claim may rest only on an AWWA document we have not read. No logos and no
implied endorsement. Exact pages are verified while the chemistry is built.

## Visual direction

Working lab, as in the approved mockup: Sunol outside a wide window, pale walls,
dark resin bench, blue-grey cabinets, stainless equipment.

- **Water:** visible depth and cloudiness following the clarity record.
- **Floc:** irregular clusters that grow, break, fall and form a bed.
- **Glass and metal:** real reflections from a small lighting environment.
- **Lighting:** pre-baked where possible, with contact shadows.
- **Reading moment:** dimmed room and light beam.
- **Instruments:** physical, readable from the seat, no floating app panels.
- Existing process audio stays. Hetchy remains an optional view. (Call)

**Performance gate:** 72 FPS on a physical Quest 3 with six jars, the tank and
controllers active. Test the water, floc and glass on the headset before
building the rest of the room. If it misses, cut in this order: water sampling
steps, floc triangles, jar floc drawn, reflections. Never cut simulation accuracy
to pay for visuals.

## Structure

| Area             | Owns                                                              |
| ---------------- | ----------------------------------------------------------------- |
| `src/water`      | Water state, pH, alkalinity, temperature; shared by all labs      |
| `src/sim`        | Coagulation: aluminum, sticking, growth, breakage, settling       |
| `src/references` | Claims and sources                                                |
| `src/app`        | Labs, modes, challenge, saved results, TV                         |
| `src/render`     | Room, instruments, water; reads state and never derives chemistry |
| `src/xr`         | Hands and controllers; sends commands only                        |

`src/water` and `src/sim` run without a browser. A lab supplies its prepared
waters, actions, readouts, step function, claims and book pages. It takes a water
in and gives a water out, which is all linking needs. Keep this contract small
until filtration, the proposed second lab, tests it.

### Later labs

Each gets its own design. Proposed order: (Call)

1. **Filtration.** Start from the headloss, breakthrough and backwash work in
   `Water-Treatment-Plant-Simulator`.
2. **UV.** The owner has a simulator, but it was not found locally or on their
   GitHub; only an arcade version in `Diss-N-Fex`. Built fresh if it stays lost.
3. **Chlorine contact time**, then **settling**, using the existing
   disinfection simulators and `sed_model22`.

Earlier work supplies lessons and formulas after checking against sources. Its
visuals are rebuilt to match, and only fictional or public values come across.

## Build order

1. **Chemistry:** source checks, `src/water`, the model, and the proof tests.
2. **Quest visual test:** tank, floc and one jar on the headset.
3. **Lab and Chemistry bench:** the first thing people can use.
4. **Jars, tank and Free lab.**
5. **Living documents, plant model and TV.**
6. **Challenge:** four waters, scoring, debrief.
7. **Tuning:** Quest performance, readability and trials with real people.

Each step ends in something the owner can try.

## Migration

- Work happens on a branch. `main` deploys automatically, so v1 stays live until
  the owner approves the switch.
- `CLAUDE.md`, contracts and plan index are rewritten for v2. v1 documents move
  to the archive and stop being binding.
- v1 saved results are left untouched but not imported. (Call)
- v1's ghost replay is removed; six live jars do the comparing. (Call)
- Library upgrades happen as their own first change, tested on Quest before
  other work depends on them. (Call)
- The public-data boundary, MIT License and "not operating guidance" remain.

## Left to the builder

Exact equations and constants within the rules above, layout and control
dimensions, art assets, score weights, and test structure.
