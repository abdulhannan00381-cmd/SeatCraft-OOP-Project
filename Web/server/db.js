// Database access. MySQL when DB_HOST is set (Hostinger), otherwise a local
// SQLite file so the app also runs on a laptop with nothing to install.
// Both offer tx(fn): fn gets query(sql, params) and runs in one transaction.
const TABLES = [
  `CREATE TABLE IF NOT EXISTS documents (edition VARCHAR(20) PRIMARY KEY, version BIGINT NOT NULL, body MEDIUMTEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS owners (edition VARCHAR(20) NOT NULL, guest CHAR(64) NOT NULL, request_id VARCHAR(40) NOT NULL,
     event_id VARCHAR(20) NOT NULL, booking_id VARCHAR(20) NOT NULL, PRIMARY KEY (edition, guest, request_id))`,
  `CREATE TABLE IF NOT EXISTS settings (name VARCHAR(40) PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (id CHAR(64) PRIMARY KEY, expires BIGINT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS attempts (kind VARCHAR(10) NOT NULL, ip CHAR(64) NOT NULL, at BIGINT NOT NULL)`,
];

async function mysqlDb(env) {
  const { default: mysql } = await import('mysql2/promise');
  const pool = mysql.createPool({
    host: env.DB_HOST === 'localhost' ? '127.0.0.1' : env.DB_HOST, port: +env.DB_PORT || 3306, user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME,
    connectionLimit: 5, charset: 'utf8mb4', supportBigNumbers: true,
  });
  for (const t of TABLES) await pool.query(t + ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  return {
    lock: ' FOR UPDATE', // holds the row until commit, so bookings are made one at a time
    async tx(fn) {
      const c = await pool.getConnection();
      try {
        await c.beginTransaction();
        const result = await fn(async (sql, params = []) => (await c.execute(sql, params))[0]);
        await c.commit();
        return result;
      } catch (e) { await c.rollback().catch(() => {}); throw e; } finally { c.release(); }
    },
    close: () => pool.end(),
  };
}

async function sqliteDb(file) {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(file);
  for (const t of TABLES) db.exec(t);
  let queue = Promise.resolve();
  return {
    lock: '',
    tx(fn) {
      const run = queue.then(async () => {
        db.exec('BEGIN IMMEDIATE');
        try {
          const result = await fn(async (sql, params = []) => db.prepare(sql).all(...params));
          db.exec('COMMIT');
          return result;
        } catch (e) { db.exec('ROLLBACK'); throw e; }
      });
      queue = run.catch(() => {});
      return run;
    },
    close: async () => db.close(),
  };
}

export const openDb = (env) => env.DB_HOST ? mysqlDb(env) : sqliteDb(env.SQLITE_FILE || 'seatcraft.sqlite');
