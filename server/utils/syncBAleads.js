const { fetchBAActiveLeads } = require('./azureSql');
const { appendRow, getSheetRows, updateRow, deleteRow } = require('./googleSheets');

const BA_TAB_NAME = 'BALeads';

const syncState = {
  inProgress: false,
  queued: false,
  startedAt: null,
  finishedAt: null,
  lastSuccessAt: null,
  lastError: '',
  totalFetched: 0,
  insertedCount: 0,
  skippedCount: 0,
  runCount: 0
};

function clean(value) {
  return String(value || '').trim();
}

function isBALeadSyncConfigured() {
  return Boolean(
    clean(process.env.AZURE_SQL_USER) &&
    clean(process.env.AZURE_SQL_PASSWORD) &&
    clean(process.env.AZURE_SQL_SERVER) &&
    clean(process.env.AZURE_SQL_DATABASE) &&
    clean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON) &&
    clean(process.env.GOOGLE_SHEET_ID)
  );
}

function toIsoString(value) {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? clean(value) : parsed.toISOString();
}

function mapLeadToSheetRow(lead) {
  return [
    clean(lead.id),
    new Date().toISOString(),
    clean(lead.customerName),
    clean(lead.phone),
    clean(lead.email),
    clean(lead.numberOfPeople),
    toIsoString(lead.visitingDate),
    clean(lead.visitingLocation),
    clean(lead.currentLocation),
    clean(lead.clientBudget),
    clean(lead.status),
    clean(lead.remarks),
    clean(lead.packageType),
    toIsoString(lead.createdAt),
    '',
    '',
    ''
  ];
}

function normalizeBALead(values, rowIndex) {
  const row = Array.isArray(values) ? values : [];

  return {
    rowIndex,
    sourceLeadId: clean(row[0]),
    syncedAt: clean(row[1]),
    customerName: clean(row[2]),
    phone: clean(row[3]),
    email: clean(row[4]),
    numberOfPeople: clean(row[5]),
    visitingDate: clean(row[6]),
    visitingLocation: clean(row[7]),
    currentLocation: clean(row[8]),
    clientBudget: clean(row[9]),
    status: clean(row[10]),
    remarks: clean(row[11]),
    packageType: clean(row[12]),
    createdAt: clean(row[13]),
    importedToErp: clean(row[14]),
    importedAt: clean(row[15]),
    importedBy: clean(row[16])
  };
}

async function findBALeadEntry(sourceLeadId, rowIndex) {
  const { rows } = await getSheetRows(BA_TAB_NAME);

  if (Number.isInteger(Number(rowIndex)) && Number(rowIndex) >= 2) {
    const matchByRow = rows.find((entry) => entry.rowIndex === Number(rowIndex));
    if (matchByRow) {
      return matchByRow;
    }
  }

  const normalizedId = clean(sourceLeadId);
  if (!normalizedId) return null;

  return rows.find((entry) => clean(entry.values[0]) === normalizedId) || null;
}

async function getExistingLeadIds() {
  const { rows } = await getSheetRows(BA_TAB_NAME);
  return new Set(
    rows
      .map((entry) => clean(entry.values[0]))
      .filter(Boolean)
  );
}

async function runSync() {
  if (!isBALeadSyncConfigured()) {
    throw new Error('BA lead sync is not configured. Set Azure SQL and Google Sheets environment variables first.');
  }

  syncState.inProgress = true;
  syncState.startedAt = new Date().toISOString();
  syncState.finishedAt = null;
  syncState.lastError = '';
  syncState.totalFetched = 0;
  syncState.insertedCount = 0;
  syncState.skippedCount = 0;

  try {
    const [existingIds, leads] = await Promise.all([
      getExistingLeadIds(),
      fetchBAActiveLeads()
    ]);

    syncState.totalFetched = leads.length;

    for (const lead of leads) {
      const leadId = clean(lead.id);
      if (!leadId || existingIds.has(leadId)) {
        syncState.skippedCount += 1;
        continue;
      }

      await appendRow(BA_TAB_NAME, mapLeadToSheetRow(lead));
      existingIds.add(leadId);
      syncState.insertedCount += 1;
    }

    syncState.lastSuccessAt = new Date().toISOString();
    return {
      ok: true,
      fetched: syncState.totalFetched,
      inserted: syncState.insertedCount,
      skipped: syncState.skippedCount,
      finishedAt: syncState.lastSuccessAt
    };
  } catch (error) {
    syncState.lastError = error.message;
    throw error;
  } finally {
    syncState.inProgress = false;
    syncState.finishedAt = new Date().toISOString();
    syncState.runCount += 1;
  }
}

async function queueSync() {
  if (syncState.inProgress) {
    syncState.queued = true;
    return { ok: true, queued: true, message: 'BA lead sync is already running' };
  }

  const promise = runSync();
  promise
    .catch((error) => {
      console.error('BA lead sync failed:', error.message);
    })
    .finally(() => {
      if (syncState.queued) {
        syncState.queued = false;
        setImmediate(() => {
          queueSync().catch((error) => {
            console.error('Queued BA lead sync failed:', error.message);
          });
        });
      }
    });

  return { ok: true, queued: false, message: 'BA lead sync started' };
}

function getSyncStatus() {
  return {
    ...syncState,
    configured: isBALeadSyncConfigured(),
    tabName: BA_TAB_NAME
  };
}

async function getBALeadsFromSheet(filters = {}) {
  const { rows } = await getSheetRows(BA_TAB_NAME);
  let leads = rows.map((entry) => normalizeBALead(entry.values, entry.rowIndex));

  if (filters.status) {
    const status = clean(filters.status).toLowerCase();
    leads = leads.filter((lead) => clean(lead.status).toLowerCase() === status);
  }

  if (filters.search) {
    const search = clean(filters.search).toLowerCase();
    leads = leads.filter((lead) => (
      clean(lead.customerName).toLowerCase().includes(search) ||
      clean(lead.phone).toLowerCase().includes(search) ||
      clean(lead.email).toLowerCase().includes(search) ||
      clean(lead.visitingLocation).toLowerCase().includes(search)
    ));
  }

  if (filters.dateFrom) {
    const from = clean(filters.dateFrom);
    leads = leads.filter((lead) => lead.createdAt && lead.createdAt.slice(0, 10) >= from);
  }

  if (filters.dateTo) {
    const to = clean(filters.dateTo);
    leads = leads.filter((lead) => lead.createdAt && lead.createdAt.slice(0, 10) <= to);
  }

  leads.sort((left, right) => clean(right.createdAt).localeCompare(clean(left.createdAt)));

  const limit = Math.max(1, Math.min(Number(filters.limit) || 200, 1000));
  return leads.slice(0, limit);
}

async function markBALeadAsImported({ sourceLeadId, rowIndex, importedBy } = {}) {
  const match = await findBALeadEntry(sourceLeadId, rowIndex);
  if (!match) {
    throw new Error('BA lead not found for import tracking');
  }

  const nextValues = Array.isArray(match.values) ? [...match.values] : [];
  nextValues[14] = 'Yes';
  nextValues[15] = new Date().toISOString();
  nextValues[16] = clean(importedBy);

  await updateRow(BA_TAB_NAME, match.rowIndex, nextValues);
  return normalizeBALead(nextValues, match.rowIndex);
}

async function deleteBALeadFromSheet({ sourceLeadId, rowIndex } = {}) {
  const match = await findBALeadEntry(sourceLeadId, rowIndex);
  if (!match) {
    throw new Error('BA lead not found for delete');
  }

  const deletedLead = normalizeBALead(match.values, match.rowIndex);
  await deleteRow(BA_TAB_NAME, match.rowIndex);
  return deletedLead;
}

function startBALeadSyncScheduler() {
  const intervalMs = Math.max(Number(process.env.BA_LEADS_SYNC_INTERVAL_MS) || 300000, 60000);
  const autoSyncEnabled = String(process.env.BA_LEADS_AUTO_SYNC || 'true').toLowerCase() !== 'false';

  if (!autoSyncEnabled || process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID || !isBALeadSyncConfigured()) {
    return null;
  }

  const initialTimer = setTimeout(() => {
    queueSync().catch((error) => {
      console.error('Initial BA lead sync failed:', error.message);
    });
  }, 1500);

  if (typeof initialTimer.unref === 'function') {
    initialTimer.unref();
  }

  const intervalHandle = setInterval(() => {
    queueSync().catch((error) => {
      console.error('Scheduled BA lead sync failed:', error.message);
    });
  }, intervalMs);

  if (typeof intervalHandle.unref === 'function') {
    intervalHandle.unref();
  }

  return intervalHandle;
}

module.exports = {
  BA_TAB_NAME,
  deleteBALeadFromSheet,
  getBALeadsFromSheet,
  getSyncStatus,
  isBALeadSyncConfigured,
  markBALeadAsImported,
  queueSync,
  startBALeadSyncScheduler
};