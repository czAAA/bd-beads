/** Every query's metadata has the size, so the probe reads and writes no rows. Throws when the database can't be
 * read, which is how health tells a dead one. */
export async function databaseSize(db: D1Database): Promise<number> {
  const { meta } = await db.prepare('SELECT 1').run()
  const size = (meta as { size_after?: unknown }).size_after
  if (typeof size !== 'number') throw new Error('D1 returned no size_after with its query')
  return size
}
