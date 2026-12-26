// Temporary page for trying the v2 chemistry. The Chemistry bench replaces it.
import {
  CLAIMS,
  READOUT_CLAIMS,
  SOURCES,
  type Claim,
} from './references/claims'
import type { Attachment } from './sim/v2/attachment'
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
  // Further lines under the value, in words.
  readonly detail?: (result: TrialResult) => readonly string[]
}

/** Like toFixed, but never "-0.00". */
function fixed(value: number, places: number): string {
  const text = value.toFixed(places)
  return Number(text) === 0 ? (0).toFixed(places) : text
}

// Where this page changes its words, on the model's 0 to 1 scales. These only
// describe the model; they say nothing about whether a dose is a good one.
// Our assumption: all three cut-offs.
const CHARGE_STICKS_FROM = 0.75 // neutralisation
const CHARGE_PARTLY_FROM = 0.25 // neutralisation
const SWEEP_PARTLY_FROM = 0.25 // sweep
const SWEEP_STRONG_FROM = 0.5 // sweep

function chargeWords({ charge, neutralisation }: Attachment): string {
  if (neutralisation >= CHARGE_STICKS_FROM) return 'can stick'
  const side = charge < 0 ? 'pushing apart' : 'overshot'
  return neutralisation >= CHARGE_PARTLY_FROM
    ? `${side}, sticks only partly`
    : side
}

function sweepWords({ sweep }: Attachment): string {
  if (sweep >= SWEEP_STRONG_FROM) return 'strongly catching particles'
  if (sweep >= SWEEP_PARTLY_FROM) return 'partly catching particles'
  return 'weak'
}

function chargeDetail({ attachment }: TrialResult): string[] {
  const lines = [
    `Sweep floc: ${sweepWords(attachment)} (${fixed(attachment.sweep, 2)} on a scale of 0 to 1)`,
  ]
  const overshot =
    attachment.charge > 0 && attachment.neutralisation < CHARGE_STICKS_FROM
  if (overshot && attachment.sweep >= SWEEP_STRONG_FROM) {
    lines.push('Charge has overshot, but sweep floc can still clear the water.')
  }
  return lines
}

const READOUTS: readonly Readout[] = [
  {
    title: 'Cloudiness after settling',
    unit: 'relative scale',
    claimIds: READOUT_CLAIMS.cloudiness,
    value: (r) => fixed(r.cloudiness, 2),
  },
  {
    title: 'pH',
    unit: '',
    claimIds: READOUT_CLAIMS.ph,
    value: (r) => fixed(r.equilibrium.ph, 2),
  },
  {
    title: 'Alkalinity after treatment',
    unit: 'mg/L as CaCO3',
    claimIds: READOUT_CLAIMS.alkalinity,
    value: (r) => fixed(r.equilibrium.alkalinityMgL, 1),
  },
  {
    title: 'Particle charge alone (relative)',
    unit: '',
    claimIds: READOUT_CLAIMS.charge,
    value: ({ attachment }) =>
      `${fixed(attachment.charge, 2)}, ${chargeWords(attachment)}`,
    detail: chargeDetail,
  },
  {
    title: 'Dissolved aluminum',
    unit: 'mg/L as Al',
    claimIds: READOUT_CLAIMS.dissolvedAluminum,
    value: (r) => fixed(r.equilibrium.dissolvedAluminumMgL, 2),
  },
  {
    title: 'Solid aluminum',
    unit: 'mg/L as Al',
    claimIds: READOUT_CLAIMS.solidAluminum,
    value: (r) => fixed(r.equilibrium.solidAluminumMgL, 2),
  },
  {
    title: 'Floc size after slow mixing',
    unit: 'µm',
    // Floc size has no list of its own, so these are the claims about it.
    claimIds: ['floc-size-limit', 'collision-and-breakage-settings'],
    value: (r) => fixed(r.flocMicrons, 0),
  },
  {
    title: 'Temperature',
    unit: '°C',
    claimIds: READOUT_CLAIMS.temperature,
    value: (r) => fixed(r.treatedWater.temperatureC, 0),
  },
  {
    title: 'Slow mixing speed',
    unit: 'per second',
    claimIds: READOUT_CLAIMS.mixing,
    value: (_, settings) => fixed(settings.mixing, 0),
  },
]

const MAX_DOSE = 100
const DOSE_COUNT = MAX_DOSE + 1 // every 1 mg/L, from 0
const COARSE_STEP = 5 // these doses are worked out first, and tabulated
const ANNOUNCE_AFTER_MS = 700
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
// Cloudiness by alum dose in mg/L, filled one per frame.
let line = emptyLine()
let filled = 0
let axisHighest = 0 // only grows while one line is current
let announceTimer = 0
let tableShows = ''
let frameRequested = false
let lastFrameWasCurrent = false

function emptyLine(): (number | undefined)[] {
  return new Array<number | undefined>(DOSE_COUNT).fill(undefined)
}

function record(dose: number, cloudiness: number): void {
  if (line[dose] !== undefined) return
  line[dose] = cloudiness
  filled += 1
}

/** Every fifth dose first, for the shape; then outwards from the current one. */
function nextDose(): number {
  for (let dose = 0; dose <= MAX_DOSE; dose += COARSE_STEP) {
    if (line[dose] === undefined) return dose
  }
  for (let away = 0; away <= MAX_DOSE; away += 1) {
    for (const dose of [settings.alum - away, settings.alum + away]) {
      if (dose >= 0 && dose <= MAX_DOSE && line[dose] === undefined) return dose
    }
  }
  throw new Error('the line is already complete')
}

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
    // Not an <output>: the slider's own value is already read out.
    const shown = element('span', '', 'slider-value')
    shown.setAttribute('aria-hidden', 'true')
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
      shown.textContent = `${input.value} ${unit}`
      input.setAttribute('aria-valuetext', shown.textContent)
    }
    input.addEventListener('input', () => {
      show()
      changeSetting(id, Number(input.value))
    })
    show()
    row.append(name, shown, input, ends)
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

interface Card {
  readonly value: HTMLElement
  readonly detail: HTMLElement
}

function buildReadouts(): Card[] {
  const list = byId('readouts')
  return READOUTS.map(({ title, unit, claimIds }) => {
    const card = element('article', '', 'readout')
    const value = element('span', '…')
    const headline = element('p', '', 'value')
    headline.append(value, ' ', element('small', unit))
    const detail = element('div', '', 'detail')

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

    card.append(element('h3', title), headline, detail, why)
    list.append(card)
    return { value, detail }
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

  // The axis starts at 0, fits only results from the current settings, and
  // never shrinks while their line fills in.
  for (const value of line) {
    if (value !== undefined && value > axisHighest) axisHighest = value
  }
  const highest = axisHighest || 1
  const step = tickStep(highest)
  const ticks = Math.ceil(highest / step)
  const top = ticks * step
  const places = Math.max(0, -Math.floor(Math.log10(step)))
  const x = (dose: number) =>
    MARGIN.left + (dose / MAX_DOSE) * (right - MARGIN.left)
  const y = (value: number) => bottom - (value / top) * (bottom - MARGIN.top)

  // Until the untreated result is known the height of the axis is a guess, so
  // no heights are shown yet.
  const scaled = line[0] !== undefined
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
        scaled ? (i * step).toFixed(places) : '',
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
  // A segment only ever joins two doses 1 mg/L apart that have both been
  // worked out, so no line crosses a value the model did not produce.
  let path = ''
  const dots: SVGElement[] = []
  line.forEach((value, dose) => {
    if (!scaled || value === undefined) return
    const joined = line[dose - 1] !== undefined
    path += `${joined ? 'L' : 'M'}${x(dose)},${y(value)}`
    if (filled < DOSE_COUNT) {
      dots.push(
        svg('circle', {
          class: 'data-point',
          cx: x(dose),
          cy: y(value),
          r: 2,
        }),
      )
    }
  })
  if (path) parts.push(svg('path', { class: 'data-line', d: path }), ...dots)
  if (current && scaled) {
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
  const done = filled === DOSE_COUNT
  byId('chart-status').textContent = done
    ? `Line complete for ${WATER_NAMES[settings.water]}, added alkalinity ${settings.added} mg/L, slow mixing ${settings.mixing} per second.`
    : `Still filling in: ${filled} of ${DOSE_COUNT} doses worked out.`
  const now = current
    ? ` At your dose of ${settings.alum} mg/L it is ${fixed(current.cloudiness, 2)}.`
    : ''
  let summary = 'The chart is still filling in.'
  if (done) {
    const all = line as number[]
    summary = `Cloudiness on a relative scale for alum from 0 to 100 mg/L. It ranges from ${fixed(Math.min(...all), 2)} to ${fixed(Math.max(...all), 2)}. Lower is clearer. The table below the chart lists every ${COARSE_STEP} mg/L and your dose.`
  }
  byId('chart-desc').textContent = summary + now
  fillTable()
}

function fillTable(): void {
  const rows: [number, string][] = []
  line.forEach((value, dose) => {
    if (dose % COARSE_STEP !== 0 && dose !== settings.alum) return
    rows.push([dose, value === undefined ? '…' : fixed(value, 2)])
  })
  // Rebuilt only on a change, so a screen reader keeps its place.
  const shows = `${settings.alum}:${rows.join()}`
  if (shows === tableShows) return
  tableShows = shows
  byId('chart-rows').replaceChildren(
    ...rows.map(([dose, value]) => {
      const row = element('tr')
      const yours = dose === settings.alum
      row.append(
        element('td', yours ? `${dose} (your dose)` : String(dose)),
        element('td', value),
      )
      return row
    }),
  )
}

const cards = buildReadouts()

/** Speaks the result once the settings have stopped changing. */
function announce(result: TrialResult): void {
  clearTimeout(announceTimer)
  announceTimer = window.setTimeout(() => {
    const { attachment } = result
    byId('announce').textContent =
      `Cloudiness after settling ${fixed(result.cloudiness, 2)}, relative scale. ` +
      `Particle charge alone: ${chargeWords(attachment)}. ` +
      `Sweep floc: ${sweepWords(attachment)}.`
  }, ANNOUNCE_AFTER_MS)
}

function showCurrent(result: TrialResult): void {
  READOUTS.forEach((readout, i) => {
    const { value, detail } = cards[i]!
    value.textContent = readout.value(result, settings)
    detail.replaceChildren(
      ...(readout.detail?.(result) ?? []).map((text) => element('p', text)),
    )
  })
  byId('now-value').textContent = fixed(result.cloudiness, 2)
  document.body.classList.remove('stale')
  announce(result)
}

function needsWork(): boolean {
  return currentStale || filled < DOSE_COUNT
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
  const linePending = filled < DOSE_COUNT
  lastFrameWasCurrent = currentStale && !(lastFrameWasCurrent && linePending)
  if (lastFrameWasCurrent) {
    current = trial(settings.alum)
    currentStale = false
    record(settings.alum, current.cloudiness)
    showCurrent(current)
  } else if (linePending) {
    const dose = nextDose()
    record(dose, trial(dose).cloudiness)
  }
  drawChart()
  describeChart()
  requestWork()
}

function refresh(): void {
  current = null
  currentStale = true
  // Dim the old numbers until the new ones are ready.
  document.body.classList.add('stale')
  clearTimeout(announceTimer)
  drawChart()
  describeChart()
  requestWork()
}

function restartLine(): void {
  line = emptyLine()
  filled = 0
  axisHighest = 0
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
