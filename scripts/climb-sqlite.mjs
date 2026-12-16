// Local stand-in for the website Worker's D1 binding. The Worker never imports
// this file; production uses CATALOG_DB (or CLIMB_DB when that binding exists).
import { DatabaseSync } from 'node:sqlite';

export function openLocalClimbDb(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  return { sqlite, d1: d1FromSqlite(sqlite) };
}

export function d1FromSqlite(sqlite) {
  return {
    async exec(sql) { sqlite.exec(sql); },
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        bind(...params) {
          return {
            async run() {
              const info = statement.run(...params);
              return { success: true, meta: { changes: info.changes ?? 0 } };
            },
            async all() { return { results: statement.all(...params) }; },
            async first() { return statement.get(...params) ?? null; },
          };
        },
      };
    },
  };
}
