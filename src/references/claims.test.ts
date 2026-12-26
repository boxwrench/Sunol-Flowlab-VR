import { describe, expect, it } from 'vitest'
import { CLAIMS, READOUT_CLAIMS, SOURCES } from './claims'

// Advice about a dose, or a stated amount of alum to use.
const doseAdvice =
  /\b(?:should|recommended|optimum|best|ideal) dose\b|\d\s*mg\/L (?:of )?alum\b|\balum (?:at|dose of) (?:about )?\d|\b(?:use|add|dose) (?:about )?\d[\d.]*\s*mg\/L/i

const claimIds = CLAIMS.map(({ id }) => id)

describe('claims', () => {
  it.each(Object.entries(READOUT_CLAIMS))(
    'backs the %s readout with known claims',
    (_readout, ids) => {
      expect(ids.length).toBeGreaterThan(0)
      for (const id of ids) expect(claimIds).toContain(id)
    },
  )

  it('covers every readout', () => {
    expect(Object.keys(READOUT_CLAIMS).sort()).toEqual([
      'alkalinity',
      'charge',
      'cloudiness',
      'dissolvedAluminum',
      'flocSize',
      'mixing',
      'ph',
      'solidAluminum',
      'temperature',
    ])
  })

  it('gives every claim its own id', () => {
    expect(new Set(claimIds).size).toBe(CLAIMS.length)
  })

  it('links every source over https', () => {
    for (const { url } of Object.values(SOURCES)) {
      expect(url).toMatch(/^https:\/\//)
    }
  })

  it.each(CLAIMS)('supports $id as its label says', (claim) => {
    if (claim.label === 'Our assumption') {
      expect(claim.sourceId).toBeNull()
      expect(claim.location).toBeNull()
      expect(claim.checkedOn).toBeNull()
    } else {
      expect(Object.keys(SOURCES)).toContain(claim.sourceId)
      expect(claim.location).toMatch(/\S/)
      expect(claim.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('never rests a claim on an AWWA document', () => {
    for (const { sourceId } of CLAIMS) {
      if (sourceId === null) continue
      const { title, url, publisher } = SOURCES[sourceId]
      expect(`${sourceId} ${title} ${url} ${publisher}`).not.toMatch(
        /awwa|american water works/i,
      )
    }
  })

  it('never recommends a dose', () => {
    for (const { text } of CLAIMS) {
      expect(text).not.toMatch(doseAdvice)
    }
  })

  it.each([
    'The best dose is low.',
    'This is the ideal dose.',
    'Here 30 mg/L of alum works.',
    'In this water, use 30 mg/L.',
  ])('would catch: %s', (text) => {
    expect(text).toMatch(doseAdvice)
  })

  it.each([
    'Each mg/L of alum uses up alkalinity.',
    'It takes more alum than the under 5 mg/L in the guide.',
  ])('would allow: %s', (text) => {
    expect(text).not.toMatch(doseAdvice)
  })
})
