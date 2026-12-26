// What the lab tells a learner, in our own words, and what supports it.
// "Simplified" means the source supports the idea and the model reduces it.
// "Our assumption" means no source we have read supports it as stated.
export type ClaimLabel = 'Sourced' | 'Simplified' | 'Our assumption'

export type ReadoutId =
  | 'ph'
  | 'alkalinity'
  | 'dissolvedAluminum'
  | 'solidAluminum'
  | 'charge'
  | 'cloudiness'
  | 'flocSize'
  | 'temperature'
  | 'mixing'

export type SourceId =
  | 'epaEnhancedCoagulation'
  | 'epaTurbidityProvisions'
  | 'usgsPh'
  | 'usgsAlkalinity'
  | 'usgsTurbidity'
  | 'usgsPhreeqc'
  | 'usgsColloids'
  | 'oregonCoagulation'
  | 'filipPivokonsky2026'
  | 'fitzpatrick2004'
  | 'jarvis2005'
  | 'joudah2014'
  | 'awwaM37'
  | 'awwaB403'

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

export const SOURCES: Readonly<Record<SourceId, Source>> = {
  epaEnhancedCoagulation: {
    title:
      'Enhanced Coagulation and Enhanced Precipitative Softening Guidance Manual (EPA 815-R-99-012, May 1999)',
    url: 'https://www.epa.gov/dwreginfo/guidance-manuals-surface-water-treatment-rules',
    publisher: 'U.S. Environmental Protection Agency',
  },
  epaTurbidityProvisions: {
    title:
      'Guidance Manual for Compliance with the Surface Water Treatment Rules: Turbidity Provisions (EPA 815-R-20-004, June 2020)',
    url: 'https://www.epa.gov/sites/default/files/2020-06/documents/swtr_turbidity_gm_final_508.pdf',
    publisher: 'U.S. Environmental Protection Agency',
  },
  usgsPh: {
    title: 'pH and Water',
    url: 'https://www.usgs.gov/water-science-school/science/ph-and-water',
    publisher: 'U.S. Geological Survey, Water Science School',
  },
  usgsAlkalinity: {
    title: 'Alkalinity and Water',
    url: 'https://www.usgs.gov/water-science-school/science/alkalinity-and-water',
    publisher: 'U.S. Geological Survey, Water Science School',
  },
  usgsTurbidity: {
    title: 'Turbidity and Water',
    url: 'https://www.usgs.gov/water-science-school/science/turbidity-and-water',
    publisher: 'U.S. Geological Survey, Water Science School',
  },
  usgsPhreeqc: {
    title: 'PHREEQC Version 3, phreeqc.dat database',
    url: 'https://github.com/usgs-coupled/phreeqc3',
    publisher: 'U.S. Geological Survey',
  },
  usgsColloids: {
    title:
      'Coprecipitation Effects in Solutions Containing Ferrous, Ferric, and Cupric Ions (Water-Supply Paper 1459-E, 1960)',
    url: 'https://pubs.usgs.gov/wsp/1459e/report.pdf',
    publisher: 'U.S. Geological Survey',
  },
  oregonCoagulation: {
    title: 'Coagulation and Rapid Mixing',
    url: 'https://www.oregon.gov/oha/ph/HealthyEnvironments/DrinkingWater/Operations/Treatment/Documents/Coagulation.pdf',
    publisher: 'Oregon Health Authority',
  },
  filipPivokonsky2026: {
    title:
      'The Impact of Low Temperature on the Efficiency of Coagulation/Flocculation Process in Drinking Water Treatment',
    url: 'https://doi.org/10.3390/environments13010040',
    publisher: 'Environments 13, 40 (MDPI)',
  },
  fitzpatrick2004: {
    title: 'Temperature effects on flocculation, using different coagulants',
    url: 'https://pubmed.ncbi.nlm.nih.gov/15686018/',
    publisher: 'Water Science and Technology 50(12), abstract on PubMed',
  },
  jarvis2005: {
    title: 'A review of floc strength and breakage',
    url: 'https://pubmed.ncbi.nlm.nih.gov/16000210/',
    publisher: 'Water Research 39(14), abstract on PubMed',
  },
  joudah2014: {
    title:
      'Effect of Temperature on Floc Formation Process Efficiency and Subsequent Removal in Sedimentation Process',
    url: 'https://jeasd.uomustansiriyah.edu.iq/index.php/jeasd/article/download/848/698/757',
    publisher: 'Journal of Engineering and Development 18(4), 2014',
  },
  // Named only, never used as support: we have not read either document. The
  // links go to AWWA's own public lists.
  awwaM37: {
    title:
      'M37 Coagulation, Clarification, and Filtration in Water Treatment, Fourth Edition',
    url: 'https://www.awwa.org/manuals/',
    publisher: 'American Water Works Association',
  },
  awwaB403: {
    title: 'ANSI/AWWA B403 Aluminum Sulfate: Liquid, Ground, or Lump',
    url: 'https://www.awwa.org/standards/standards-list/',
    publisher: 'American Water Works Association',
  },
}

// The date each source behind a claim was checked. The cited pages were read as
// text, except: fitzpatrick2004 and jarvis2005 as abstracts only, and usgsPh,
// usgsAlkalinity and usgsTurbidity as passages quoted by a page-fetching tool.
const CHECKED_ON = '2026-12-26'

function supported(
  label: 'Sourced' | 'Simplified',
  id: string,
  sourceId: SourceId,
  location: string,
  text: string,
): Claim {
  return { id, text, label, sourceId, location, checkedOn: CHECKED_ON }
}

function assumed(id: string, text: string): Claim {
  return {
    id,
    text,
    label: 'Our assumption',
    sourceId: null,
    location: null,
    checkedOn: null,
  }
}

export const CLAIMS: readonly Claim[] = [
  // pH and alkalinity
  supported(
    'Sourced',
    'ph-meaning',
    'usgsPh',
    'pH: Definition and measurement units',
    'pH tells you how acidic or basic water is. Seven is neutral, and each whole step is a tenfold change.',
  ),
  supported(
    'Simplified',
    'ph-from-balance',
    'usgsPhreeqc',
    'database/phreeqc.dat, SOLUTION_SPECIES',
    'The lab works out pH by balancing electric charges, using published constants for water, carbonate and aluminum. It leaves out the effects of other dissolved salts, and it lets no gas in or out.',
  ),
  supported(
    'Sourced',
    'alkalinity-meaning',
    'usgsAlkalinity',
    'Alkalinity and Acid Neutralizing Capacity',
    'Alkalinity is how well water can neutralize acid. Water with more of it holds its pH steadier.',
  ),
  supported(
    'Sourced',
    'alkalinity-unit',
    'epaEnhancedCoagulation',
    'Pages 5-6 to 5-7',
    'Alkalinity is reported in mg/L as calcium carbonate, although other dissolved substances can add to it.',
  ),
  supported(
    'Simplified',
    'alum-uses-alkalinity',
    'epaEnhancedCoagulation',
    'Calculated from page D-1',
    'Each mg/L of alum uses up about half a mg/L of alkalinity when nearly all its aluminum turns solid.',
  ),
  assumed(
    'added-alkalinity',
    'Added alkalinity goes in as baking soda, and we assume all of it dissolves and mixes at once.',
  ),
  assumed(
    'invented-waters',
    'All four source waters are invented for teaching. None describes a real place.',
  ),

  // Aluminum
  supported(
    'Sourced',
    'aluminum-least-soluble',
    'epaEnhancedCoagulation',
    'Page 6-7',
    'The least aluminum stays dissolved at about pH 6.2 to 6.5. Much more can dissolve above pH 8.',
  ),
  supported(
    'Simplified',
    'aluminum-balance',
    'usgsPhreeqc',
    'database/phreeqc.dat, SOLUTION_SPECIES and Al(OH)3(a) under PHASES',
    'Published constants set how much aluminum stays dissolved and how much turns solid. The lab assumes this settles at once and that the solid is always the same loose form of aluminum hydroxide.',
  ),
  supported(
    'Simplified',
    'aluminum-in-cold-water',
    'usgsPhreeqc',
    'database/phreeqc.dat, delta_h values for aluminum',
    'In this model, the pH where least aluminum dissolves moves higher as water gets colder.',
  ),
  supported(
    'Sourced',
    'sweep-capture',
    'oregonCoagulation',
    'Page 1',
    'At higher alum doses, aluminum turns into a solid that traps particles as it settles. This is called sweep floc.',
  ),
  assumed(
    'sweep-settings',
    'We chose how much solid aluminum it takes to sweep up particles, and how much more it takes in cloudier water.',
  ),
  assumed(
    'solid-aluminum-properties',
    'We chose how bulky, how heavy and how cloudy the solid aluminum is.',
  ),

  // Charge
  supported(
    'Sourced',
    'particles-negative',
    'usgsColloids',
    'Page 98',
    'Clay and most other solids suspended in natural water carry a negative charge. Particles with the same charge push each other apart, which helps keep them from settling.',
  ),
  supported(
    'Sourced',
    'charge-neutralisation',
    'oregonCoagulation',
    'Page 1',
    'At low alum doses, cancelling the charge on particles is thought to be the main way alum works.',
  ),
  supported(
    'Sourced',
    'charge-overshoot',
    'epaEnhancedCoagulation',
    'Page 6-20',
    'More coagulant and a lower pH can make particles stable again, which leaves the settled water cloudier.',
  ),
  assumed(
    'charge-settings',
    'The charge reading is a relative scale: minus one is untreated and zero is neutral. We chose how much alum a water needs to reach zero, how pH changes that, and how close to zero particles must be to stick. Reaching zero here takes more alum than the under 5 mg/L that an Oregon state guide links to charge cancelling.',
  ),
  assumed(
    'two-mechanisms',
    'The lab treats charge cancelling and sweep floc as two separate chances for particles to stick.',
  ),

  // Cloudiness
  assumed(
    'cloudiness-relative',
    'Cloudiness is a relative scale made for this lab. It is not a reading from a calibrated instrument.',
  ),
  supported(
    'Sourced',
    'turbidity-meaning',
    'usgsTurbidity',
    'Turbidity and Water',
    'Real turbidity is measured by shining light through water. The more light the water scatters, the higher the turbidity.',
  ),
  supported(
    'Simplified',
    'cloudiness-ignores-size',
    'epaTurbidityProvisions',
    'Page B-1',
    'How particles scatter light depends partly on their size. Our scale leaves that out and counts only how much is still suspended, with aluminum hydroxide counting a quarter as much as the same weight of clay.',
  ),
  assumed(
    'settling-in-one-depth',
    'While floc settles, the lab treats the water as evenly mixed, with one cloudiness for the whole vessel. Jars and the big tank use the same depth.',
  ),
  assumed(
    'more-alum-can-overshoot',
    'In some waters a little more alum can make the result worse, and more still can clear it again. That pattern comes from the settings of this model. It is not a rule for real water.',
  ),
  assumed(
    'not-operating-guidance',
    'This is a teaching model. Its results are not operating guidance for a real plant.',
  ),

  // Temperature
  supported(
    'Sourced',
    'cold-water-thicker',
    'epaTurbidityProvisions',
    'Page 91',
    'Water resists flowing more as it gets colder.',
  ),
  supported(
    'Simplified',
    'cold-water-settling',
    'filipPivokonsky2026',
    'Section 1, page 2',
    'Colder water resists movement more, so floc sinks more slowly. The lab uses a simple sinking rule for round, loosely packed floc.',
  ),
  supported(
    'Simplified',
    'water-thickness-formula',
    'filipPivokonsky2026',
    'Table 1, page 3',
    'The lab gets the thickness of water from a short formula. It comes within about 2 percent of published values at 2, 4, 20 and 30 °C.',
  ),
  supported(
    'Sourced',
    'cold-floc-growth',
    'fitzpatrick2004',
    'Abstract',
    'In jar tests with clay in tap water, floc formed more slowly in colder water with every coagulant tried.',
  ),
  assumed(
    'cold-floc-strength',
    'We assume floc breaks more easily in cold water. The studies we read do not agree on this.',
  ),

  // Mixing
  supported(
    'Simplified',
    'cold-water-mixing',
    'joudah2014',
    'Equation 1, page 177',
    'The same mixer setting stirs cold, thicker water less strongly. The lab assumes the mixer puts in the same power at every temperature, and takes each setting as its strength at 20 °C.',
  ),
  supported(
    'Sourced',
    'mixing-balance',
    'epaTurbidityProvisions',
    'Page 60',
    'Slow mixing has to be strong enough to bring particles together, but gentle enough not to break the floc.',
  ),
  assumed(
    'mixing-depends-on-dose',
    'In this model, the mixing speed that clears the water best depends on the dose. At some doses the slowest mixing leaves many particles behind, but at heavier doses it can clear the water best. Where a middle speed works, the fastest mixing breaks floc and leaves the water cloudier. These patterns come from our settings. They are not rules for real water.',
  ),
  supported(
    'Sourced',
    'floc-size-limit',
    'jarvis2005',
    'Abstract',
    'Under steady mixing, floc grows until growth and breakage balance. Smaller floc tends to be stronger than larger floc.',
  ),
  supported(
    'Simplified',
    'mixing-schedule',
    'epaEnhancedCoagulation',
    'Page 7-7',
    'The lab mixes fast for one minute, then slowly for 20. Real plants also mix fast and then gently, but their times and speeds vary. The lab allows speeds outside the usual range so you can see what goes wrong.',
  ),
  assumed(
    'collision-and-breakage-settings',
    'We chose how often particles that meet will stick, and how quickly floc breaks as mixing speed and floc size increase. We also assume only stirring brings particles together.',
  ),
]

export const READOUT_CLAIMS: Readonly<Record<ReadoutId, readonly string[]>> = {
  ph: ['ph-meaning', 'ph-from-balance', 'invented-waters'],
  alkalinity: [
    'alkalinity-meaning',
    'alkalinity-unit',
    'alum-uses-alkalinity',
    'added-alkalinity',
    'invented-waters',
  ],
  dissolvedAluminum: [
    'aluminum-least-soluble',
    'aluminum-balance',
    'aluminum-in-cold-water',
  ],
  solidAluminum: [
    'sweep-capture',
    'aluminum-balance',
    'sweep-settings',
    'solid-aluminum-properties',
  ],
  charge: [
    'particles-negative',
    'charge-neutralisation',
    'charge-overshoot',
    'charge-settings',
    'two-mechanisms',
  ],
  cloudiness: [
    'cloudiness-relative',
    'turbidity-meaning',
    'cloudiness-ignores-size',
    'settling-in-one-depth',
    'more-alum-can-overshoot',
    'not-operating-guidance',
    'invented-waters',
  ],
  flocSize: ['floc-size-limit', 'collision-and-breakage-settings'],
  temperature: [
    'cold-water-thicker',
    'cold-water-settling',
    'water-thickness-formula',
    'cold-water-mixing',
    'cold-floc-growth',
    'cold-floc-strength',
    'aluminum-in-cold-water',
    'invented-waters',
  ],
  mixing: [
    'mixing-balance',
    'mixing-depends-on-dose',
    'floc-size-limit',
    'mixing-schedule',
    'cold-water-mixing',
    'collision-and-breakage-settings',
  ],
}
