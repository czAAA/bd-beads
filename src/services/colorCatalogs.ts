import { parseColorCatalog, type ColorCatalog } from '../domain/colorCatalog'

// One lazy chunk per catalog: a Project loads only the one its Bead points at (ADR 0072). A file in the folder is found
// at build time; the files are made by the scripts in the docs repo.
const CATALOG_FILES = Object.fromEntries(
  Object.entries(import.meta.glob('../data/colorCatalogs/*.json', { import: 'default' })).map(([path, file]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.json'.length),
    file,
  ]),
)

const loaded = new Map<string, Promise<ColorCatalog>>()

/** Rejects for an id with no file. */
export function loadColorCatalog(id: string): Promise<ColorCatalog> {
  const file = CATALOG_FILES[id]
  if (!file) return Promise.reject(new Error(`No color catalog ${id}`))
  let catalog = loaded.get(id)
  if (!catalog) {
    catalog = file().then((contents) => parseColorCatalog(contents, id))
    catalog.catch(() => loaded.delete(id))
    loaded.set(id, catalog)
  }
  return catalog
}
