import mysql from 'mysql2/promise';

const allowedKeys = new Set([
  'listing-favorites', 'compare', 'history', 'searches', 'price-alerts',
  'seen-prices', 'catalog-filters'
]);

export async function openMySQLProfile(url) {
  const pool = mysql.createPool({ uri: url, waitForConnections: true, connectionLimit: 10 });
  await pool.query(`CREATE TABLE IF NOT EXISTS accounts (
    id VARCHAR(32) PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE,
    data JSON NOT NULL
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS profile_state (
    user_id VARCHAR(32) NOT NULL, state_key VARCHAR(64) NOT NULL,
    value JSON NOT NULL, PRIMARY KEY (user_id, state_key)
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS payments (
    id VARCHAR(255) PRIMARY KEY, user_id VARCHAR(32) NOT NULL,
    listing_id VARCHAR(32) NOT NULL, kind VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL, amount_cents INT NOT NULL,
    snapshot JSON NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX payments_owner (user_id, listing_id)
  )`);
  return {
    async accounts() {
      const [rows] = await pool.query('SELECT data FROM accounts');
      return rows.map(row => typeof row.data === 'string' ? JSON.parse(row.data) : row.data);
    },
    async addAccount(user) {
      await pool.execute('INSERT INTO accounts (id,email,data) VALUES (?,?,?)',
        [user.id, user.email, JSON.stringify(user)]);
    },
    async read(id) {
      const [rows] = await pool.execute('SELECT state_key,value FROM profile_state WHERE user_id=?', [id]);
      return Object.fromEntries(rows.map(row => [row.state_key,
        typeof row.value === 'string' ? JSON.parse(row.value) : row.value]));
    },
    async write(id, state) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        for (const [key, value] of Object.entries(state)) {
          if (!allowedKeys.has(key)) continue;
          await connection.execute(`INSERT INTO profile_state (user_id,state_key,value) VALUES (?,?,?)
            ON DUPLICATE KEY UPDATE value=VALUES(value)`, [id, key, JSON.stringify(value)]);
        }
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
    pool
  };
}
