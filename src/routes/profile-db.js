import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
const keys = new Set(['listing-favorites','compare','history','searches','price-alerts','seen-prices','catalog-filters']);
export function openProfileDB(path = process.env.AVENUE_DB || fileURLToPath(new URL('../../data/avenue.sqlite',import.meta.url))) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS profile_state (user_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(user_id,key)); CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, data TEXT NOT NULL);');
  const get = db.prepare('SELECT key,value FROM profile_state WHERE user_id=?');
  const put = db.prepare('INSERT INTO profile_state VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value');
  return {
    db,
    read: id => Object.fromEntries(get.all(id).map(r=>[r.key,JSON.parse(r.value)])),
    write(id,state) {
      db.exec('BEGIN');
      try {
        for(const [key,value] of Object.entries(state)) if(keys.has(key)) put.run(id,key,JSON.stringify(value));
        db.exec('COMMIT');
      } catch(e) { db.exec('ROLLBACK'); throw e; }
    }
  };
}
