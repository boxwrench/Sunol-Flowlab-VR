import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'

const directories = ['src/water/', 'src/sim/v2/', 'src/references/']

// Static, bare, dynamic and require forms, including subpaths.
const browserImport =
  /(?:\bfrom|\bimport(?:\s*\()?|\brequire\s*\()\s*['"`](?:react|react-dom|three|@react-three\/[^'"`/]+)(?:\/[^'"`]*)?['"`]/

// Real randomness and clock reads; `updateDate(` and the like do not count.
const clockOrRandom =
  /Math\.random|Date\.now|performance\.now|\bnew\s+Date\b|(?<![\w$])Date\(/

// Property access only, so a sentence ending "window." is allowed.
const browserGlobal = /\b(?:window|document)(?:(?:\?\.|\.)(?=[\w$[(])|\[['"`])/

// NTU as a word or identifier part, but not inside "eventual" or "century".
const ntuLabel =
  /(?<![A-Za-z])[Nn][Tt][Uu]s?(?![a-z])|(?<=[a-z0-9])N(?:TU|tu)s?(?![a-z])/

const isSource = (name) =>
  /\.(?:ts|tsx|mts|js|mjs)$/.test(name) && !/\.test\./.test(name)

async function sourcesIn(relativeDirectory) {
  const directory = new URL(`../${relativeDirectory}`, import.meta.url)
  let names
  try {
    names = await readdir(directory, { recursive: true })
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
  return Promise.all(
    names.filter(isSource).map(async (name) => ({
      name: relativeDirectory + name,
      source: await readFile(new URL(name, directory), 'utf8'),
    })),
  )
}

async function assertNoSourceMatches(pattern) {
  const sources = (await Promise.all(directories.map(sourcesIn))).flat()
  for (const { name, source } of sources) {
    assert.doesNotMatch(source, pattern, `${name} matches ${pattern}`)
  }
}

test('v2 model code stays browser-free', async () => {
  await assertNoSourceMatches(browserImport)
  await assertNoSourceMatches(clockOrRandom)
  await assertNoSourceMatches(browserGlobal)
})

test('v2 never stores an answer', async () => {
  await assertNoSourceMatches(/(optimum|optimal|best|target)Dose/i)
})

test('v2 never claims NTU', async () => {
  await assertNoSourceMatches(ntuLabel)
})
