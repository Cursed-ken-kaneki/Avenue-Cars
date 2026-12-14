import 'dotenv/config';
import {openProfileDB} from '../src/routes/profile-db.js';
import {openMySQLProfile} from '../src/routes/mysql-profile.js';

if (!process.env.MYSQL_URL) throw new Error('Set MYSQL_URL before migration');

const source = openProfileDB();
const target = await openMySQLProfile(process.env.MYSQL_URL);
const accounts = source.db.prepare('SELECT data FROM accounts').all();
const states = source.db.prepare('SELECT user_id,key,value FROM profile_state').all();
const hasPayments=source.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='payments'").get();
const payments=hasPayments?source.db.prepare('SELECT * FROM payments').all():[];
const connection = await target.pool.getConnection();
try {
  await connection.beginTransaction();
  for (const {data} of accounts) {
    const user = JSON.parse(data);
    await connection.execute(`INSERT INTO accounts (id,email,data) VALUES (?,?,?)
      ON DUPLICATE KEY UPDATE data=VALUES(data)`, [user.id, user.email, data]);
  }
  for (const row of states) {
    await connection.execute(`INSERT INTO profile_state (user_id,state_key,value) VALUES (?,?,?)
      ON DUPLICATE KEY UPDATE value=VALUES(value)`, [row.user_id, row.key, row.value]);
  }
  for (const row of payments) {
    await connection.execute(`INSERT INTO payments (id,user_id,listing_id,kind,status,amount_cents,snapshot)
      VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status)`,
    [row.id,row.user_id,row.listing_id,row.kind,row.status,row.amount_cents,row.snapshot]);
  }
  await connection.commit();
  console.log(`Migrated ${accounts.length} accounts, ${states.length} profile values and ${payments.length} payments.`);
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
  await target.pool.end();
  source.db.close();
}
