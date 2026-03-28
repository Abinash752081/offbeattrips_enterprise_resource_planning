const sql = require('mssql');

let poolPromise;

function getSqlConfig() {
  return {
    user: process.env.AZURE_SQL_USER || 'sqladmin@my-sql-serverless',
    password: process.env.AZURE_SQL_PASSWORD || '',
    server: process.env.AZURE_SQL_SERVER || 'my-sql-serverless.database.windows.net',
    database: process.env.AZURE_SQL_DATABASE || 'myLeadDB',
    pool: {
      max: 5,
      min: 0,
      idleTimeoutMillis: 30000
    },
    options: {
      encrypt: true,
      trustServerCertificate: false
    }
  };
}

function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(getSqlConfig())
      .connect()
      .catch((error) => {
        poolPromise = null;
        throw error;
      });
  }

  return poolPromise;
}

async function fetchBAActiveLeads({ limit, createdAfter } = {}) {
  const pool = await getPool();
  const request = pool.request();

  let query = 'SELECT id, customerName, phone, email, numberOfPeople, visitingDate, visitingLocation, currentLocation, clientBudget, status, remarks, packageType, createdAt FROM vw_ERP_ActiveLeads';
  const filters = [];

  if (createdAfter) {
    request.input('createdAfter', sql.DateTime2, new Date(createdAfter));
    filters.push('createdAt > @createdAfter');
  }

  if (filters.length > 0) {
    query += ` WHERE ${filters.join(' AND ')}`;
  }

  query += ' ORDER BY createdAt DESC';

  if (Number.isInteger(Number(limit)) && Number(limit) > 0) {
    request.input('limit', sql.Int, Number(limit));
    query = query.replace('SELECT ', 'SELECT TOP (@limit) ');
  }

  const result = await request.query(query);
  return result.recordset || [];
}

module.exports = { fetchBAActiveLeads };