require('dotenv').config();
const db = require('./db');

(async () => {
  try {
    await db.initialize();
    console.log('PostgreSQL schema successfully initialized.');
  } catch (error) {
    console.error(`Database initialization failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (db.pool) await db.pool.end();
  }
})();
