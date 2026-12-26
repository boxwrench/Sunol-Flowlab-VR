// Temporary page for trying the v2 chemistry. The Chemistry bench replaces it.
import {
  CLAIMS,
  READOUT_CLAIMS,
  SOURCES,
  type Claim,
} from './references/claims'
import { COAGULATION_CONFIG } from './sim/v2/config'
import { runTrial, type TrialResult } from './sim/v2/runTrial'
import { WATERS, type WaterId } from './water/waterState'

const WATER_NAMES: Readonly<Record<WaterId, string>> = {
  calm: 'Calm day',
  storm: 'Storm runoff',
  lowAlkalinity: 'Low alkalinity',
  cold: 'Cold water',
}

type SliderId = 'alum' | 'added' | 'mixing'

const SLIDERS = [
  {
    id: 'alum',
    label: 'Alum dose',
    unit: 'mg/L',
    min: 0,
    max: 100,
    start: 15,
  },
  {
    id: 'added',
    label: 'Added alkalinity',
    unit: 'mg/L as CaCO3',
    min: 0,
    max: 100,
    start: 0,
  },
  {
    id: 'mixing',
    label: 'Slow mixing speed',
    unit: 'per second',
    min: 10,
    max: 150,
    start: 40,
  },
] as const

interface Settings {
  water: WaterId
  alum: number
  added: number
  mixing: number
}

interface Readout {
  readonly title: string
  readonly unit: string
  readonly claimIds: readonly string[]
  readonly value: (result: TrialResult, settings: Settings) => string
}

function chargeWords(charge: number): string {
  // Particles stick within the model's own neutralisation width of neutral.
  if (charge < -COAGULATION_CONFIG.neutralisationWidth) return 'pushing apart'
  if (charge > COAGULATION_CONFIG.neutralisationWidth) return 'overshot'
  return 'can stick'
}

const READOUTS: readonly Readout[] = [
  {
    title: 'Cloudiness after settling',
    unit: 'relative scale',
    claimIds: READOUT_CLAIMS.cloudiness,
    value: (r) => r.cloudiness.toFixed(2),
  },
  {
    title: 'pH',
    unit: '',
    claimIds: READOUT_CLAIMS.ph,
    value: (r) => r.equilibrium.ph.toFixed(2),
  },
  {
    title: 'Alkalinity',
    unit: 'mg/L as CaCO3',
    claimIds: READOUT_CLAIMS.alkalinity,
    value: (r) => r.equilibrium.alkalinityMgL.toFixed(1),
  },
  {
    title: 'Particle charge (relative)',
    unit: '',
    claimIds: READOUT_CLAIMS.charge,
    value: ({ attachment: { charge } }) =>
      `${charge.toFixed(2)}, ${chargeWords(charge)}`,
  },
  {
    title: 'Dissolved aluminum',
    unit: 'mg/L',
    claimIds: READOUT_CLAIMS.dissolvedAluminum,
    value: (r) => r.equilibrium.dissolvedAluminumMgL.toFixed(2),
  },
  {
    title: 'Solid aluminum',
    unit: 'mg/L',
    claimIds: READOUT_CLAIMS.solidAluminum,
    value: (r) => r.equilibrium.solidAluminumMgL.toFixed(2),
  },
  {
    title: 'Floc size after slow mixing',
    unit: 'µm',
    // Floc size has no list of its own, so these are the claims about it.
    claimIds: ['floc-size-limit', 'collision-and-breakage-settings'],
    value: (r) => r.flocMicrons.toFixed(0),
  },
  {
    title: 'Temperature',
    unit: '°C',
    claimIds: READOUT_CLAIMS.temperature,
    value: (r) => r.treatedWater.temperatureC.toFixed(0),
  },
  {
    title: 'Mixing',
    unit: 'per second',
    claimIds: READOUT_CLAIMS.mixing,
    value: (_, settings) => settings.mixing.toFixed(0),
  },
]

const LINE_DOSES = Array.from({ length: 21 }, (_, i) => i * 5)
const MAX_DOSE = 100
const SVG_NS = 'http://www.w3.org/2000/svg'
const CHART_HEIGHT = 300
const MARGIN = { top: 12, right: 14, bottom: 46, left: 56 }

function byId(id: string): Element {
  const found = document.getElementById(id)
  if (!found) throw new Error(`missing #${id}`)
  return found
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text = '',
  className = '',
): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag)
  made.textContent = text
  made.className = className
  return made
}

const settings: Settings = { water: 'calm', alum: 15, added: 0, mixing: 40 }

// The result at the current settings; null until it has been worked out.
let current: TrialResult | null = null
let currentStale = true
let line: number[] = [] // cloudiness at LINE_DOSES, filled one per frame
let frameRequested = false
let lastFrameWasCurrent = false

function trial(alumMgL: number): TrialResult {
  return runTrial({
    water: WATERS[settings.water],
    treatment: { alumMgL, addedAlkalinityMgL: settings.added },
    mixingG: settings.mixing,
  })
}

function buildWaters(): void {
  const list = byId('waters')
  for (const id of Object.keys(WATER_NAMES) as WaterId[]) {
    const label = element('label')
    const radio = element('input')
    radio.type = 'radio'
    radio.name = 'water'
    radio.value = id
    radio.checked = id === settings.water
    radio.addEventListener('change', () => {
      settings.water = id
      restartLine()
    })
    label.append(radio, WATER_NAMES[id])
    list.append(label)
  }
}

function buildSliders(): void {
  const list = byId('sliders')
  for (const { id, label, unit, min, max, start } of SLIDERS) {
    const row = element('div', '', 'slider')
    const name = element('label', label)
    name.htmlFor = id
    const output = element('output')
    output.htmlFor.add(id)
    const input = element('input')
    input.type = 'range'
    input.id = id
    input.min = String(min)
    input.max = String(max)
    input.step = '1'
    input.value = String(start)
    // Browsers may restore an earlier value; the page always starts afresh.
    input.autocomplete = 'off'
    const ends = element('div', '', 'range-ends')
    ends.setAttribute('aria-hidden', 'true')
    ends.append(element('span', String(min)), element('span', String(max)))
    const show = () => {
      output.textContent = `${input.value} ${unit}`
      input.setAttribute('aria-valuetext', output.textContent)
    }
    input.addEventListener('input', () => {
      show()
      changeSetting(id, Number(input.value))
    })
    show()
    row.append(name, output, input, ends)
    list.append(row)
  }
}

function claimItem(claim: Claim): HTMLLIElement {
  const item = element('li')
  const text = element('p', claim.text)
  const label = element('p', claim.label, 'claim-label')
  item.append(text, label)
  if (claim.sourceId) {
    const source = SOURCES[claim.sourceId]
    const link = element('a', source.title)
    link.href = source.url
    link.target = '_blank'
    link.rel = 'noreferrer'
    const credit = element('p')
    credit.append(
      link,
      `, ${source.publisher}${claim.location ? `. ${claim.location}` : ''}`,
    )
    item.append(credit)
  }
  return item
}

function buildReadouts(): HTMLElement[] {
  const list = byId('readouts')
  return READOUTS.map(({ title, unit, claimIds }) => {
    const card = element('article', '', 'readout')
    const value = element('span', '…')
    const line = element('p', '', 'value')
    line.append(value, ' ', element('small', unit))

    const why = element('details')
    const summary = element('summary', 'Why?')
    summary.append(element('span', ` ${title}`, 'visually-hidden'))
    const claims = element('ul', '', 'claims')
    for (const id of claimIds) {
      const claim = CLAIMS.find((candidate) => candidate.id === id)
      if (!claim) throw new Error(`missing claim ${id}`)
      claims.append(claimItem(claim))
    }
    why.append(summary, claims)

    card.append(element('h3', title), line, why)
    list.append(card)
    return value
  })
}

function svg(
  tag: string,
  attributes: Readonly<Record<string, string | number>>,
  text = '',
): SVGElement {
  const made = document.createElementNS(SVG_NS, tag)
  for (const [name, value] of Object.entries(attributes)) {
    made.setAttribute(name, String(value))
  }
  made.textContent = text
  return made
}

/** A round gap between ticks that gives about five of them. */
function tickStep(maximum: number): number {
  const rough = maximum / 5
  const power = 10 ** Math.floor(Math.log10(rough))
  return power * [1, 2, 5, 10].find((factor) => factor * power >= rough)!
}

const chart = byId('chart') as SVGSVGElement
const chartParts = svg('g', { 'aria-hidden': 'true' })

function drawChart(): void {
  const width = Math.max(chart.clientWidth, 240)
  const right = width - MARGIN.right
  const bottom = CHART_HEIGHT - MARGIN.bottom
  chart.setAttribute('viewBox', `0 0 ${width} ${CHART_HEIGHT}`)
  chart.setAttribute('height', String(CHART_HEIGHT))

  // The axis starts at 0 and fits only results from the current settings.
  const highest = Math.max(...line, current?.cloudiness ?? 0) || 1
  const step = tickStep(highest)
  const ticks = Math.ceil(highest / step)
  const top = ticks * step
  const places = Math.max(0, -Math.floor(Math.log10(step)))
  const x = (dose: number) =>
    MARGIN.left + (dose / MAX_DOSE) * (right - MARGIN.left)
  const y = (value: number) => bottom - (value / top) * (bottom - MARGIN.top)

  const parts: SVGElement[] = []
  for (let i = 0; i <= ticks; i += 1) {
    const at = y(i * step)
    parts.push(
      svg('line', {
        class: i === 0 ? 'axis-line' : 'grid-line',
        x1: MARGIN.left,
        x2: right,
        y1: at,
        y2: at,
      }),
      svg(
        'text',
        { x: MARGIN.left - 8, y: at + 4, 'text-anchor': 'end' },
        (i * step).toFixed(places),
      ),
    )
  }
  for (let dose = 0; dose <= MAX_DOSE; dose += 20) {
    parts.push(
      svg('line', {
        class: 'axis-line',
        x1: x(dose),
        x2: x(dose),
        y1: bottom,
        y2: bottom + 5,
      }),
      svg(
        'text',
        { x: x(dose), y: bottom + 19, 'text-anchor': 'middle' },
        String(dose),
      ),
    )
  }
  const middle = (MARGIN.top + bottom) / 2
  parts.push(
    svg('line', {
      class: 'axis-line',
      x1: MARGIN.left,
      x2: MARGIN.left,
      y1: MARGIN.top,
      y2: bottom,
    }),
    svg(
      'text',
      {
        class: 'axis-title',
        x: (MARGIN.left + right) / 2,
        y: CHART_HEIGHT - 6,
        'text-anchor': 'middle',
      },
      'Alum dose (mg/L)',
    ),
    svg(
      'text',
      {
        class: 'axis-title',
        transform: `translate(12 ${middle}) rotate(-90)`,
        'text-anchor': 'middle',
      },
      'Cloudiness (relative)',
    ),
    svg('line', {
      class: 'marker-line',
      x1: x(settings.alum),
      x2: x(settings.alum),
      y1: MARGIN.top,
      y2: bottom,
    }),
  )
  if (line.length > 0) {
    parts.push(
      svg('polyline', {
        class: 'data-line',
        points: line
          .map((value, i) => `${x(LINE_DOSES[i]!)},${y(value)}`)
          .join(' '),
      }),
      ...line.map((value, i) =>
        svg('circle', {
          class: 'data-point',
          cx: x(LINE_DOSES[i]!),
          cy: y(value),
          r: 2.5,
        }),
      ),
    )
  }
  if (current) {
    parts.push(
      svg('circle', {
        class: 'marker-point',
        cx: x(settings.alum),
        cy: y(current.cloudiness),
        r: 5,
      }),
    )
  }
  chartParts.replaceChildren(...parts)
}

/** The same chart in words and in a table, for screen readers. */
function describeChart(): void {
  const done = line.length === LINE_DOSES.length
  const status = byId('chart-status')
  const message = done
    ? `Line complete for ${WATER_NAMES[settings.water]}, added alkalinity ${settings.added} mg/L, mixing ${settings.mixing} per second.`
    : 'Drawing the line…'
  // Set only on change, so that screen readers do not repeat it.
  if (status.textContent !== message) status.textContent = message
  const now = current
    ? ` At your dose of ${settings.alum} mg/L it is ${current.cloudiness.toFixed(2)}.`
    : ''
  byId('chart-desc').textContent =
    (done
      ? `Cloudiness on a relative scale for alum from 0 to 100 mg/L. It ranges from ${Math.min(...line).toFixed(2)} to ${Math.max(...line).toFixed(2)}. Lower is clearer. Every value is in the table below the chart.`
      : 'The line is still being drawn.') + now
  const rows = byId('chart-rows')
  // The line only grows or starts again empty, so its length shows any change.
  if (rows.childElementCount === line.length) return
  rows.replaceChildren(
    ...line.map((value, i) => {
      const row = element('tr')
      row.append(
        element('td', String(LINE_DOSES[i])),
        element('td', value.toFixed(2)),
      )
      return row
    }),
  )
}

const values = buildReadouts()

function showCurrent(result: TrialResult): void {
  READOUTS.forEach((readout, i) => {
    values[i]!.textContent = readout.value(result, settings)
  })
}

function needsWork(): boolean {
  return currentStale || line.length < LINE_DOSES.length
}

function requestWork(): void {
  if (frameRequested || !needsWork()) return
  frameRequested = true
  requestAnimationFrame(work)
}

// One trial per frame. The current result goes first, but takes turns with the
// line so that dragging the dose slider does not stall it.
function work(): void {
  frameRequested = false
  const linePending = line.length < LINE_DOSES.length
  lastFrameWasCurrent = currentStale && !(lastFrameWasCurrent && linePending)
  if (lastFrameWasCurrent) {
    current = trial(settings.alum)
    currentStale = false
    showCurrent(current)
  } else if (linePending) {
    line.push(trial(LINE_DOSES[line.length]!).cloudiness)
  }
  drawChart()
  describeChart()
  requestWork()
}

function refresh(): void {
  current = null
  currentStale = true
  drawChart()
  describeChart()
  requestWork()
}

function restartLine(): void {
  line = []
  refresh()
}

function changeSetting(id: SliderId, value: number): void {
  settings[id] = value
  // The line covers every dose, so only the other settings change it.
  if (id === 'alum') refresh()
  else restartLine()
}

byId('controls').addEventListener('submit', (event) => event.preventDefault())
buildWaters()
buildSliders()
chart.append(chartParts)
new ResizeObserver(drawChart).observe(chart)
refresh()
