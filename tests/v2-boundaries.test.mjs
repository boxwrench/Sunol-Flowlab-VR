import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'

const directories = ['src/water/', 'src/sim/v2/', 'src/references/']

// Static, bare, dynamic and require forms, including subpaths.
const browserImport =
  /(?:\bfrom|\bimport(?:\s*\()?|\brequire\s*\()\s*['"`](?:react|react-dom|three|@react-three\/[^'"`/]+)(?:\/[^'"`]*)?['"`]/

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
    names
      .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
      .map(async (name) => ({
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
  await assertNoSourceMatches(/Math\.random|Date\.now|performance\.now/)
  await assertNoSourceMatches(/\b(window|document)\./)
})

test('v2 never stores an answer', async () => {
  await assertNoSourceMatches(/(optimum|optimal|best|target)Dose/i)
})

test('v2 never claims NTU', async () => {
  await assertNoSourceMatches(/\bNTU\b/)
})
