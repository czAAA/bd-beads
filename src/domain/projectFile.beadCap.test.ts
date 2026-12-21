import { describe, expect, it } from 'vitest'
import { legacyFile } from '../testUtils/legacyFile'
import { BEAD_CATALOG } from './beads'
import { createProject } from './createProject'
import { encodeProject } from './projectEncoding'
import { parseProjectsFile } from './projectFile'

// Ticket 1429: a picked file is refused by what its runs stand for. The cap is small here, so no test decodes 40 million.
const CAP = 1000
const open = (text: string) => parseProjectsFile(text, CAP).projects

const TOO_MANY = 'This openbeads file stands for too many beads'
const encoded = (length: number | string) => ({ colors: ['#1a1a1a'], rows: { 0: `0:1x${length}` } })
const project = createProject({ technique: 'loom', beadId: BEAD_CATALOG[0]!.id, size: { width: 15, height: 15, unit: 'mm' } })

/** A file of a layered version (12 on) whose Canvas and Frame hold runs of these lengths. */
function layeredFile(version: number, canvas: number | string, frame: number | string, projects = 1): string {
  const [first, second] = encodeProject(project).layers
  const layers = [{ ...first!, encodedBeads: encoded(canvas) }, { ...second!, encodedBeads: encoded(frame) }]
  return JSON.stringify({ kind: 'openbeads/library', version, projects: Array.from({ length: projects }, (_each, at) => ({ ...encodeProject(project), id: `p${at}`, layers })) })
}

/** The same of a flat version (5 to 11). */
function flatFile(version: number, canvas: number | string, frame: number | string): string {
  const file = legacyFile([project], version)
  const [flat] = file.projects
  return JSON.stringify({ ...file, projects: [{ ...flat, encodedBeads: encoded(canvas), frame: { ...flat!.frame, encodedBeads: encoded(frame) } }] })
}

describe('a file that stands for too many beads', () => {
  it.each([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20])('version %i: opens at the cap, and is refused past it or with an endless run', (version) => {
    const file = version < 12 ? flatFile : layeredFile
    expect(open(file(version, CAP - 5, 5))).toHaveLength(1)
    expect(() => open(file(version, CAP - 5, 6))).toThrow(TOO_MANY)
    expect(() => open(file(version, 1, 'Infinity'))).toThrow(TOO_MANY)
  })

  it('counts every Project of a library file together', () => {
    expect(open(layeredFile(20, 300, 200, 2))).toHaveLength(2)
    expect(() => open(layeredFile(20, 300, 200, 3))).toThrow(TOO_MANY)
  })
})
