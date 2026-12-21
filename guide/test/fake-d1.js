// A tiny D1 stand-in over node:sqlite, so tests run the real SQL from schema.sql.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

const SCHEMA = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')

export function memoryD1() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(SCHEMA)
  return {
    sqlite,
    prepare(sql) {
      const st = sqlite.prepare(sql)
      let args = []
      const s = {
        bind: (...a) => ((args = a), s),
        first: async () => st.get(...args) ?? null,
        run: async () => (st.run(...args), { success: true }),
        all: async () => ({ results: st.all(...args) }),
      }
      return s
    },
  }
}
