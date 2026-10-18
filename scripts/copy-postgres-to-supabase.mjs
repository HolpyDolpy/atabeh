// One-time copy of Atabeh business data from its existing Prisma PostgreSQL
// database into a NEW, EMPTY Supabase database with the committed schema.
// Requires npm dependencies already installed (pg). Never commits credentials.
import pg from 'pg';

const sourceUrl = process.env.ATABEH_SOURCE_DATABASE_URL;
const targetUrl = process.env.ATABEH_SUPABASE_SESSION_URL;
if (!sourceUrl || !targetUrl) {
  throw new Error('Set ATABEH_SOURCE_DATABASE_URL and ATABEH_SUPABASE_SESSION_URL locally.');
}
const sourceAddress = new URL(sourceUrl);
const targetAddress = new URL(targetUrl);
if (sourceAddress.hostname === targetAddress.hostname) {
  throw new Error('Source and destination database hosts must differ.');
}

const TABLES = [
  'User', 'Category', 'Product', 'Variant', 'Order', 'OrderItem',
  'EmailVerificationToken', 'Session', 'RateLimit', 'SiteSetting'
];
const quote = text => '"' + String(text).replaceAll('"', '""') + '"';
const srcPool = new pg.Pool({ connectionString: sourceUrl, max: 1, connectionTimeoutMillis: 15000 });
const destPool = new pg.Pool({ connectionString: targetUrl, max: 1, connectionTimeoutMillis: 15000 });

let source;
let dest;
let targetStarted = false;
let sourceStarted = false;

try {
  source = await srcPool.connect();
  dest = await destPool.connect();

  // The target must be empty. Refuse to overwrite any customers or orders.
  for (const table of TABLES) {
    const { rows } = await dest.query(`SELECT COUNT(*)::int AS total FROM public.${quote(table)}`);
    if (rows[0].total !== 0) {
      throw new Error(`Destination table ${table} is nonempty. Stopping without changes.`);
    }
  }
  await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  sourceStarted = true;
  await dest.query('BEGIN');
  targetStarted = true;

  const copied = {};
  for (const table of TABLES) {
    const { rows } = await source.query(`SELECT * FROM public.${quote(table)}`);
    const tableName = `public.${quote(table)}`;
    if (rows.length) {
      const columns = Object.keys(rows[0]);
      // Batched parameterized inserts preserve exact IDs, timestamps, and
      // password hashes; there is no demo seed or generated replacement data.
      for (let start = 0; start < rows.length; start += 25) {
        const batch = rows.slice(start, start + 25);
        const values = [];
        const records = batch.map(row => {
          const places = columns.map(column => {
            values.push(row[column]);
            return `$${values.length}`;
          });
          return `(${places.join(', ')})`;
        });
        const sql = `INSERT INTO ${tableName} (${columns.map(quote).join(', ')})
          VALUES ${records.join(', ')}`;
        await dest.query(sql, values);
      }
    }
    const { rows: counts } = await dest.query(`SELECT COUNT(*)::int AS total FROM ${tableName}`);
    if (counts[0].total !== rows.length) {
      throw new Error(`Count mismatch in ${table}; rolling back migration.`);
    }
    copied[table] = rows.length;
    console.log(`${table}: ${rows.length} rows verified`);
  }

  await dest.query('COMMIT');
  targetStarted = false;
  await source.query('COMMIT');
  sourceStarted = false;
  console.log('Migration complete. Verified row counts:', JSON.stringify(copied));
} catch (error) {
  if (targetStarted && dest) await dest.query('ROLLBACK').catch(() => {});
  if (sourceStarted && source) await source.query('ROLLBACK').catch(() => {});
  console.error('Migration aborted; destination transaction rolled back:', error.message);
  process.exitCode = 1;
} finally {
  source?.release();
  dest?.release();
  await Promise.all([srcPool.end(), destPool.end()]);
}
